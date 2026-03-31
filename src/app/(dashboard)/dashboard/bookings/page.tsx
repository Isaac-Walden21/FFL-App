import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { BookingStatusButton } from "@/components/dashboard/booking-status-button";
import { BookingsFilter } from "@/components/dashboard/bookings-filter";
import type { Booking, BookingStatus } from "@/types/database";
import { format } from "date-fns";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseAny = any;

const STATUS_PILL: Record<BookingStatus, string> = {
  pending:   "bg-yellow-100 text-yellow-800 border-yellow-200",
  confirmed: "bg-green-100 text-green-800 border-green-200",
  completed: "bg-blue-100 text-blue-800 border-blue-200",
  cancelled: "bg-red-100 text-red-800 border-red-200",
  no_show:   "bg-slate-100 text-slate-500 border-slate-200",
};

const TYPE_LABELS: Record<string, string> = {
  ffl_transfer:  "FFL Transfer",
  ccw_class:     "CCW Class",
  gunsmithing:   "Gunsmithing",
  consignment:   "Consignment",
  other:         "Other",
};

interface PageProps {
  searchParams: Promise<{ status?: string }>;
}

export default async function BookingsPage({ searchParams }: PageProps) {
  const { status: statusFilter } = await searchParams;

  const supabase = await createClient();
  const db = supabase as SupabaseAny;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: dealer } = await db
    .from("dealers")
    .select("id")
    .eq("user_id", user.id)
    .single() as { data: { id: string } | null };

  if (!dealer) redirect("/onboarding");

  let query = db
    .from("bookings")
    .select(
      "id, customer_name, customer_email, customer_phone, booking_type, date, start_time, end_time, status, notes, created_at"
    )
    .eq("dealer_id", dealer.id)
    .order("date", { ascending: false })
    .order("start_time", { ascending: false });

  if (statusFilter && statusFilter !== "all") {
    query = query.eq("status", statusFilter);
  }

  const { data: bookings } = await query as { data: Booking[] | null };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Bookings</h2>
          <p className="text-slate-500 mt-1 text-sm">
            {bookings?.length ?? 0} booking
            {(bookings?.length ?? 0) !== 1 ? "s" : ""}
            {statusFilter && statusFilter !== "all"
              ? ` with status "${statusFilter}"`
              : " total"}
          </p>
        </div>
        <Suspense>
          <BookingsFilter />
        </Suspense>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {!bookings || bookings.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-slate-400 text-sm">No bookings found.</p>
            {statusFilter && statusFilter !== "all" && (
              <p className="text-slate-400 text-xs mt-1">
                Try clearing the status filter.
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left px-6 py-3 font-medium text-slate-600 whitespace-nowrap">
                    Date
                  </th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600 whitespace-nowrap">
                    Time
                  </th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">
                    Customer
                  </th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">
                    Type
                  </th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">
                    Status
                  </th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr
                    key={b.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="px-6 py-3 whitespace-nowrap text-slate-700">
                      {b.date ? format(new Date(b.date), "MMM d, yyyy") : "—"}
                    </td>
                    <td className="px-6 py-3 whitespace-nowrap text-slate-500">
                      {b.start_time?.slice(0, 5) ?? "—"}
                      {b.end_time ? `–${b.end_time.slice(0, 5)}` : ""}
                    </td>
                    <td className="px-6 py-3">
                      <p className="font-medium text-slate-800">
                        {b.customer_name}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {b.customer_email}
                      </p>
                      {b.customer_phone && (
                        <p className="text-xs text-slate-400">
                          {b.customer_phone}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-3 text-slate-600 whitespace-nowrap">
                      {TYPE_LABELS[b.booking_type] ?? b.booking_type}
                    </td>
                    <td className="px-6 py-3">
                      <span
                        className={`inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full border ${
                          STATUS_PILL[b.status] ?? STATUS_PILL.pending
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="px-6 py-3">
                      <BookingStatusButton
                        bookingId={b.id}
                        currentStatus={b.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
