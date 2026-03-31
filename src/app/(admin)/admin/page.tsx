import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Dealer } from "@/types/database";

export const dynamic = "force-dynamic";

// MRR per plan in cents
const MRR_BASE = 19700;
const MRR_PRO = 39700;

function formatCurrency(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    cents / 100
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function statusBadgeVariant(status: Dealer["status"]): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "active": return "default";
    case "pending": return "outline";
    case "suspended": return "destructive";
    case "cancelled": return "secondary";
    default: return "secondary";
  }
}

type DealerRow = Pick<Dealer, "id" | "business_name" | "email" | "state" | "plan" | "status" | "created_at">;

export default async function AdminOverviewPage() {
  const supabase = await createServiceClient();

  // Fetch all dealers for stats
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: allDealers, error } = await (supabase as any)
    .from("dealers")
    .select("id, business_name, email, state, plan, status, created_at")
    .order("created_at", { ascending: false }) as {
      data: DealerRow[] | null;
      error: unknown;
    };

  if (error) {
    console.error("[admin overview] fetch error:", error);
  }

  const dealers = allDealers ?? [];

  // Compute stats
  const totalDealers = dealers.length;
  const activeDealers = dealers.filter((d) => d.status === "active");
  const pendingDealers = dealers.filter((d) => d.status === "pending");
  const suspendedDealers = dealers.filter((d) => d.status === "suspended");

  const baseActive = activeDealers.filter((d) => d.plan === "base").length;
  const proActive = activeDealers.filter((d) => d.plan === "pro").length;
  const mrr = baseActive * MRR_BASE + proActive * MRR_PRO;

  const recentSignups = dealers.slice(0, 10);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Overview</h1>
        <p className="text-slate-400 mt-1">Platform health at a glance</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Total Dealers"
          value={totalDealers.toString()}
          sub="all time"
          accent="blue"
        />
        <StatCard
          title="Active"
          value={activeDealers.length.toString()}
          sub={`${baseActive} base · ${proActive} pro`}
          accent="green"
        />
        <StatCard
          title="Pending"
          value={pendingDealers.length.toString()}
          sub="awaiting payment"
          accent="yellow"
        />
        <StatCard
          title="MRR"
          value={formatCurrency(mrr)}
          sub={`${activeDealers.length} paying dealers`}
          accent="purple"
        />
      </div>

      {/* Plan breakdown */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-slate-400 uppercase tracking-wider">
              Plan Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <PlanRow
              label="Base ($197/mo)"
              count={baseActive}
              total={activeDealers.length}
              color="bg-blue-500"
            />
            <PlanRow
              label="Pro ($397/mo)"
              count={proActive}
              total={activeDealers.length}
              color="bg-purple-500"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-slate-400 uppercase tracking-wider">
              Status Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <StatusRow label="Active" count={activeDealers.length} color="bg-emerald-500" />
            <StatusRow label="Pending" count={pendingDealers.length} color="bg-amber-500" />
            <StatusRow label="Suspended" count={suspendedDealers.length} color="bg-red-500" />
          </CardContent>
        </Card>
      </div>

      {/* Recent signups */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Signups</CardTitle>
          <Link
            href="/admin/dealers"
            className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
          >
            View all →
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {recentSignups.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-slate-500">No dealers yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="text-left px-6 py-3 font-medium">Business</th>
                    <th className="text-left px-6 py-3 font-medium">Email</th>
                    <th className="text-left px-6 py-3 font-medium">State</th>
                    <th className="text-left px-6 py-3 font-medium">Plan</th>
                    <th className="text-left px-6 py-3 font-medium">Status</th>
                    <th className="text-left px-6 py-3 font-medium">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSignups.map((dealer, i) => (
                    <tr
                      key={dealer.id}
                      className={`border-b border-slate-800/50 hover:bg-slate-800/40 transition-colors ${
                        i === recentSignups.length - 1 ? "border-b-0" : ""
                      }`}
                    >
                      <td className="px-6 py-3">
                        <Link
                          href={`/admin/dealers?id=${dealer.id}`}
                          className="font-medium text-slate-100 hover:text-blue-400 transition-colors"
                        >
                          {dealer.business_name}
                        </Link>
                      </td>
                      <td className="px-6 py-3 text-slate-400">{dealer.email}</td>
                      <td className="px-6 py-3 text-slate-400">{dealer.state}</td>
                      <td className="px-6 py-3">
                        <span className="capitalize text-slate-300">{dealer.plan}</span>
                      </td>
                      <td className="px-6 py-3">
                        <Badge variant={statusBadgeVariant(dealer.status)} className="capitalize">
                          {dealer.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-3 text-slate-400">{formatDate(dealer.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------
function StatCard({
  title,
  value,
  sub,
  accent,
}: {
  title: string;
  value: string;
  sub: string;
  accent: "blue" | "green" | "yellow" | "purple";
}) {
  const accentMap = {
    blue: "border-l-blue-500",
    green: "border-l-emerald-500",
    yellow: "border-l-amber-500",
    purple: "border-l-purple-500",
  };

  return (
    <Card className={`border-l-4 ${accentMap[accent]}`}>
      <CardContent className="pt-6">
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{title}</p>
        <p className="mt-1 text-2xl font-bold text-slate-100">{value}</p>
        <p className="mt-1 text-xs text-slate-500">{sub}</p>
      </CardContent>
    </Card>
  );
}

function PlanRow({
  label,
  count,
  total,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm text-slate-300">{label}</span>
        <span className="text-sm font-medium text-slate-100">
          {count} <span className="text-slate-500 font-normal">({pct}%)</span>
        </span>
      </div>
      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function StatusRow({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className={`w-2.5 h-2.5 rounded-full ${color}`} />
        <span className="text-sm text-slate-300">{label}</span>
      </div>
      <span className="text-sm font-medium text-slate-100">{count}</span>
    </div>
  );
}
