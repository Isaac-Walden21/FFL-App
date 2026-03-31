"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Dealer, BookingSlot, BookingType } from "@/types/database";
import { Plus, Trash2, Check, Loader2 } from "lucide-react";

type DealerFormFields = Pick<
  Dealer,
  | "business_name"
  | "phone"
  | "email"
  | "website"
  | "address_line1"
  | "address_line2"
  | "city"
  | "state"
  | "zip"
  | "ffl_number"
  | "additional_info"
  | "site_title"
  | "site_description"
  | "theme_color"
  | "services"
  | "hours"
  | "pricing"
>;

interface Props {
  dealer: Dealer;
  slots: BookingSlot[];
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const BOOKING_TYPES: BookingType[] = [
  "ffl_transfer",
  "ccw_class",
  "gunsmithing",
  "consignment",
  "other",
];

const TYPE_LABELS: Record<BookingType, string> = {
  ffl_transfer: "FFL Transfer",
  ccw_class:    "CCW Class",
  gunsmithing:  "Gunsmithing",
  consignment:  "Consignment",
  other:        "Other",
};

const INITIAL_HOURS: Record<string, string> = {
  monday:    "9:00 AM - 5:00 PM",
  tuesday:   "9:00 AM - 5:00 PM",
  wednesday: "9:00 AM - 5:00 PM",
  thursday:  "9:00 AM - 5:00 PM",
  friday:    "9:00 AM - 5:00 PM",
  saturday:  "10:00 AM - 3:00 PM",
  sunday:    "Closed",
};

export function SettingsForm({ dealer, slots }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Services as local state (array)
  const [services, setServices] = useState<string[]>(dealer.services ?? []);
  const [newService, setNewService] = useState("");

  // Hours as local state
  const [hours, setHours] = useState<Record<string, string>>(
    Object.keys(INITIAL_HOURS).reduce<Record<string, string>>((acc, day) => {
      acc[day] = (dealer.hours as Record<string, string>)?.[day] ?? INITIAL_HOURS[day];
      return acc;
    }, {})
  );

  // Pricing
  const [pricing, setPricing] = useState<Record<string, string>>(
    (dealer.pricing as Record<string, string>) ?? {}
  );
  const [pricingKey, setPricingKey] = useState("");
  const [pricingVal, setPricingVal] = useState("");

  const { register, handleSubmit, formState: { errors } } = useForm<DealerFormFields>({
    defaultValues: {
      business_name:    dealer.business_name,
      phone:            dealer.phone,
      email:            dealer.email,
      website:          dealer.website ?? "",
      address_line1:    dealer.address_line1,
      address_line2:    dealer.address_line2 ?? "",
      city:             dealer.city,
      state:            dealer.state,
      zip:              dealer.zip,
      ffl_number:       dealer.ffl_number ?? "",
      additional_info:  dealer.additional_info ?? "",
      site_title:       dealer.site_title ?? "",
      site_description: dealer.site_description ?? "",
      theme_color:      dealer.theme_color ?? "#1e3a5f",
    },
  });

  async function onSubmit(values: DealerFormFields) {
    setError(null);
    setSaved(false);

    startTransition(async () => {
      try {
        const res = await fetch("/api/dealers/update", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...values,
            services,
            hours,
            pricing,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error ?? "Failed to save changes");
          return;
        }
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
        router.refresh();
      } catch {
        setError("Network error. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-10">
      {/* ── Business Info ── */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">Business Information</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Basic details shown on your public site.
          </p>
        </div>
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <Label htmlFor="business_name">Business Name</Label>
            <Input
              id="business_name"
              {...register("business_name", { required: true })}
              className="mt-1.5 bg-white border-slate-300 text-slate-900 focus:ring-blue-500"
            />
            {errors.business_name && (
              <p className="text-xs text-red-500 mt-1">Required</p>
            )}
          </div>

          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              type="tel"
              {...register("phone", { required: true })}
              className="mt-1.5 bg-white border-slate-300 text-slate-900"
            />
          </div>

          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              {...register("email", { required: true })}
              className="mt-1.5 bg-white border-slate-300 text-slate-900"
            />
          </div>

          <div>
            <Label htmlFor="ffl_number">FFL Number</Label>
            <Input
              id="ffl_number"
              {...register("ffl_number")}
              className="mt-1.5 bg-white border-slate-300 text-slate-900"
            />
          </div>

          <div>
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              type="url"
              placeholder="https://"
              {...register("website")}
              className="mt-1.5 bg-white border-slate-300 text-slate-900"
            />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="address_line1">Address Line 1</Label>
            <Input
              id="address_line1"
              {...register("address_line1", { required: true })}
              className="mt-1.5 bg-white border-slate-300 text-slate-900"
            />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="address_line2">Address Line 2</Label>
            <Input
              id="address_line2"
              {...register("address_line2")}
              className="mt-1.5 bg-white border-slate-300 text-slate-900"
            />
          </div>

          <div>
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              {...register("city", { required: true })}
              className="mt-1.5 bg-white border-slate-300 text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="state">State</Label>
              <Input
                id="state"
                maxLength={2}
                {...register("state", { required: true })}
                className="mt-1.5 bg-white border-slate-300 text-slate-900 uppercase"
              />
            </div>
            <div>
              <Label htmlFor="zip">ZIP</Label>
              <Input
                id="zip"
                {...register("zip", { required: true })}
                className="mt-1.5 bg-white border-slate-300 text-slate-900"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="additional_info">Additional Info</Label>
            <Textarea
              id="additional_info"
              rows={3}
              placeholder="Any extra info for your AI chatbot or customers…"
              {...register("additional_info")}
              className="mt-1.5 bg-white border-slate-300 text-slate-900"
            />
          </div>
        </div>
      </section>

      {/* ── Site Customization ── */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">Site Customization</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Control how your auto-generated site appears.
          </p>
        </div>
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <Label htmlFor="site_title">Site Title</Label>
            <Input
              id="site_title"
              placeholder={dealer.business_name}
              {...register("site_title")}
              className="mt-1.5 bg-white border-slate-300 text-slate-900"
            />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="site_description">Site Description</Label>
            <Textarea
              id="site_description"
              rows={2}
              placeholder="A short description for SEO and your site header…"
              {...register("site_description")}
              className="mt-1.5 bg-white border-slate-300 text-slate-900"
            />
          </div>

          <div>
            <Label htmlFor="theme_color">Theme Color</Label>
            <div className="flex items-center gap-3 mt-1.5">
              <input
                id="theme_color"
                type="color"
                {...register("theme_color")}
                className="h-9 w-16 rounded border border-slate-300 cursor-pointer bg-white p-0.5"
              />
              <Input
                {...register("theme_color")}
                placeholder="#1e3a5f"
                className="bg-white border-slate-300 text-slate-900 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <Label>Logo</Label>
            <div className="mt-1.5 border border-dashed border-slate-300 rounded-md p-4 text-center">
              <p className="text-xs text-slate-400">
                Logo upload coming soon. Contact support to update your logo.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Hours ── */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">Business Hours</h3>
        </div>
        <div className="p-6 space-y-3">
          {Object.entries(hours).map(([day, val]) => (
            <div key={day} className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="capitalize text-slate-600">{day}</Label>
              <Input
                value={val}
                onChange={(e) =>
                  setHours((prev) => ({ ...prev, [day]: e.target.value }))
                }
                placeholder='e.g. "9:00 AM - 5:00 PM" or "Closed"'
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
          ))}
        </div>
      </section>

      {/* ── Services ── */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">Services Offered</h3>
        </div>
        <div className="p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {services.map((s) => (
              <span
                key={s}
                className="flex items-center gap-1.5 bg-slate-100 text-slate-700 text-sm px-3 py-1 rounded-full border border-slate-200"
              >
                {s}
                <button
                  type="button"
                  onClick={() => setServices((prev) => prev.filter((x) => x !== s))}
                  className="text-slate-400 hover:text-red-500 transition-colors"
                  aria-label={`Remove ${s}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
            {services.length === 0 && (
              <p className="text-sm text-slate-400">No services listed yet.</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Input
              value={newService}
              onChange={(e) => setNewService(e.target.value)}
              placeholder="Add a service…"
              className="bg-white border-slate-300 text-slate-900 max-w-xs"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const trimmed = newService.trim();
                  if (trimmed && !services.includes(trimmed)) {
                    setServices((prev) => [...prev, trimmed]);
                    setNewService("");
                  }
                }
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-slate-300 text-slate-700 hover:bg-slate-100"
              onClick={() => {
                const trimmed = newService.trim();
                if (trimmed && !services.includes(trimmed)) {
                  setServices((prev) => [...prev, trimmed]);
                  setNewService("");
                }
              }}
            >
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">Pricing</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pricing shown to customers and used by the AI chatbot.
          </p>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-2">
            {Object.entries(pricing).map(([key, val]) => (
              <div key={key} className="flex items-center gap-2">
                <Input
                  value={key}
                  readOnly
                  className="bg-slate-50 border-slate-200 text-slate-600 max-w-[200px]"
                />
                <Input
                  value={val}
                  onChange={(e) =>
                    setPricing((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  className="bg-white border-slate-300 text-slate-900 max-w-[200px]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setPricing((prev) => {
                      const next = { ...prev };
                      delete next[key];
                      return next;
                    })
                  }
                  className="text-slate-400 hover:text-red-500 transition-colors p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {Object.keys(pricing).length === 0 && (
              <p className="text-sm text-slate-400">No pricing configured yet.</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Input
              value={pricingKey}
              onChange={(e) => setPricingKey(e.target.value)}
              placeholder="Service name"
              className="bg-white border-slate-300 text-slate-900 max-w-[180px]"
            />
            <Input
              value={pricingVal}
              onChange={(e) => setPricingVal(e.target.value)}
              placeholder="Price (e.g. $35)"
              className="bg-white border-slate-300 text-slate-900 max-w-[160px]"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-slate-300 text-slate-700 hover:bg-slate-100"
              onClick={() => {
                const k = pricingKey.trim();
                const v = pricingVal.trim();
                if (k && v) {
                  setPricing((prev) => ({ ...prev, [k]: v }));
                  setPricingKey("");
                  setPricingVal("");
                }
              }}
            >
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
        </div>
      </section>

      {/* ── Booking Slots ── */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">Booking Availability</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Current availability windows configured for your dealership.
          </p>
        </div>
        <div className="p-6">
          {slots.length === 0 ? (
            <p className="text-sm text-slate-400">
              No booking slots configured yet. Contact support or set them up in
              your onboarding.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    {["Day", "Type", "Start", "End", "Duration", "Max", "Active"].map((h) => (
                      <th
                        key={h}
                        className="text-left px-4 py-2 font-medium text-slate-600 whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {slots.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2 text-slate-700">
                        {DAYS[s.day_of_week]}
                      </td>
                      <td className="px-4 py-2 text-slate-600">
                        {TYPE_LABELS[s.booking_type as BookingType] ?? s.booking_type}
                      </td>
                      <td className="px-4 py-2 text-slate-600">{s.start_time.slice(0, 5)}</td>
                      <td className="px-4 py-2 text-slate-600">{s.end_time.slice(0, 5)}</td>
                      <td className="px-4 py-2 text-slate-600">{s.duration_minutes} min</td>
                      <td className="px-4 py-2 text-slate-600">{s.max_bookings}</td>
                      <td className="px-4 py-2">
                        {s.is_active ? (
                          <span className="text-green-600 text-xs font-medium">Active</span>
                        ) : (
                          <span className="text-slate-400 text-xs">Inactive</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* ── Subscription ── */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">Subscription</h3>
        </div>
        <div className="p-6 flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="text-sm text-slate-600">
              Current Plan:{" "}
              <span className="font-semibold text-slate-800 capitalize">
                {dealer.plan}
              </span>
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Status:{" "}
              <span className="capitalize">{dealer.status}</span>
            </p>
          </div>
          {dealer.stripe_customer_id && (
            <a
              href="https://billing.stripe.com/p/login"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline"
            >
              Manage Billing →
            </a>
          )}
        </div>
      </section>

      {/* ── Save ── */}
      <div className="flex items-center gap-4 pb-6">
        <Button
          type="submit"
          disabled={isPending}
          className="min-w-[140px] bg-blue-600 hover:bg-blue-700 text-white"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : saved ? (
            <>
              <Check className="h-4 w-4" />
              Saved!
            </>
          ) : (
            "Save Changes"
          )}
        </Button>
        {error && (
          <p className="text-sm text-red-500">{error}</p>
        )}
      </div>
    </form>
  );
}
