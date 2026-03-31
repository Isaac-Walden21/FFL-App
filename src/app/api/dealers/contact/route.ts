import { NextRequest } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseAny = any;

const contactSchema = z.object({
  dealer_id: z.string().uuid(),
  name:      z.string().min(1).max(200),
  email:     z.string().email().optional(),
  phone:     z.string().min(7).max(30).optional(),
  notes:     z.string().max(2000).optional(),
  source:    z.string().max(100).optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 422 }
    );
  }

  const { dealer_id, name, email, phone, notes, source } = parsed.data;

  // Verify the dealer exists
  const supabase = await createServiceClient();
  const db = supabase as SupabaseAny;

  const { data: dealer, error: dealerError } = await db
    .from("dealers")
    .select("id")
    .eq("id", dealer_id)
    .single() as { data: { id: string } | null; error: { message: string } | null };

  if (dealerError || !dealer) {
    return Response.json({ error: "Dealer not found" }, { status: 404 });
  }

  // Insert lead record
  const { error: insertError } = await db
    .from("leads")
    .insert({
      dealer_id,
      name,
      email:  email ?? null,
      phone:  phone ?? null,
      notes:  notes ?? null,
      source: source ?? "contact_form",
    }) as { error: { message: string } | null };

  if (insertError) {
    console.error("[dealers/contact] insert error:", insertError);
    return Response.json({ error: "Failed to save contact" }, { status: 500 });
  }

  return Response.json({ success: true }, { status: 201 });
}
