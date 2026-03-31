import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/dashboard/settings-form";
import type { Dealer, BookingSlot } from "@/types/database";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseAny = any;

export default async function SettingsPage() {
  const supabase = await createClient();
  const db = supabase as SupabaseAny;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: dealer } = await db
    .from("dealers")
    .select("*")
    .eq("user_id", user.id)
    .single() as { data: Dealer | null };

  if (!dealer) redirect("/onboarding");

  const { data: slots } = await db
    .from("booking_slots")
    .select("*")
    .eq("dealer_id", dealer.id)
    .order("day_of_week", { ascending: true })
    .order("start_time", { ascending: true }) as { data: BookingSlot[] | null };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Settings</h2>
        <p className="text-slate-500 mt-1 text-sm">
          Manage your business info, site customization, hours, and pricing.
        </p>
      </div>
      <SettingsForm dealer={dealer} slots={slots ?? []} />
    </div>
  );
}
