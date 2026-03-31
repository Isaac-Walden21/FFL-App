import { notFound } from "next/navigation";
import Link from "next/link";
import { cache } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import type { Dealer } from "@/types/database";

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

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const { slug } = await props.params;
  const dealer = await getDealer(slug);
  if (!dealer) return {};

  return {
    title: `About | ${dealer.business_name}`,
    description: `Learn more about ${dealer.business_name}, a licensed Federal Firearms Dealer located in ${dealer.city}, ${dealer.state}.`,
  };
}

export default async function AboutPage(props: PageProps) {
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
    .join("\n");

  const mapsUrl = `https://maps.google.com/?q=${encodeURIComponent(
    [dealer.address_line1, dealer.city, dealer.state, dealer.zip]
      .filter(Boolean)
      .join(", ")
  )}`;

  return (
    <>
      {/* Page header */}
      <section
        className="py-14 px-4 text-white"
        style={{ backgroundColor: themeColor }}
      >
        <div className="max-w-4xl mx-auto">
          <p className="text-sm font-semibold uppercase tracking-widest text-white/60 mb-2">
            About
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {dealer.business_name}
          </h1>
          <p className="mt-3 text-white/80 text-base max-w-xl">
            A federally licensed firearms dealer serving {dealer.city},{" "}
            {dealer.state} and surrounding communities.
          </p>
        </div>
      </section>

      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* About copy */}
          <div className="lg:col-span-2 space-y-8">
            {dealer.site_description && (
              <div>
                <h2 className="text-xl font-bold text-slate-900 mb-3">
                  About Us
                </h2>
                <p className="text-slate-600 leading-relaxed">
                  {dealer.site_description}
                </p>
              </div>
            )}

            {dealer.additional_info && (
              <div>
                <h2 className="text-xl font-bold text-slate-900 mb-3">
                  Additional Information
                </h2>
                <p className="text-slate-600 leading-relaxed whitespace-pre-line">
                  {dealer.additional_info}
                </p>
              </div>
            )}

            {/* FFL credentials */}
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-3">
                Licensing &amp; Credentials
              </h2>
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 space-y-3">
                {dealer.ffl_number && (
                  <div className="flex items-start gap-3">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-white text-sm font-bold mt-0.5"
                      style={{ backgroundColor: themeColor }}
                    >
                      ✓
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800 text-sm">
                        Federal Firearms License
                      </p>
                      <p className="text-slate-500 text-sm font-mono mt-0.5">
                        FFL #{dealer.ffl_number}
                      </p>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-white text-sm font-bold mt-0.5"
                    style={{ backgroundColor: themeColor }}
                  >
                    ✓
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 text-sm">
                      ATF Compliant
                    </p>
                    <p className="text-slate-500 text-sm mt-0.5">
                      All transactions follow federal and state regulations.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-white text-sm font-bold mt-0.5"
                    style={{ backgroundColor: themeColor }}
                  >
                    ✓
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 text-sm">
                      NICS Background Checks
                    </p>
                    <p className="text-slate-500 text-sm mt-0.5">
                      All firearm transfers include mandatory federal background
                      checks.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar: contact, hours, address */}
          <aside className="space-y-6">
            {/* Business info */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-4">
                Business Information
              </h3>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-slate-400 uppercase tracking-wide text-xs font-semibold mb-0.5">
                    Phone
                  </dt>
                  <dd>
                    <a
                      href={`tel:${dealer.phone}`}
                      className="font-medium hover:underline"
                      style={{ color: themeColor }}
                    >
                      {dealer.phone}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400 uppercase tracking-wide text-xs font-semibold mb-0.5">
                    Email
                  </dt>
                  <dd>
                    <a
                      href={`mailto:${dealer.email}`}
                      className="font-medium hover:underline break-all"
                      style={{ color: themeColor }}
                    >
                      {dealer.email}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400 uppercase tracking-wide text-xs font-semibold mb-0.5">
                    Address
                  </dt>
                  <dd className="text-slate-700 whitespace-pre-line">
                    {fullAddress}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Hours */}
            {dealer.hours && Object.keys(dealer.hours).length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <h3 className="font-bold text-slate-900 mb-4">
                  Business Hours
                </h3>
                <table className="w-full text-sm">
                  <tbody>
                    {Object.entries(dealer.hours).map(([day, hours]) => (
                      <tr key={day} className="border-b border-slate-100 last:border-0">
                        <td className="py-1.5 pr-3 capitalize text-slate-500 font-medium w-24">
                          {day}
                        </td>
                        <td className="py-1.5 text-slate-800">
                          {String(hours)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Map placeholder */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-3">Location</h3>
              {/* Static map placeholder */}
              <div
                className="w-full h-36 rounded-lg mb-4 flex items-center justify-center text-white/80 text-sm font-medium"
                style={{ backgroundColor: `${themeColor}22` }}
              >
                <div className="text-center">
                  <svg
                    className="w-10 h-10 mx-auto mb-1"
                    style={{ color: themeColor }}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  <span style={{ color: themeColor }} className="font-semibold">
                    {dealer.city}, {dealer.state}
                  </span>
                </div>
              </div>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-center w-full py-2 rounded-lg border text-sm font-medium transition-colors hover:bg-slate-50"
                style={{ borderColor: themeColor, color: themeColor }}
              >
                Open in Google Maps
              </a>
            </div>
          </aside>
        </div>
      </section>

      {/* CTA */}
      <section
        className="py-14 px-4 text-center text-white"
        style={{ backgroundColor: themeColor }}
      >
        <h2 className="text-2xl font-bold mb-3">Ready to work with us?</h2>
        <p className="text-white/80 mb-6 max-w-md mx-auto">
          Schedule an appointment online or give us a call.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href={`${base}/book`}
            className="inline-block px-7 py-3 rounded-lg font-semibold bg-white text-slate-900 hover:bg-slate-100 transition-colors"
          >
            Book an Appointment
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
