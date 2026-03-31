import { type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import type { BookingSlot, Booking, BookingType } from "@/types/database";

// NOTE: createServiceClient uses a dynamic import internally which causes
// TypeScript to lose the Database generic on the returned Supabase client.
// We cast to `any` for all .from() calls and type the results explicitly —
// this is the same pattern used throughout this project.
/* eslint-disable @typescript-eslint/no-explicit-any */

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const dealerId = searchParams.get("dealerId");
    const date = searchParams.get("date"); // "YYYY-MM-DD"
    const type = searchParams.get("type") as BookingType | null;

    if (!dealerId || !date || !type) {
      return Response.json(
        { error: "Missing required query params: dealerId, date, type" },
        { status: 400 }
      );
    }

    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return Response.json(
        { error: "Invalid date format. Expected YYYY-MM-DD" },
        { status: 400 }
      );
    }

    // day_of_week: 0 = Sunday … 6 = Saturday (matches JS Date.getDay())
    const [year, month, day] = date.split("-").map(Number);
    const dateObj = new Date(year, month - 1, day);
    const dayOfWeek = dateObj.getDay();

    const supabase = await createServiceClient();
    const db = supabase as any;

    // -----------------------------------------------------------------------
    // 1. Fetch the dealer's configured slots for this day and booking type
    // -----------------------------------------------------------------------
    const { data: configuredSlots, error: slotsError } = await db
      .from("booking_slots")
      .select("*")
      .eq("dealer_id", dealerId)
      .eq("booking_type", type)
      .eq("day_of_week", dayOfWeek)
      .eq("is_active", true) as {
        data: BookingSlot[] | null;
        error: { message: string } | null;
      };

    if (slotsError) {
      console.error("[bookings/slots] slots fetch error:", slotsError.message);
      return Response.json(
        { error: "Failed to fetch slot configuration" },
        { status: 500 }
      );
    }

    if (!configuredSlots || configuredSlots.length === 0) {
      return Response.json({ slots: [] });
    }

    // -----------------------------------------------------------------------
    // 2. Fetch existing bookings for this dealer/date/type to detect full slots
    // -----------------------------------------------------------------------
    const { data: existingBookings, error: bookingsError } = await db
      .from("bookings")
      .select("start_time, end_time, status")
      .eq("dealer_id", dealerId)
      .eq("date", date)
      .eq("booking_type", type)
      .not("status", "in", '("cancelled")') as {
        data: Pick<Booking, "start_time" | "end_time" | "status">[] | null;
        error: { message: string } | null;
      };

    if (bookingsError) {
      console.error("[bookings/slots] bookings fetch error:", bookingsError.message);
      return Response.json(
        { error: "Failed to fetch existing bookings" },
        { status: 500 }
      );
    }

    // Build a map: "start_time-end_time" -> booking count
    const bookingCounts: Record<string, number> = {};
    for (const b of existingBookings ?? []) {
      const key = `${b.start_time}-${b.end_time}`;
      bookingCounts[key] = (bookingCounts[key] ?? 0) + 1;
    }

    // -----------------------------------------------------------------------
    // 3. Expand each configured slot into individual time windows based on
    //    duration_minutes.  e.g. 09:00-17:00 with 60-min duration → 8 slots.
    // -----------------------------------------------------------------------
    function timeToMinutes(t: string): number {
      const [h, m] = t.split(":").map(Number);
      return h * 60 + m;
    }

    function minutesToTime(mins: number): string {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
    }

    function formatTimeLabel(timeStr: string): string {
      const [hStr, mStr] = timeStr.split(":");
      const h = parseInt(hStr, 10);
      const suffix = h >= 12 ? "PM" : "AM";
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${h12}:${mStr} ${suffix}`;
    }

    const resultSlots: {
      start_time: string;
      end_time: string;
      label: string;
      available: boolean;
    }[] = [];

    for (const slot of configuredSlots) {
      const startMins = timeToMinutes(slot.start_time);
      const endMins = timeToMinutes(slot.end_time);
      const duration = slot.duration_minutes > 0 ? slot.duration_minutes : 60;

      let cursor = startMins;
      while (cursor + duration <= endMins) {
        const slotStart = minutesToTime(cursor);
        const slotEnd = minutesToTime(cursor + duration);
        const key = `${slotStart}-${slotEnd}`;
        const booked = bookingCounts[key] ?? 0;
        const available = booked < slot.max_bookings;

        resultSlots.push({
          start_time: slotStart,
          end_time: slotEnd,
          label: `${formatTimeLabel(slotStart)} – ${formatTimeLabel(slotEnd)}`,
          available,
        });

        cursor += duration;
      }
    }

    // Sort chronologically
    resultSlots.sort((a, b) => a.start_time.localeCompare(b.start_time));

    return Response.json({ slots: resultSlots });
  } catch (err) {
    console.error("[bookings/slots] unexpected error:", err);
    return Response.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
