import { NextRequest } from "next/server";
import { z } from "zod";
import { slugify } from "@/lib/utils";
import { getStripe, getPriceId } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/server";
import type { PlanType, Dealer } from "@/types/database";

// ---------------------------------------------------------------------------
// Validation schema
// ---------------------------------------------------------------------------

const onboardingSchema = z.object({
  business_name: z.string().min(2),
  ffl_number:    z.string().min(3),
  phone:         z.string().min(10),
  email:         z.string().email(),
  website:       z.string().url().nullable().optional(),
  address_line1: z.string().min(3),
  address_line2: z.string().nullable().optional(),
  city:          z.string().min(2),
  state:         z.string().min(2),
  zip:           z.string().regex(/^\d{5}(-\d{4})?$/),
  timezone:      z.string().min(1),
  services:      z.array(z.string()).min(1),
  hours:         z.record(z.string(), z.string()),
  pricing:       z.record(z.string(), z.string()),
  plan:          z.enum(["base", "pro"]),
});

type OnboardingInput = z.infer<typeof onboardingSchema>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Generate a random temporary password for the Supabase auth user. */
function generateTempPassword(): string {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
  let pwd = "";
  for (let i = 0; i < 20; i++) {
    pwd += chars[Math.floor(Math.random() * chars.length)];
  }
  return pwd;
}

/** Return a slug that is guaranteed to be unique in the dealers table. */
async function uniqueSlug(
  supabase: Awaited<ReturnType<typeof createServiceClient>>,
  base: string
): Promise<string> {
  let candidate = slugify(base);
  let suffix    = 0;

  while (true) {
    const slug = suffix === 0 ? candidate : `${candidate}-${suffix}`;
    const { data } = await supabase
      .from("dealers")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (!data) return slug;
    suffix++;
  }
}

// ---------------------------------------------------------------------------
// POST /api/onboarding
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  // 1. Parse and validate request body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 422 }
    );
  }

  const data: OnboardingInput = parsed.data;

  // 2. Build slug
  const supabase = await createServiceClient();
  const slug = await uniqueSlug(supabase, data.business_name);

  // 3. Create Supabase auth user
  const tempPassword = generateTempPassword();
  const { data: authData, error: authError } =
    await supabase.auth.admin.createUser({
      email:             data.email,
      password:          tempPassword,
      email_confirm:     true,
      user_metadata:     { business_name: data.business_name },
    });

  if (authError || !authData.user) {
    console.error("[onboarding] auth.createUser error:", authError);
    // If user already exists, surface a clear message
    if (authError?.message?.toLowerCase().includes("already")) {
      return Response.json(
        { error: "An account with this email already exists. Please sign in." },
        { status: 409 }
      );
    }
    return Response.json(
      { error: "Failed to create account. Please try again." },
      { status: 500 }
    );
  }

  const userId = authData.user.id;

  // 4. Create Stripe customer
  let stripeCustomerId: string;
  try {
    const customer = await getStripe().customers.create({
      email:    data.email,
      name:     data.business_name,
      phone:    data.phone,
      metadata: { user_id: userId, slug },
    });
    stripeCustomerId = customer.id;
  } catch (err) {
    console.error("[onboarding] getStripe().customers.create error:", err);
    // Clean up auth user so we don't leave an orphan
    await supabase.auth.admin.deleteUser(userId).catch(() => {});
    return Response.json(
      { error: "Failed to set up billing. Please try again." },
      { status: 500 }
    );
  }

  // 5. Insert dealer record
  // NOTE: createServiceClient uses a dynamic import, which causes TypeScript to
  // lose the Database generic on the Supabase client. We cast to avoid `never`
  // type errors — this is a known project-wide limitation (same pattern in chat route).
  const plan = data.plan as PlanType;
  const dealerInsert: Omit<Dealer, "id" | "created_at" | "updated_at"> = {
    user_id:                userId,
    business_name:          data.business_name,
    slug,
    ffl_number:             data.ffl_number,
    phone:                  data.phone,
    email:                  data.email,
    website:                data.website ?? null,
    address_line1:          data.address_line1,
    address_line2:          data.address_line2 ?? null,
    city:                   data.city,
    state:                  data.state,
    zip:                    data.zip,
    timezone:               data.timezone,
    services:               data.services,
    hours:                  data.hours,
    pricing:                data.pricing,
    plan,
    status:                 "pending",
    stripe_customer_id:     stripeCustomerId,
    stripe_subscription_id: null,
    theme_color:            "#1e3a5f",
    onboarded_at:           null,
    latitude:               null,
    longitude:              null,
    additional_info:        null,
    site_title:             null,
    site_description:       null,
    logo_url:               null,
    hero_image_url:         null,
    custom_domain:          null,
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const insertResult = await (supabase as any)
    .from("dealers")
    .insert(dealerInsert)
    .select("id")
    .single() as { data: { id: string } | null; error: { message: string } | null };

  const { data: dealer, error: insertError } = insertResult;

  if (insertError || !dealer) {
    console.error("[onboarding] dealers.insert error:", insertError);
    // Clean up Stripe customer and auth user
    await getStripe().customers.del(stripeCustomerId).catch(() => {});
    await supabase.auth.admin.deleteUser(userId).catch(() => {});
    return Response.json(
      { error: "Failed to save dealer record. Please try again." },
      { status: 500 }
    );
  }

  // 6. Create Stripe Checkout session

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.NEXT_PUBLIC_APP_DOMAIN
      ? `https://${process.env.NEXT_PUBLIC_APP_DOMAIN}`
      : "http://localhost:3000");

  let checkoutUrl: string;
  try {
    const session = await getStripe().checkout.sessions.create({
      mode:       "subscription",
      customer:   stripeCustomerId,
      line_items: [
        {
          price:    getPriceId(data.plan),
          quantity: 1,
        },
      ],
      metadata: {
        dealer_id: dealer.id,
        user_id:   userId,
        slug,
        plan:      data.plan,
      },
      subscription_data: {
        metadata: {
          dealer_id: dealer.id,
          user_id:   userId,
        },
      },
      success_url: `${appUrl}/onboarding/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:  `${appUrl}/onboarding?cancelled=1`,
      allow_promotion_codes: true,
    });

    if (!session.url) {
      throw new Error("Stripe did not return a checkout URL");
    }
    checkoutUrl = session.url;
  } catch (err) {
    console.error("[onboarding] getStripe().checkout.sessions.create error:", err);
    // Dealer record already created — leave it, webhook can reconcile
    return Response.json(
      { error: "Failed to create checkout session. Please contact support." },
      { status: 500 }
    );
  }

  return Response.json({ url: checkoutUrl, dealer_id: dealer.id }, { status: 201 });
}
