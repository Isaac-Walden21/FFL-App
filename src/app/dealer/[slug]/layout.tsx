import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ChatWidget } from "@/components/chat/chat-widget";
import type { Dealer } from "@/types/database";

async function getDealer(slug: string): Promise<Dealer | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("dealers")
    .select("*")
    .eq("slug", slug)
    .single();

  if (error || !data) return null;
  return data as Dealer;
}

export default async function DealerLayout(props: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const dealer = await getDealer(slug);

  if (!dealer || dealer.status !== "active") {
    notFound();
  }

  const base = `/dealer/${slug}`;
  const themeColor = dealer.theme_color || "#1e3a5f";

  const navLinks = [
    { href: base, label: "Home" },
    { href: `${base}/services`, label: "Services" },
    { href: `${base}/about`, label: "About" },
    { href: `${base}/book`, label: "Book Now" },
    { href: `${base}/contact`, label: "Contact" },
  ];

  const fullAddress = [
    dealer.address_line1,
    dealer.address_line2,
    `${dealer.city}, ${dealer.state} ${dealer.zip}`,
  ]
    .filter(Boolean)
    .join(", ");

  // Format hours for display: { monday: "9am-5pm", ... } or { monday: { open: "09:00", close: "17:00" } }
  const hoursEntries = dealer.hours ? Object.entries(dealer.hours) : [];

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Navigation */}
      <header
        className="sticky top-0 z-40 shadow-md"
        style={{ backgroundColor: themeColor }}
      >
        <nav className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Brand */}
            <Link
              href={base}
              className="flex items-center gap-2 text-white font-bold text-lg tracking-tight hover:opacity-90 transition-opacity"
            >
              {dealer.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={dealer.logo_url}
                  alt={dealer.business_name}
                  className="h-9 w-auto object-contain"
                />
              ) : (
                <span className="text-white">{dealer.business_name}</span>
              )}
            </Link>

            {/* Desktop nav */}
            <ul className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={`px-3 py-2 rounded text-sm font-medium transition-colors text-white/80 hover:text-white hover:bg-white/10 ${
                      link.label === "Book Now"
                        ? "!text-white !bg-white/20 hover:!bg-white/30 font-semibold"
                        : ""
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            {/* Mobile nav — simple stacked links via details/summary (no JS required) */}
            <details className="md:hidden group">
              <summary className="list-none cursor-pointer text-white p-2 rounded hover:bg-white/10 transition-colors">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              </summary>
              <div className="absolute right-4 mt-2 w-48 rounded-lg shadow-lg bg-slate-900 border border-slate-700 overflow-hidden z-50">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="block px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </details>
          </div>
        </nav>
      </header>

      {/* Page content */}
      <main className="flex-1">{props.children}</main>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-300 mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Brand / tagline */}
            <div>
              <h3 className="text-white font-bold text-lg mb-2">
                {dealer.business_name}
              </h3>
              {dealer.site_description && (
                <p className="text-sm text-slate-400 leading-relaxed">
                  {dealer.site_description}
                </p>
              )}
              {dealer.ffl_number && (
                <p className="text-xs text-slate-500 mt-3">
                  FFL #{dealer.ffl_number}
                </p>
              )}
            </div>

            {/* Contact */}
            <div>
              <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-3">
                Contact
              </h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <a
                    href={`tel:${dealer.phone}`}
                    className="hover:text-white transition-colors"
                  >
                    {dealer.phone}
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${dealer.email}`}
                    className="hover:text-white transition-colors"
                  >
                    {dealer.email}
                  </a>
                </li>
                <li className="text-slate-400">{fullAddress}</li>
              </ul>
            </div>

            {/* Hours */}
            {hoursEntries.length > 0 && (
              <div>
                <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-3">
                  Hours
                </h4>
                <ul className="space-y-1 text-sm">
                  {hoursEntries.map(([day, hours]) => (
                    <li key={day} className="flex justify-between gap-4">
                      <span className="capitalize text-slate-400">{day}</span>
                      <span>{String(hours)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="border-t border-slate-800 mt-8 pt-6 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-slate-500">
            <p>
              &copy; {new Date().getFullYear()} {dealer.business_name}. All
              rights reserved.
            </p>
            <p>Licensed Federal Firearms Dealer</p>
          </div>
        </div>
      </footer>

      {/* AI Chat Widget */}
      <ChatWidget
        dealerId={dealer.id}
        dealerName={dealer.business_name}
        themeColor={themeColor}
      />
    </div>
  );
}
