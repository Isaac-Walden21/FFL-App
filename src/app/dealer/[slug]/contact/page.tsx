import { notFound } from "next/navigation";
import { cache } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import type { Dealer } from "@/types/database";
import { ContactForm } from "./contact-form";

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
    title: `Contact | ${dealer.business_name}`,
    description: `Get in touch with ${dealer.business_name} — a licensed FFL dealer in ${dealer.city}, ${dealer.state}.`,
  };
}

export default async function ContactPage(props: PageProps) {
  const { slug } = await props.params;
  const dealer = await getDealer(slug);

  if (!dealer || dealer.status !== "active") {
    notFound();
  }

  const themeColor = dealer.theme_color || "#1e3a5f";

  const fullAddress = [
    dealer.address_line1,
    dealer.address_line2,
    `${dealer.city}, ${dealer.state} ${dealer.zip}`,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <>
      {/* Page header */}
      <section
        className="py-14 px-4 text-white"
        style={{ backgroundColor: themeColor }}
      >
        <div className="max-w-4xl mx-auto">
          <p className="text-sm font-semibold uppercase tracking-widest text-white/60 mb-2">
            {dealer.business_name}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Contact Us
          </h1>
          <p className="mt-3 text-white/80 text-base max-w-xl">
            Have a question? Send us a message and we&apos;ll get back to you
            as soon as possible.
          </p>
        </div>
      </section>

      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-5 gap-10">
          {/* Contact form (3 cols) */}
          <div className="lg:col-span-3">
            <h2 className="text-xl font-bold text-slate-900 mb-6">
              Send a Message
            </h2>
            <ContactForm dealerId={dealer.id} themeColor={themeColor} />
          </div>

          {/* Contact details sidebar (2 cols) */}
          <aside className="lg:col-span-2 space-y-6">
            {/* Phone */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-start gap-4">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${themeColor}22` }}
                >
                  <svg
                    className="w-5 h-5"
                    style={{ color: themeColor }}
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
                  </svg>
                </div>
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wide font-semibold mb-0.5">
                    Phone
                  </p>
                  <a
                    href={`tel:${dealer.phone}`}
                    className="text-slate-800 font-semibold hover:underline"
                    style={{ color: themeColor }}
                  >
                    {dealer.phone}
                  </a>
                </div>
              </div>
            </div>

            {/* Email */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-start gap-4">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${themeColor}22` }}
                >
                  <svg
                    className="w-5 h-5"
                    style={{ color: themeColor }}
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                    <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                  </svg>
                </div>
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wide font-semibold mb-0.5">
                    Email
                  </p>
                  <a
                    href={`mailto:${dealer.email}`}
                    className="font-semibold hover:underline break-all"
                    style={{ color: themeColor }}
                  >
                    {dealer.email}
                  </a>
                </div>
              </div>
            </div>

            {/* Address */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-start gap-4">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${themeColor}22` }}
                >
                  <svg
                    className="w-5 h-5"
                    style={{ color: themeColor }}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wide font-semibold mb-0.5">
                    Address
                  </p>
                  <address className="not-italic text-slate-700 text-sm whitespace-pre-line">
                    {fullAddress}
                  </address>
                </div>
              </div>
            </div>

            {/* Hours */}
            {dealer.hours && Object.keys(dealer.hours).length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <h3 className="font-bold text-slate-900 mb-3 text-sm uppercase tracking-wide">
                  Hours
                </h3>
                <table className="w-full text-sm">
                  <tbody>
                    {Object.entries(dealer.hours).map(([day, hours]) => (
                      <tr
                        key={day}
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="py-1.5 pr-3 capitalize text-slate-500 w-24">
                          {day}
                        </td>
                        <td className="py-1.5 text-slate-800 font-medium">
                          {String(hours)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </aside>
        </div>
      </section>
    </>
  );
}
