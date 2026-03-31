import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import type { Booking, Lead } from "@/types/database";

// NOTE: createServiceClient uses a dynamic import internally which causes
// TypeScript to lose the Database generic on the returned Supabase client.
// We cast to `any` for all .from() calls and type the results explicitly —
// this is the same pattern used throughout this project.
/* eslint-disable @typescript-eslint/no-explicit-any */

// ---------------------------------------------------------------------------
// Validation schema
// ---------------------------------------------------------------------------

const BOOKING_TYPES = [
  "ffl_transfer",
  "ccw_class",
  "gunsmithing",
  "consignment",
  "other",
] as const;

const bookingSchema = z.object({
  dealerId: z.string().min(1, "dealerId is required"),
  bookingType: z.enum(BOOKING_TYPES),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"),
  startTime: z
    .string()
    .regex(/^\d{2}:\d{2}(:\d{2})?$/, "startTime must be HH:MM or HH:MM:SS"),
  endTime: z
    .string()
    .regex(/^\d{2}:\d{2}(:\d{2})?$/, "endTime must be HH:MM or HH:MM:SS"),
  timezone: z.string().min(1, "timezone is required"),
  customerName: z.string().min(1, "customerName is required"),
  customerEmail: z.email("customerEmail must be a valid email"),
  customerPhone: z.string().nullable().optional(),
});

type BookingPayload = z.infer<typeof bookingSchema>;

// ---------------------------------------------------------------------------
// Human-readable title from booking type
// ---------------------------------------------------------------------------

const BOOKING_TYPE_TITLE: Record<string, string> = {
  ffl_transfer: "FFL Transfer",
  ccw_class: "CCW Class",
  gunsmithing: "Gunsmithing",
  consignment: "Consignment",
  other: "Appointment",
};

// ---------------------------------------------------------------------------
// POST /api/bookings
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // -----------------------------------------------------------------------
    // 1. Validate input
    // -----------------------------------------------------------------------
    const parsed = bookingSchema.safeParse(body);
    if (!parsed.success) {
      const messages = parsed.error.issues.map((i) => i.message).join("; ");
      return Response.json({ error: messages }, { status: 400 });
    }

    const payload: BookingPayload = parsed.data;

    // Normalise times to HH:MM:SS
    function normaliseTime(t: string): string {
      return t.includes(":") && t.split(":").length === 2 ? `${t}:00` : t;
    }

    const startTime = normaliseTime(payload.startTime);
    const endTime = normaliseTime(payload.endTime);

    const supabase = await createServiceClient();
    const db = supabase as any;

    // -----------------------------------------------------------------------
    // 2. Check the dealer exists
    // -----------------------------------------------------------------------
    const { data: dealer, error: dealerError } = await db
      .from("dealers")
      .select("id, business_name, timezone")
      .eq("id", payload.dealerId)
      .single() as {
        data: { id: string; business_name: string; timezone: string } | null;
        error: { message: string } | null;
      };

    if (dealerError || !dealer) {
      return Response.json({ error: "Dealer not found" }, { status: 404 });
    }

    // -----------------------------------------------------------------------
    // 3. Check for double-booking — same dealer / date / type / start_time
    // -----------------------------------------------------------------------

    // Fetch the max_bookings for this slot so we can enforce the cap
    const dateParts = payload.date.split("-").map(Number);
    const dateObj = new Date(dateParts[0], dateParts[1] - 1, dateParts[2]);
    const dayOfWeek = dateObj.getDay();

    const { data: slotConfig, error: slotConfigError } = await db
      .from("booking_slots")
      .select("max_bookings")
      .eq("dealer_id", payload.dealerId)
      .eq("booking_type", payload.bookingType)
      .eq("day_of_week", dayOfWeek)
      .eq("is_active", true)
      .limit(1)
      .single() as {
        data: { max_bookings: number } | null;
        error: { message: string } | null;
      };

    // Default max_bookings to 1 if no config found (conservative)
    const maxBookings =
      slotConfigError || !slotConfig ? 1 : slotConfig.max_bookings;

    // Count existing non-cancelled bookings for this exact slot
    const { count: existingCount, error: countError } = await db
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("dealer_id", payload.dealerId)
      .eq("date", payload.date)
      .eq("booking_type", payload.bookingType)
      .eq("start_time", startTime)
      .not("status", "in", '("cancelled")') as {
        count: number | null;
        error: { message: string } | null;
      };

    if (countError) {
      console.error("[bookings] count error:", countError.message);
      return Response.json(
        { error: "Failed to check slot availability" },
        { status: 500 }
      );
    }

    if ((existingCount ?? 0) >= maxBookings) {
      return Response.json(
        {
          error:
            "This time slot is no longer available. Please choose another time.",
        },
        { status: 409 }
      );
    }

    // -----------------------------------------------------------------------
    // 4. Create the booking record
    // -----------------------------------------------------------------------
    const title = `${BOOKING_TYPE_TITLE[payload.bookingType] ?? "Appointment"} — ${payload.customerName}`;

    const { data: newBooking, error: insertError } = await db
      .from("bookings")
      .insert({
        dealer_id: payload.dealerId,
        customer_name: payload.customerName,
        customer_email: payload.customerEmail,
        customer_phone: payload.customerPhone ?? null,
        booking_type: payload.bookingType,
        title,
        date: payload.date,
        start_time: startTime,
        end_time: endTime,
        timezone: payload.timezone,
        status: "pending",
      })
      .select()
      .single() as {
        data: Booking | null;
        error: { message: string } | null;
      };

    if (insertError || !newBooking) {
      console.error("[bookings] insert error:", insertError?.message);
      return Response.json(
        { error: "Failed to create booking. Please try again." },
        { status: 500 }
      );
    }

    // -----------------------------------------------------------------------
    // 5. Upsert a lead record from the customer info
    //    (keyed on dealer_id + email so we don't duplicate leads)
    // -----------------------------------------------------------------------
    const { error: leadError } = await db.from("leads").upsert(
      {
        dealer_id: payload.dealerId,
        name: payload.customerName,
        email: payload.customerEmail,
        phone: payload.customerPhone ?? null,
        source: "booking",
        notes: `Booked: ${title} on ${payload.date} at ${startTime} (${payload.timezone})`,
      } satisfies Partial<Lead & { dealer_id: string }>,
      {
        onConflict: "dealer_id,email",
        ignoreDuplicates: false,
      }
    );

    if (leadError) {
      // Non-fatal — log but don't fail the booking
      console.warn("[bookings] lead upsert warning:", leadError.message);
    }

    // -----------------------------------------------------------------------
    // 6. Return confirmation
    // -----------------------------------------------------------------------
    return Response.json(
      {
        booking: {
          id: newBooking.id,
          title: newBooking.title,
          date: newBooking.date,
          startTime: newBooking.start_time,
          endTime: newBooking.end_time,
          timezone: newBooking.timezone,
          status: newBooking.status,
          dealerName: dealer.business_name,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[bookings] unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}

