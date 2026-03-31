import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Booking, Lead } from "@/types/database";
import { format, subMonths, startOfMonth } from "date-fns";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseAny = any;

const TYPE_LABELS: Record<string, string> = {
  ffl_transfer: "FFL Transfer",
  ccw_class:    "CCW Class",
  gunsmithing:  "Gunsmithing",
  consignment:  "Consignment",
  other:        "Other",
};

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const db = supabase as SupabaseAny;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: dealer } = await db
    .from("dealers")
    .select("id, business_name")
    .eq("user_id", user.id)
    .single() as { data: { id: string; business_name: string } | null };

  if (!dealer) redirect("/onboarding");

  // Fetch last 6 months of bookings + all leads + chat count
  const sixMonthsAgo = startOfMonth(subMonths(new Date(), 5)).toISOString();

  const [
    { data: allBookings },
    { data: allLeads },
    { count: chatCount },
  ] = await Promise.all([
    db.from("bookings")
      .select("id, booking_type, status, created_at")
      .eq("dealer_id", dealer.id)
      .gte("created_at", sixMonthsAgo) as Promise<{ data: Pick<Booking, "id" | "booking_type" | "status" | "created_at">[] | null }>,

    db.from("leads")
      .select("id, source")
      .eq("dealer_id", dealer.id) as Promise<{ data: Pick<Lead, "id" | "source">[] | null }>,

    db.from("chat_conversations")
      .select("id", { count: "exact", head: true })
      .eq("dealer_id", dealer.id) as Promise<{ count: number | null }>,
  ]);

  // ---- Bookings by month (last 6) ----
  const months: { key: string; label: string; count: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = subMonths(new Date(), i);
    months.push({
      key: format(d, "yyyy-MM"),
      label: format(d, "MMM yyyy"),
      count: 0,
    });
  }
  for (const b of allBookings ?? []) {
    const key = b.created_at.slice(0, 7);
    const m = months.find((x) => x.key === key);
    if (m) m.count++;
  }
  const maxMonthCount = Math.max(...months.map((m) => m.count), 1);

  // ---- Top services ----
  const serviceMap: Record<string, number> = {};
  for (const b of allBookings ?? []) {
    serviceMap[b.booking_type] = (serviceMap[b.booking_type] ?? 0) + 1;
  }
  const services = Object.entries(serviceMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxServiceCount = Math.max(...services.map(([, c]) => c), 1);

  // ---- Lead sources ----
  const sourceMap: Record<string, number> = {};
  for (const l of allLeads ?? []) {
    const src = l.source ?? "direct";
    sourceMap[src] = (sourceMap[src] ?? 0) + 1;
  }
  const sources = Object.entries(sourceMap).sort((a, b) => b[1] - a[1]);
  const totalLeads = allLeads?.length ?? 0;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Analytics</h2>
        <p className="text-slate-500 mt-1 text-sm">
          Performance overview for {dealer.business_name}
        </p>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total Bookings (6 mo)", value: allBookings?.length ?? 0 },
          {
            label: "Completed",
            value: allBookings?.filter((b) => b.status === "completed").length ?? 0,
          },
          { label: "Total Leads", value: totalLeads },
          { label: "Chat Conversations", value: chatCount ?? 0 },
        ].map(({ label, value }) => (
          <div
            key={label}
            className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm text-center"
          >
            <p className="text-3xl font-bold text-slate-900">{value}</p>
            <p className="text-xs text-slate-500 mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Bookings over time */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <h3 className="font-semibold text-slate-800 mb-6">
          Bookings by Month (Last 6 Months)
        </h3>
        <div className="flex items-end gap-3 h-40">
          {months.map((m) => {
            const pct = (m.count / maxMonthCount) * 100;
            return (
              <div
                key={m.key}
                className="flex-1 flex flex-col items-center gap-1"
              >
                <span className="text-xs font-semibold text-slate-700">
                  {m.count}
                </span>
                <div className="w-full flex flex-col justify-end h-28">
                  <div
                    className="w-full bg-blue-500 rounded-t-md transition-all"
                    style={{ height: `${Math.max(pct, m.count > 0 ? 4 : 0)}%` }}
                  />
                </div>
                <span className="text-[10px] text-slate-400 text-center leading-tight">
                  {m.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Two column: services + lead sources */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top services */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <h3 className="font-semibold text-slate-800 mb-4">
            Top Services by Bookings
          </h3>
          {services.length === 0 ? (
            <p className="text-slate-400 text-sm py-4">No data yet.</p>
          ) : (
            <div className="space-y-3">
              {services.map(([type, count]) => {
                const pct = (count / maxServiceCount) * 100;
                return (
                  <div key={type}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-slate-700">
                        {TYPE_LABELS[type] ?? type}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {count}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Lead sources */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <h3 className="font-semibold text-slate-800 mb-4">
            Lead Sources
          </h3>
          {sources.length === 0 ? (
            <p className="text-slate-400 text-sm py-4">No leads yet.</p>
          ) : (
            <div className="space-y-3">
              {sources.map(([source, count]) => {
                const pct = totalLeads > 0 ? (count / totalLeads) * 100 : 0;
                return (
                  <div key={source}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-slate-700 capitalize">
                        {source}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {count}{" "}
                        <span className="text-slate-400 font-normal text-xs">
                          ({pct.toFixed(0)}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Chat count callout */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-sm text-slate-600">
              AI Chat Conversations
            </span>
            <span className="text-lg font-bold text-purple-600">
              {chatCount ?? 0}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
