import { NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import type { DealerStatus } from "@/types/database";

// Hardcoded admin email list — swap in a `role` field on the user profile if preferred
const ADMIN_EMAILS = ["admin@fflsite.ai", "cleetus@fflsite.ai"];

async function verifyAdmin(request: NextRequest): Promise<{ ok: boolean; error?: string }> {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return { ok: false, error: "Missing authorization header" };
  }

  const supabase = await createServiceClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).auth.getUser(token) as {
    data: { user: { email?: string } | null };
    error: unknown;
  };

  if (error || !data.user) {
    return { ok: false, error: "Invalid or expired token" };
  }

  if (!data.user.email || !ADMIN_EMAILS.includes(data.user.email)) {
    return { ok: false, error: "Forbidden: not an admin" };
  }

  return { ok: true };
}

// ---------------------------------------------------------------------------
// GET /api/admin/dealers
// Query params: status, state, search, page, limit
// ---------------------------------------------------------------------------
export async function GET(request: NextRequest) {
  const auth = await verifyAdmin(request);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.error === "Forbidden: not an admin" ? 403 : 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") as DealerStatus | null;
  const state = searchParams.get("state");
  const search = searchParams.get("search");
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "50", 10)));
  const offset = (page - 1) * limit;

  const supabase = await createServiceClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (supabase as any)
    .from("dealers")
    .select("id, business_name, email, phone, state, city, plan, status, created_at, onboarded_at, stripe_subscription_id", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (status) query = query.eq("status", status);
  if (state) query = query.eq("state", state);
  if (search) {
    query = query.or(
      `business_name.ilike.%${search}%,email.ilike.%${search}%,ffl_number.ilike.%${search}%`
    );
  }

  const { data, error, count } = await query;

  if (error) {
    console.error("[admin/dealers GET] query error:", error);
    return Response.json({ error: "Failed to fetch dealers" }, { status: 500 });
  }

  return Response.json({
    dealers: data ?? [],
    total: count ?? 0,
    page,
    limit,
    pages: Math.ceil((count ?? 0) / limit),
  });
}

// ---------------------------------------------------------------------------
// PUT /api/admin/dealers
// Body: { dealer_id: string; status: DealerStatus }
// ---------------------------------------------------------------------------
export async function PUT(request: NextRequest) {
  const auth = await verifyAdmin(request);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.error === "Forbidden: not an admin" ? 403 : 401 });
  }

  let body: { dealer_id?: string; status?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { dealer_id, status } = body;
  const validStatuses: DealerStatus[] = ["pending", "active", "suspended", "cancelled"];

  if (!dealer_id || typeof dealer_id !== "string") {
    return Response.json({ error: "dealer_id is required" }, { status: 422 });
  }
  if (!status || !validStatuses.includes(status as DealerStatus)) {
    return Response.json({ error: `status must be one of: ${validStatuses.join(", ")}` }, { status: 422 });
  }

  const supabase = await createServiceClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("dealers")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", dealer_id)
    .select("id, business_name, status")
    .single();

  if (error) {
    console.error("[admin/dealers PUT] update error:", error);
    return Response.json({ error: "Failed to update dealer" }, { status: 500 });
  }

  return Response.json({ dealer: data });
}
