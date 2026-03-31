import { notFound } from "next/navigation";
import { cache } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { BookingForm } from "@/components/booking/booking-form";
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
    title: `Book an Appointment | ${dealer.business_name}`,
    description: `Schedule an appointment with ${dealer.business_name} — a licensed FFL dealer in ${dealer.city}, ${dealer.state}.`,
  };
}

export default async function BookPage(props: PageProps) {
  const { slug } = await props.params;
  const dealer = await getDealer(slug);

  if (!dealer || dealer.status !== "active") {
    notFound();
  }

  const themeColor = dealer.theme_color || "#1e3a5f";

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
            Book an Appointment
          </h1>
          <p className="mt-3 text-white/80 text-base max-w-xl">
            Schedule your appointment online. We&apos;ll confirm your booking by
            email.
          </p>
        </div>
      </section>

      {/* Booking form */}
      <section className="py-16 px-4 bg-slate-950">
        <div className="max-w-2xl mx-auto">
          <BookingForm
            dealerId={dealer.id}
            dealerName={dealer.business_name}
            timezone={dealer.timezone}
            services={dealer.services ?? []}
          />
        </div>
      </section>

      {/* Fallback contact info */}
      <section className="py-10 px-4 bg-slate-900">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-slate-400 text-sm">
            Prefer to call?{" "}
            <a
              href={`tel:${dealer.phone}`}
              className="text-white font-semibold hover:underline"
            >
              {dealer.phone}
            </a>{" "}
            &mdash; we&apos;re happy to help.
          </p>
        </div>
      </section>
    </>
  );
}
