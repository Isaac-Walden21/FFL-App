import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Booking, ChatConversation } from "@/types/database";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { CalendarDays, Clock, MessageSquare, Users } from "lucide-react";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseAny = any;

const STATUS_COLORS: Record<string, string> = {
  pending:   "bg-yellow-100 text-yellow-800 border-yellow-200",
  confirmed: "bg-green-100 text-green-800 border-green-200",
  completed: "bg-blue-100 text-blue-800 border-blue-200",
  cancelled: "bg-red-100 text-red-800 border-red-200",
  no_show:   "bg-slate-100 text-slate-600 border-slate-200",
};

export default async function DashboardPage() {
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

  const now = new Date();
  const monthStart = startOfMonth(now).toISOString();
  const monthEnd = endOfMonth(now).toISOString();

  // Parallel data fetches
  const [
    { count: totalMonthBookings },
    { count: pendingBookings },
    { count: chatCount },
    { count: leadCount },
    { data: recentBookings },
    { data: recentConversations },
  ] = await Promise.all([
    db.from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("dealer_id", dealer.id)
      .gte("created_at", monthStart)
      .lte("created_at", monthEnd) as Promise<{ count: number | null }>,

    db.from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("dealer_id", dealer.id)
      .eq("status", "pending") as Promise<{ count: number | null }>,

    db.from("chat_conversations")
      .select("id", { count: "exact", head: true })
      .eq("dealer_id", dealer.id) as Promise<{ count: number | null }>,

    db.from("leads")
      .select("id", { count: "exact", head: true })
      .eq("dealer_id", dealer.id) as Promise<{ count: number | null }>,

    db.from("bookings")
      .select("id, customer_name, customer_email, booking_type, date, start_time, status, created_at")
      .eq("dealer_id", dealer.id)
      .order("created_at", { ascending: false })
      .limit(10) as Promise<{ data: Booking[] | null }>,

    db.from("chat_conversations")
      .select("id, visitor_name, visitor_email, created_at, updated_at")
      .eq("dealer_id", dealer.id)
      .order("updated_at", { ascending: false })
      .limit(5) as Promise<{ data: ChatConversation[] | null }>,
  ]);

  const stats = [
    {
      label: "Bookings This Month",
      value: totalMonthBookings ?? 0,
      icon: CalendarDays,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      label: "Pending Bookings",
      value: pendingBookings ?? 0,
      icon: Clock,
      color: "text-yellow-600",
      bg: "bg-yellow-50",
    },
    {
      label: "Chat Conversations",
      value: chatCount ?? 0,
      icon: MessageSquare,
      color: "text-purple-600",
      bg: "bg-purple-50",
    },
    {
      label: "Total Leads",
      value: leadCount ?? 0,
      icon: Users,
      color: "text-green-600",
      bg: "bg-green-50",
    },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      {/* Page header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          Welcome back, {dealer.business_name}
        </h2>
        <p className="text-slate-500 mt-1 text-sm">
          Here&apos;s what&apos;s happening at your dealership.
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, icon: Icon, color, bg }) => (
          <div
            key={label}
            className="bg-white rounded-xl border border-slate-200 p-5 flex items-start gap-4 shadow-sm"
          >
            <div className={`${bg} ${color} p-2.5 rounded-lg`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{value}</p>
              <p className="text-sm text-slate-500 mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Two-column lower section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Bookings */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">Recent Bookings</h3>
            <a
              href="/dashboard/bookings"
              className="text-xs text-blue-600 hover:underline"
            >
              View all
            </a>
          </div>
          <div className="divide-y divide-slate-100">
            {!recentBookings || recentBookings.length === 0 ? (
              <p className="px-6 py-8 text-center text-slate-400 text-sm">
                No bookings yet.
              </p>
            ) : (
              recentBookings.map((b) => (
                <div
                  key={b.id}
                  className="px-6 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {b.customer_name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {b.booking_type.replace(/_/g, " ")} &middot;{" "}
                      {b.date
                        ? format(new Date(b.date), "MMM d")
                        : "—"}{" "}
                      at {b.start_time.slice(0, 5)}
                    </p>
                  </div>
                  <span
                    className={`ml-3 flex-shrink-0 text-xs font-medium px-2 py-0.5 rounded-full border ${
                      STATUS_COLORS[b.status] ?? STATUS_COLORS.pending
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Conversations */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">
              Recent Chat Conversations
            </h3>
            <a
              href="/dashboard/analytics"
              className="text-xs text-blue-600 hover:underline"
            >
              Analytics
            </a>
          </div>
          <div className="divide-y divide-slate-100">
            {!recentConversations || recentConversations.length === 0 ? (
              <p className="px-6 py-8 text-center text-slate-400 text-sm">
                No conversations yet.
              </p>
            ) : (
              recentConversations.map((c) => (
                <div
                  key={c.id}
                  className="px-6 py-3 flex items-center gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="h-8 w-8 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                    <MessageSquare className="h-4 w-4 text-purple-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">
                      {c.visitor_name ?? c.visitor_email ?? "Anonymous visitor"}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {format(new Date(c.updated_at), "MMM d, h:mm a")}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
