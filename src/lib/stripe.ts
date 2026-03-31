import Stripe from "stripe";

let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: "2026-03-25.dahlia",
      typescript: true,
    });
  }
  return _stripe;
}

export const PLANS = {
  base: {
    name: "Base",
    price: 19700, // $197/mo in cents
    features: [
      "AI Chatbot",
      "Online Booking",
      "SEO-Optimized Site (3 pages)",
      "Google Business Profile Setup",
    ],
  },
  pro: {
    name: "Pro",
    price: 39700, // $397/mo in cents
    features: [
      "Everything in Base",
      "Full 5-Page Site",
      "Monthly AI Content Generation",
      "Google Business Profile Optimization",
      "SMS/Email Follow-up Automation",
      "Priority Support",
    ],
  },
} as const;

export type PlanType = keyof typeof PLANS;

export function getPriceId(plan: PlanType): string {
  return plan === "base"
    ? process.env.STRIPE_PRICE_BASE!
    : process.env.STRIPE_PRICE_PRO!;
}
