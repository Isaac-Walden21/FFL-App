import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Dealer } from "@/types/database";
import { LogoutButton } from "@/components/dashboard/logout-button";
import {
  LayoutDashboard,
  CalendarDays,
  BarChart2,
  Settings,
} from "lucide-react";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseAny = any;

const navItems = [
  { label: "Overview",   href: "/dashboard",            icon: LayoutDashboard },
  { label: "Bookings",   href: "/dashboard/bookings",   icon: CalendarDays },
  { label: "Analytics",  href: "/dashboard/analytics",  icon: BarChart2 },
  { label: "Settings",   href: "/dashboard/settings",   icon: Settings },
];

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: dealer } = await (supabase as SupabaseAny)
    .from("dealers")
    .select(
      "id, business_name, slug, plan, status, stripe_customer_id, stripe_subscription_id"
    )
    .eq("user_id", user.id)
    .single() as { data: Pick<Dealer, "id" | "business_name" | "slug" | "plan" | "status" | "stripe_customer_id" | "stripe_subscription_id"> | null };

  if (!dealer) {
    redirect("/onboarding");
  }

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col">
        {/* Logo / Brand */}
        <div className="px-6 py-5 border-b border-slate-800">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-md bg-blue-600 flex items-center justify-center">
              <span className="text-white font-bold text-sm">F</span>
            </div>
            <span className="font-semibold text-slate-100 text-sm tracking-wide">
              FFLSite
            </span>
          </Link>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map(({ label, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-3 py-2 rounded-md text-sm text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors group"
            >
              <Icon className="h-4 w-4 flex-shrink-0 text-slate-500 group-hover:text-slate-300 transition-colors" />
              {label}
            </Link>
          ))}
        </nav>

        {/* Bottom: plan badge + site link */}
        <div className="px-4 py-4 border-t border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">Plan</span>
            <span
              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                dealer.plan === "pro"
                  ? "bg-blue-900 text-blue-300"
                  : "bg-slate-700 text-slate-300"
              }`}
            >
              {dealer.plan === "pro" ? "Pro" : "Base"}
            </span>
          </div>
          <Link
            href={`/${dealer.slug}`}
            target="_blank"
            className="block text-xs text-slate-500 hover:text-slate-300 transition-colors truncate"
          >
            View your site →
          </Link>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top header */}
        <header className="h-14 flex-shrink-0 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6">
          <h1 className="text-sm font-semibold text-slate-100 truncate">
            {dealer.business_name}
          </h1>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 hidden sm:block">
              {user.email}
            </span>
            <LogoutButton />
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto bg-slate-50">
          {children}
        </main>
      </div>
    </div>
  );
}
