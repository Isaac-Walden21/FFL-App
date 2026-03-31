import { NextRequest } from "next/server";
import Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/server";

// Stripe requires the raw body for signature verification. In Next.js App Router
// we read it as text before parsing.
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return Response.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[stripe webhook] STRIPE_WEBHOOK_SECRET is not set");
    return Response.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[stripe webhook] signature verification failed:", message);
    return Response.json({ error: `Webhook signature invalid: ${message}` }, { status: 400 });
  }

  console.log(`[stripe webhook] received event: ${event.type} (${event.id})`);

  try {
    await handleEvent(event);
  } catch (err) {
    console.error(`[stripe webhook] error handling ${event.type}:`, err);
    // Return 200 so Stripe doesn't retry indefinitely for bugs — log and monitor
    return Response.json({ received: true, error: "Handler error" }, { status: 200 });
  }

  return Response.json({ received: true });
}

async function handleEvent(event: Stripe.Event): Promise<void> {
  const supabase = await createServiceClient();

  switch (event.type) {
    // -----------------------------------------------------------------------
    // Checkout completed: activate dealer and save subscription ID
    // -----------------------------------------------------------------------
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;

      if (session.mode !== "subscription") break;

      const dealerId = session.metadata?.dealer_id;
      const subscriptionId =
        typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id ?? null;

      if (!dealerId) {
        console.warn("[stripe webhook] checkout.session.completed missing dealer_id in metadata");
        break;
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any)
        .from("dealers")
        .update({
          status: "active",
          stripe_subscription_id: subscriptionId,
          onboarded_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", dealerId);

      if (error) {
        console.error("[stripe webhook] failed to activate dealer:", error);
        throw new Error("Failed to activate dealer");
      }

      console.log(`[stripe webhook] dealer ${dealerId} activated, subscription ${subscriptionId}`);
      break;
    }

    // -----------------------------------------------------------------------
    // Subscription updated: keep status/plan in sync
    // -----------------------------------------------------------------------
    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;

      // Derive dealer_id from metadata (we set it in onboarding)
      const dealerId = sub.metadata?.dealer_id;
      if (!dealerId) {
        // Try looking up by subscription ID
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: dealer } = await (supabase as any)
          .from("dealers")
          .select("id, status")
          .eq("stripe_subscription_id", sub.id)
          .maybeSingle();

        if (!dealer) {
          console.warn(`[stripe webhook] subscription.updated: no dealer found for sub ${sub.id}`);
          break;
        }

        const newStatus =
          sub.status === "active" || sub.status === "trialing" ? "active" : "suspended";

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (supabase as any)
          .from("dealers")
          .update({ status: newStatus, updated_at: new Date().toISOString() })
          .eq("id", dealer.id);

        break;
      }

      const newStatus =
        sub.status === "active" || sub.status === "trialing" ? "active" : "suspended";

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any)
        .from("dealers")
        .update({
          status: newStatus,
          stripe_subscription_id: sub.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", dealerId);

      if (error) {
        console.error("[stripe webhook] failed to update dealer on subscription.updated:", error);
        throw new Error("Failed to update dealer");
      }

      console.log(`[stripe webhook] dealer ${dealerId} status → ${newStatus}`);
      break;
    }

    // -----------------------------------------------------------------------
    // Subscription deleted/cancelled: suspend dealer
    // -----------------------------------------------------------------------
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;

      const dealerId = sub.metadata?.dealer_id;

      if (dealerId) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { error } = await (supabase as any)
          .from("dealers")
          .update({
            status: "suspended",
            updated_at: new Date().toISOString(),
          })
          .eq("id", dealerId);

        if (error) {
          console.error("[stripe webhook] failed to suspend dealer:", error);
          throw new Error("Failed to suspend dealer");
        }
      } else {
        // Fall back to looking up by subscription ID
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { error } = await (supabase as any)
          .from("dealers")
          .update({
            status: "suspended",
            updated_at: new Date().toISOString(),
          })
          .eq("stripe_subscription_id", sub.id);

        if (error) {
          console.error("[stripe webhook] failed to suspend dealer by sub id:", error);
          throw new Error("Failed to suspend dealer");
        }
      }

      console.log(`[stripe webhook] dealer suspended (subscription ${sub.id} deleted)`);
      break;
    }

    default:
      console.log(`[stripe webhook] unhandled event type: ${event.type}`);
  }
}
