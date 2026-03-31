import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Dealer } from "@/types/database";

// Memoised fetch — shared between generateMetadata and Page
const getDealer = cache(async (slug: string): Promise<Dealer | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("dealers")
    .select("*")
    .eq("slug", slug)
    .single();

  if (error || !data) return null;
  return data as Dealer;
});

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata(
  props: PageProps
): Promise<Metadata> {
  const { slug } = await props.params;
  const dealer = await getDealer(slug);
  if (!dealer) return {};

  return {
    title: dealer.site_title || dealer.business_name,
    description:
      dealer.site_description ||
      `${dealer.business_name} — licensed FFL dealer in ${dealer.city}, ${dealer.state}`,
    openGraph: {
      title: dealer.site_title || dealer.business_name,
      description:
        dealer.site_description ||
        `${dealer.business_name} — licensed FFL dealer in ${dealer.city}, ${dealer.state}`,
      ...(dealer.hero_image_url
        ? { images: [{ url: dealer.hero_image_url }] }
        : {}),
    },
  };
}

// ---- Service card labels for common booking types ----
const SERVICE_ICONS: Record<string, string> = {
  ffl_transfer: "🔄",
  ccw_class: "🎓",
  gunsmithing: "🔧",
  consignment: "💼",
  other: "📋",
};

const SERVICE_LABELS: Record<string, string> = {
  ffl_transfer: "FFL Transfer",
  ccw_class: "CCW Class",
  gunsmithing: "Gunsmithing",
  consignment: "Consignment",
  other: "Other Services",
};

export default async function DealerHomePage(props: PageProps) {
  const { slug } = await props.params;
  const dealer = await getDealer(slug);

  if (!dealer || dealer.status !== "active") {
    notFound();
  }

  const themeColor = dealer.theme_color || "#1e3a5f";
  const base = `/dealer/${slug}`;

  const fullAddress = [
    dealer.address_line1,
    dealer.address_line2,
    `${dealer.city}, ${dealer.state} ${dealer.zip}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section
        className="relative text-white py-24 px-4 overflow-hidden"
        style={{ backgroundColor: themeColor }}
      >
        {dealer.hero_image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={dealer.hero_image_url}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-20"
          />
        )}
        <div className="relative max-w-4xl mx-auto text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-white/70 mb-3">
            Licensed FFL Dealer &mdash; {dealer.city}, {dealer.state}
          </p>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-4">
            {dealer.business_name}
          </h1>
          {dealer.site_description && (
            <p className="text-lg sm:text-xl text-white/80 max-w-2xl mx-auto mb-8 leading-relaxed">
              {dealer.site_description}
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href={`${base}/book`}
              className="inline-block px-7 py-3 rounded-lg font-semibold text-base bg-white text-slate-900 hover:bg-slate-100 transition-colors shadow-md"
            >
              Book an Appointment
            </Link>
            <Link
              href={`${base}/services`}
              className="inline-block px-7 py-3 rounded-lg font-semibold text-base border border-white/40 text-white hover:bg-white/10 transition-colors"
            >
              View Services
            </Link>
          </div>
        </div>
      </section>

      {/* ── Services overview ───────────────────────────────── */}
      {dealer.services && dealer.services.length > 0 && (
        <section className="py-16 px-4 bg-slate-50">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-10">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Our Services
              </h2>
              <p className="text-slate-500 mt-2">
                Professional firearms services from a licensed FFL dealer.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {dealer.services.map((svc) => {
                const price = dealer.pricing?.[svc];
                return (
                  <div
                    key={svc}
                    className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="text-3xl mb-3">
                      {SERVICE_ICONS[svc] ?? "🔫"}
                    </div>
                    <h3 className="font-bold text-slate-900 text-lg mb-1">
                      {SERVICE_LABELS[svc] ?? svc}
                    </h3>
                    {price && (
                      <p className="text-sm font-semibold text-slate-600 mb-2">
                        {price}
                      </p>
                    )}
                    <Link
                      href={`${base}/book`}
                      className="inline-block mt-2 text-sm font-medium hover:underline"
                      style={{ color: themeColor }}
                    >
                      Book now &rarr;
                    </Link>
                  </div>
                );
              })}
            </div>
            <div className="text-center mt-8">
              <Link
                href={`${base}/services`}
                className="inline-block px-6 py-2.5 rounded-lg text-sm font-semibold text-white hover:opacity-90 transition-opacity"
                style={{ backgroundColor: themeColor }}
              >
                See all services
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ── Location & Hours ────────────────────────────────── */}
      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-10">
          {/* Address */}
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-4">
              Find Us
            </h2>
            <address className="not-italic text-slate-600 text-base leading-relaxed space-y-1">
              <p className="font-semibold text-slate-800">
                {dealer.business_name}
              </p>
              <p>{dealer.address_line1}</p>
              {dealer.address_line2 && <p>{dealer.address_line2}</p>}
              <p>
                {dealer.city}, {dealer.state} {dealer.zip}
              </p>
            </address>
            <div className="mt-4 flex flex-col gap-2">
              <a
                href={`tel:${dealer.phone}`}
                className="flex items-center gap-2 text-sm font-medium hover:underline"
                style={{ color: themeColor }}
              >
                <svg
                  className="w-4 h-4"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
                </svg>
                {dealer.phone}
              </a>
              <a
                href={`mailto:${dealer.email}`}
                className="flex items-center gap-2 text-sm font-medium hover:underline"
                style={{ color: themeColor }}
              >
                <svg
                  className="w-4 h-4"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                  <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                </svg>
                {dealer.email}
              </a>
            </div>
            <div className="mt-5">
              <a
                href={`https://maps.google.com/?q=${encodeURIComponent(fullAddress)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block px-5 py-2 rounded-lg border text-sm font-medium transition-colors hover:bg-slate-50"
                style={{ borderColor: themeColor, color: themeColor }}
              >
                Get Directions
              </a>
            </div>
          </div>

          {/* Hours */}
          {dealer.hours && Object.keys(dealer.hours).length > 0 && (
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-4">
                Business Hours
              </h2>
              <table className="w-full text-sm text-slate-700">
                <tbody>
                  {Object.entries(dealer.hours).map(([day, hours]) => (
                    <tr key={day} className="border-b border-slate-100">
                      <td className="py-2 pr-4 capitalize font-medium text-slate-800 w-32">
                        {day}
                      </td>
                      <td className="py-2">{String(hours)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* ── CTA banner ──────────────────────────────────────── */}
      <section
        className="py-14 px-4 text-center text-white"
        style={{ backgroundColor: themeColor }}
      >
        <h2 className="text-2xl sm:text-3xl font-bold mb-3">
          Ready to get started?
        </h2>
        <p className="text-white/80 mb-6 max-w-md mx-auto">
          Schedule an appointment online or give us a call — we&apos;re happy
          to help.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href={`${base}/book`}
            className="inline-block px-7 py-3 rounded-lg font-semibold bg-white text-slate-900 hover:bg-slate-100 transition-colors"
          >
            Book Now
          </Link>
          <Link
            href={`${base}/contact`}
            className="inline-block px-7 py-3 rounded-lg font-semibold border border-white/40 text-white hover:bg-white/10 transition-colors"
          >
            Contact Us
          </Link>
        </div>
      </section>
    </>
  );
}
