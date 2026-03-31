"use client";

import { useEffect, useState, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DealerStatus } from "@/types/database";
import { createClient } from "@/lib/supabase/client";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface DealerRow {
  id: string;
  business_name: string;
  email: string;
  phone: string;
  state: string;
  city: string;
  plan: "base" | "pro";
  status: DealerStatus;
  created_at: string;
  onboarded_at: string | null;
  stripe_subscription_id: string | null;
}

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
  "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
  "VA","WA","WV","WI","WY",
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function statusVariant(status: DealerStatus): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "active": return "default";
    case "pending": return "outline";
    case "suspended": return "destructive";
    case "cancelled": return "secondary";
    default: return "secondary";
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function DealerManagementPage() {
  const [dealers, setDealers] = useState<DealerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [stateFilter, setStateFilter] = useState<string>("all");

  // Selected dealer for detail panel
  const [selected, setSelected] = useState<DealerRow | null>(null);
  const [updating, setUpdating] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);

  // Load dealers from Supabase directly (client-side, uses anon key — RLS must allow admin)
  const loadDealers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error: fetchError } = await (supabase as any)
        .from("dealers")
        .select(
          "id, business_name, email, phone, state, city, plan, status, created_at, onboarded_at, stripe_subscription_id"
        )
        .order("created_at", { ascending: false });

      if (fetchError) throw fetchError;
      setDealers(data ?? []);
    } catch (err) {
      setError("Failed to load dealers. Make sure you are signed in as an admin.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDealers();
  }, [loadDealers]);

  // Update dealer status via admin API
  async function updateStatus(dealerId: string, newStatus: DealerStatus) {
    setUpdating(true);
    setUpdateMsg(null);
    try {
      const supabase = createClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: sessionData } = await (supabase as any).auth.getSession();
      const token = sessionData?.session?.access_token;

      const res = await fetch("/api/admin/dealers", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dealer_id: dealerId, status: newStatus }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Update failed");

      setUpdateMsg(`Status updated to "${newStatus}"`);
      // Refresh local state
      setDealers((prev) =>
        prev.map((d) => (d.id === dealerId ? { ...d, status: newStatus } : d))
      );
      if (selected?.id === dealerId) {
        setSelected((prev) => (prev ? { ...prev, status: newStatus } : prev));
      }
    } catch (err) {
      setUpdateMsg(err instanceof Error ? err.message : "Failed to update");
    } finally {
      setUpdating(false);
    }
  }

  // Filtered dealers
  const filtered = dealers.filter((d) => {
    const matchSearch =
      !search ||
      d.business_name.toLowerCase().includes(search.toLowerCase()) ||
      d.email.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || d.status === statusFilter;
    const matchState = stateFilter === "all" || d.state === stateFilter;
    return matchSearch && matchStatus && matchState;
  });

  return (
    <div className="flex gap-6 h-full">
      {/* Main panel */}
      <div className="flex-1 min-w-0 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">Dealer Management</h1>
            <p className="text-slate-400 mt-1">
              {filtered.length} of {dealers.length} dealers
            </p>
          </div>
          <Button onClick={loadDealers} variant="outline" size="sm" disabled={loading}>
            {loading ? "Loading..." : "Refresh"}
          </Button>
        </div>

        {/* Filters */}
        <div className="flex gap-3 flex-wrap">
          <Input
            placeholder="Search name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-xs"
          />

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          <Select value={stateFilter} onValueChange={setStateFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="State" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All states</SelectItem>
              {US_STATES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {(search || statusFilter !== "all" || stateFilter !== "all") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
                setStateFilter("all");
              }}
            >
              Clear filters
            </Button>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-lg bg-red-900/30 border border-red-700 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* Table */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="text-left px-5 py-3 font-medium">Business</th>
                  <th className="text-left px-5 py-3 font-medium">Status</th>
                  <th className="text-left px-5 py-3 font-medium">Plan</th>
                  <th className="text-left px-5 py-3 font-medium">State</th>
                  <th className="text-left px-5 py-3 font-medium">Created</th>
                  <th className="text-left px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                      Loading dealers...
                    </td>
                  </tr>
                )}
                {!loading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                      No dealers match your filters.
                    </td>
                  </tr>
                )}
                {!loading &&
                  filtered.map((dealer, i) => (
                    <tr
                      key={dealer.id}
                      onClick={() => {
                        setSelected(dealer);
                        setUpdateMsg(null);
                      }}
                      className={`border-b border-slate-800/50 hover:bg-slate-800/40 transition-colors cursor-pointer ${
                        selected?.id === dealer.id ? "bg-slate-800/60" : ""
                      } ${i === filtered.length - 1 ? "border-b-0" : ""}`}
                    >
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-100">{dealer.business_name}</div>
                        <div className="text-xs text-slate-500">{dealer.email}</div>
                      </td>
                      <td className="px-5 py-3">
                        <Badge variant={statusVariant(dealer.status)} className="capitalize">
                          {dealer.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`capitalize font-medium ${
                            dealer.plan === "pro" ? "text-purple-400" : "text-blue-400"
                          }`}
                        >
                          {dealer.plan}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-400">{dealer.state}</td>
                      <td className="px-5 py-3 text-slate-400">{formatDate(dealer.created_at)}</td>
                      <td className="px-5 py-3">
                        <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                          {dealer.status !== "active" && (
                            <Button
                              size="sm"
                              variant="default"
                              className="h-7 text-xs bg-emerald-700 hover:bg-emerald-600"
                              onClick={() => updateStatus(dealer.id, "active")}
                              disabled={updating}
                            >
                              Activate
                            </Button>
                          )}
                          {dealer.status === "active" && (
                            <Button
                              size="sm"
                              variant="destructive"
                              className="h-7 text-xs"
                              onClick={() => updateStatus(dealer.id, "suspended")}
                              disabled={updating}
                            >
                              Suspend
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Detail side panel */}
      {selected && (
        <div className="w-80 flex-shrink-0">
          <Card className="sticky top-0">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <CardTitle className="text-base">{selected.business_name}</CardTitle>
                <button
                  onClick={() => setSelected(null)}
                  className="text-slate-500 hover:text-slate-300 transition-colors text-lg leading-none"
                >
                  ✕
                </button>
              </div>
              <Badge variant={statusVariant(selected.status)} className="capitalize w-fit">
                {selected.status}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <DetailRow label="Email" value={selected.email} />
              <DetailRow label="Phone" value={selected.phone} />
              <DetailRow label="Location" value={`${selected.city}, ${selected.state}`} />
              <DetailRow label="Plan" value={selected.plan.toUpperCase()} />
              <DetailRow label="Joined" value={formatDate(selected.created_at)} />
              {selected.onboarded_at && (
                <DetailRow label="Onboarded" value={formatDate(selected.onboarded_at)} />
              )}
              {selected.stripe_subscription_id && (
                <DetailRow
                  label="Subscription"
                  value={selected.stripe_subscription_id}
                  mono
                />
              )}

              {updateMsg && (
                <p className="text-xs text-emerald-400 bg-emerald-900/20 border border-emerald-800 rounded px-3 py-2">
                  {updateMsg}
                </p>
              )}

              <div className="pt-2 space-y-2">
                {selected.status !== "active" && (
                  <Button
                    className="w-full bg-emerald-700 hover:bg-emerald-600"
                    size="sm"
                    onClick={() => updateStatus(selected.id, "active")}
                    disabled={updating}
                  >
                    Activate Dealer
                  </Button>
                )}
                {selected.status === "active" && (
                  <Button
                    className="w-full"
                    variant="destructive"
                    size="sm"
                    onClick={() => updateStatus(selected.id, "suspended")}
                    disabled={updating}
                  >
                    Suspend Dealer
                  </Button>
                )}
                {selected.status !== "cancelled" && (
                  <Button
                    className="w-full"
                    variant="outline"
                    size="sm"
                    onClick={() => updateStatus(selected.id, "cancelled")}
                    disabled={updating}
                  >
                    Cancel Account
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function DetailRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-xs text-slate-500 uppercase tracking-wider">{label}</p>
      <p className={`text-sm text-slate-200 mt-0.5 ${mono ? "font-mono text-xs break-all" : ""}`}>
        {value}
      </p>
    </div>
  );
}
