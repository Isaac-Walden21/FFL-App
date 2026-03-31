import { NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseAny = any;

const patchSchema = z.object({
  status: z.enum(["pending", "confirmed", "completed", "cancelled", "no_show"]),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const supabase = await createClient();
  const db = supabase as SupabaseAny;

  // Auth check
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Validate body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 422 }
    );
  }

  // Verify the booking belongs to this dealer
  const { data: dealer } = await db
    .from("dealers")
    .select("id")
    .eq("user_id", user.id)
    .single() as { data: { id: string } | null };

  if (!dealer) {
    return Response.json({ error: "Dealer not found" }, { status: 404 });
  }

  const { data: booking, error: fetchError } = await db
    .from("bookings")
    .select("id, dealer_id")
    .eq("id", id)
    .single() as { data: { id: string; dealer_id: string } | null; error: unknown };

  if (fetchError || !booking) {
    return Response.json({ error: "Booking not found" }, { status: 404 });
  }

  if (booking.dealer_id !== dealer.id) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const { error: updateError } = await db
    .from("bookings")
    .update({ status: parsed.data.status })
    .eq("id", id) as { error: unknown };

  if (updateError) {
    console.error("[bookings/[id]] update error:", updateError);
    return Response.json({ error: "Failed to update booking" }, { status: 500 });
  }

  return Response.json({ success: true });
}
