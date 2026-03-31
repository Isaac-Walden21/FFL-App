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
    title: `Services | ${dealer.business_name}`,
    description: `Explore the firearms services offered by ${dealer.business_name} — a licensed FFL dealer in ${dealer.city}, ${dealer.state}.`,
  };
}

const SERVICE_ICONS: Record<string, string> = {
  ffl_transfer: "🔄",
  ccw_class: "🎓",
  gunsmithing: "🔧",
  consignment: "💼",
  other: "📋",
};

const SERVICE_LABELS: Record<string, string> = {
  ffl_transfer: "FFL Transfer",
  ccw_class: "CCW Permit Class",
  gunsmithing: "Gunsmithing",
  consignment: "Consignment Sales",
  other: "Other Services",
};

const SERVICE_DESCRIPTIONS: Record<string, string> = {
  ffl_transfer:
    "Buy firearms online and have them shipped directly to us. We handle all federal paperwork, background checks, and ensure a smooth, legal transfer to you.",
  ccw_class:
    "Comprehensive concealed carry permit courses taught by certified instructors. Covers safety, legal requirements, and hands-on training.",
  gunsmithing:
    "Professional gunsmithing and repair services. From basic maintenance and cleaning to modifications, sights, and custom work.",
  consignment:
    "Looking to sell your firearm? Let us handle it. We list, market, and sell your firearm on your behalf — you get paid when it sells.",
  other:
    "Additional firearms-related services available. Contact us to learn more about what we can do for you.",
};

export default async function ServicesPage(props: PageProps) {
  const { slug } = await props.params;
  const dealer = await getDealer(slug);

  if (!dealer || dealer.status !== "active") {
    notFound();
  }

  const themeColor = dealer.theme_color || "#1e3a5f";
  const base = `/dealer/${slug}`;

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
            Our Services
          </h1>
          <p className="mt-3 text-white/80 text-base max-w-xl">
            Everything a licensed FFL dealer can offer — professional,
            compliant, and tailored to firearm owners.
          </p>
        </div>
      </section>

      {/* Services grid */}
      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto">
          {dealer.services && dealer.services.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
              {dealer.services.map((svc) => {
                const price = dealer.pricing?.[svc];
                const label = SERVICE_LABELS[svc] ?? svc;
                const description =
                  SERVICE_DESCRIPTIONS[svc] ??
                  "Professional service from a licensed FFL dealer.";
                const icon = SERVICE_ICONS[svc] ?? "🔫";

                return (
                  <div
                    key={svc}
                    className="bg-white rounded-2xl border border-slate-200 p-7 shadow-sm hover:shadow-md transition-shadow flex flex-col"
                  >
                    <div className="flex items-start gap-4 mb-4">
                      <span className="text-4xl leading-none flex-shrink-0">
                        {icon}
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-xl font-bold text-slate-900">
                          {label}
                        </h2>
                        {price && (
                          <p
                            className="text-sm font-semibold mt-0.5"
                            style={{ color: themeColor }}
                          >
                            {price}
                          </p>
                        )}
                      </div>
                    </div>

                    <p className="text-slate-600 text-sm leading-relaxed flex-1 mb-6">
                      {description}
                    </p>

                    <Link
                      href={`${base}/book`}
                      className="self-start inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold text-white hover:opacity-90 transition-opacity"
                      style={{ backgroundColor: themeColor }}
                    >
                      Book {label}
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-16 text-slate-500">
              <p className="text-lg">
                No services listed yet. Please contact us to learn more.
              </p>
              <Link
                href={`${base}/contact`}
                className="inline-block mt-4 px-6 py-2.5 rounded-lg text-sm font-semibold text-white hover:opacity-90 transition-opacity"
                style={{ backgroundColor: themeColor }}
              >
                Contact Us
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Pricing note */}
      {dealer.additional_info && (
        <section className="py-10 px-4 bg-slate-50">
          <div className="max-w-3xl mx-auto">
            <h3 className="text-lg font-bold text-slate-800 mb-2">
              Additional Information
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-line">
              {dealer.additional_info}
            </p>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="py-14 px-4 text-center bg-slate-900 text-white">
        <h2 className="text-2xl font-bold mb-3">
          Questions about a service?
        </h2>
        <p className="text-slate-400 mb-6 max-w-md mx-auto text-sm">
          We&apos;re happy to answer any questions before you book. Reach out
          anytime.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href={`${base}/book`}
            className="inline-block px-7 py-3 rounded-lg font-semibold text-slate-900 bg-white hover:bg-slate-100 transition-colors"
          >
            Schedule an Appointment
          </Link>
          <Link
            href={`${base}/contact`}
            className="inline-block px-7 py-3 rounded-lg font-semibold border border-white/30 text-white hover:bg-white/10 transition-colors"
          >
            Get in Touch
          </Link>
        </div>
      </section>
    </>
  );
}
