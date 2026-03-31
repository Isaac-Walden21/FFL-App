import { NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseAny = any;

const updateSchema = z.object({
  business_name:    z.string().min(2),
  phone:            z.string().min(10),
  email:            z.string().email(),
  website:          z.string().url().nullable().optional().or(z.literal("")),
  address_line1:    z.string().min(3),
  address_line2:    z.string().nullable().optional(),
  city:             z.string().min(2),
  state:            z.string().min(2).max(2),
  zip:              z.string().regex(/^\d{5}(-\d{4})?$/),
  ffl_number:       z.string().nullable().optional(),
  additional_info:  z.string().nullable().optional(),
  site_title:       z.string().nullable().optional(),
  site_description: z.string().nullable().optional(),
  theme_color:      z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/).optional(),
  services:         z.array(z.string()).optional(),
  hours:            z.record(z.string(), z.string()).optional(),
  pricing:          z.record(z.string(), z.string()).optional(),
});

export async function PUT(request: NextRequest) {
  const supabase = await createClient();
  const db = supabase as SupabaseAny;

  // Auth check
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Parse and validate body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 422 }
    );
  }

  // Find the dealer owned by this user
  const { data: dealer } = await db
    .from("dealers")
    .select("id")
    .eq("user_id", user.id)
    .single() as { data: { id: string } | null };

  if (!dealer) {
    return Response.json({ error: "Dealer record not found" }, { status: 404 });
  }

  // Build update payload — omit empty optional strings, normalize nulls
  const {
    website,
    address_line2,
    ffl_number,
    additional_info,
    site_title,
    site_description,
    ...rest
  } = parsed.data;

  const updatePayload = {
    ...rest,
    website:          website || null,
    address_line2:    address_line2 || null,
    ffl_number:       ffl_number || null,
    additional_info:  additional_info || null,
    site_title:       site_title || null,
    site_description: site_description || null,
    updated_at:       new Date().toISOString(),
  };

  const { error: updateError } = await db
    .from("dealers")
    .update(updatePayload)
    .eq("id", dealer.id) as { error: { message: string } | null };

  if (updateError) {
    console.error("[dealers/update] update error:", updateError);
    return Response.json({ error: "Failed to update dealer record" }, { status: 500 });
  }

  return Response.json({ success: true });
}
