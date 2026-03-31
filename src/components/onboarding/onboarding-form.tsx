"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, ChevronRight, ChevronLeft, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PLANS } from "@/lib/stripe";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
  "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
  "VA","WA","WV","WI","WY","DC",
] as const;

const TIMEZONES = [
  { value: "America/New_York",    label: "Eastern (ET)" },
  { value: "America/Chicago",     label: "Central (CT)" },
  { value: "America/Denver",      label: "Mountain (MT)" },
  { value: "America/Los_Angeles", label: "Pacific (PT)" },
  { value: "America/Anchorage",   label: "Alaska (AKT)" },
  { value: "Pacific/Honolulu",    label: "Hawaii (HT)" },
] as const;

const SERVICE_OPTIONS = [
  "FFL Transfers",
  "CCW Classes",
  "Gunsmithing",
  "Consignment Sales",
  "NFA/Class 3",
  "Cerakoting",
  "Custom Builds",
  "Range Access",
] as const;

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const TIME_OPTIONS = [
  { value: "closed", label: "Closed" },
  { value: "06:00", label: "6:00 AM" },
  { value: "07:00", label: "7:00 AM" },
  { value: "08:00", label: "8:00 AM" },
  { value: "09:00", label: "9:00 AM" },
  { value: "10:00", label: "10:00 AM" },
  { value: "11:00", label: "11:00 AM" },
  { value: "12:00", label: "12:00 PM" },
  { value: "13:00", label: "1:00 PM" },
  { value: "14:00", label: "2:00 PM" },
  { value: "15:00", label: "3:00 PM" },
  { value: "16:00", label: "4:00 PM" },
  { value: "17:00", label: "5:00 PM" },
  { value: "18:00", label: "6:00 PM" },
  { value: "19:00", label: "7:00 PM" },
  { value: "20:00", label: "8:00 PM" },
  { value: "21:00", label: "9:00 PM" },
  { value: "22:00", label: "10:00 PM" },
];

// ---------------------------------------------------------------------------
// Zod schema
// ---------------------------------------------------------------------------

const hoursShape = Object.fromEntries(
  DAYS_OF_WEEK.map((day) => [
    day,
    z.object({
      open:  z.string().min(1, "Required"),
      close: z.string().min(1, "Required"),
    }),
  ])
) as Record<
  (typeof DAYS_OF_WEEK)[number],
  z.ZodObject<{ open: z.ZodString; close: z.ZodString }>
>;

const schema = z.object({
  // Step 1 — Business Info
  business_name: z.string().min(2, "Business name is required"),
  ffl_number:    z.string().min(3, "FFL number is required"),
  phone:         z.string().min(10, "Valid phone number required"),
  email:         z.string().email("Valid email required"),
  website:       z.string().url("Must be a valid URL (include https://)").or(z.literal("")).optional(),

  // Step 2 — Location
  address_line1: z.string().min(3, "Address is required"),
  address_line2: z.string().optional(),
  city:          z.string().min(2, "City is required"),
  state:         z.string().min(2, "State is required"),
  zip:           z.string().regex(/^\d{5}(-\d{4})?$/, "Valid ZIP code required"),
  timezone:      z.string().min(1, "Timezone is required"),

  // Step 3 — Services
  services:      z.array(z.string()).min(1, "Select at least one service"),
  other_service: z.string().optional(),

  // Step 4 — Hours & Pricing
  hours:   z.object(hoursShape),
  pricing: z.record(z.string(), z.string()),

  // Step 5 — Plan
  plan: z.enum(["base", "pro"]),
});

type FormData = z.infer<typeof schema>;

// ---------------------------------------------------------------------------
// Step definitions
// ---------------------------------------------------------------------------

const STEPS = [
  { id: 1, label: "Business Info" },
  { id: 2, label: "Location" },
  { id: 3, label: "Services" },
  { id: 4, label: "Hours & Pricing" },
  { id: 5, label: "Select Plan" },
  { id: 6, label: "Review & Submit" },
] as const;

// ---------------------------------------------------------------------------
// Progress indicator
// ---------------------------------------------------------------------------

function ProgressIndicator({ currentStep }: { currentStep: number }) {
  return (
    <nav aria-label="Form steps" className="mb-8">
      <ol className="flex items-center justify-between">
        {STEPS.map((step, idx) => {
          const isComplete = currentStep > step.id;
          const isCurrent  = currentStep === step.id;
          return (
            <li key={step.id} className="flex-1 flex flex-col items-center gap-1">
              {/* connector line (not for first item) */}
              <div className="flex items-center w-full">
                <div
                  className={cn(
                    "h-0.5 flex-1",
                    idx === 0 ? "invisible" : isComplete ? "bg-blue-500" : "bg-slate-700"
                  )}
                />
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors",
                    isComplete
                      ? "border-blue-500 bg-blue-500 text-white"
                      : isCurrent
                      ? "border-blue-400 bg-slate-800 text-blue-400"
                      : "border-slate-600 bg-slate-800 text-slate-500"
                  )}
                >
                  {isComplete ? <Check className="h-4 w-4" /> : step.id}
                </div>
                <div
                  className={cn(
                    "h-0.5 flex-1",
                    idx === STEPS.length - 1
                      ? "invisible"
                      : isComplete
                      ? "bg-blue-500"
                      : "bg-slate-700"
                  )}
                />
              </div>
              <span
                className={cn(
                  "hidden sm:block text-xs text-center",
                  isCurrent ? "text-blue-400 font-medium" : isComplete ? "text-slate-300" : "text-slate-500"
                )}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Field helpers
// ---------------------------------------------------------------------------

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-red-400">{message}</p>;
}

function Label({
  htmlFor,
  children,
  required,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-sm font-medium text-slate-200 mb-1"
    >
      {children}
      {required && <span className="ml-1 text-red-400">*</span>}
    </label>
  );
}

// ---------------------------------------------------------------------------
// Step 1 — Business Info
// ---------------------------------------------------------------------------

function StepBusinessInfo({ form }: { form: ReturnType<typeof useForm<FormData>> }) {
  const { register, formState: { errors } } = form;
  return (
    <div className="space-y-5">
      <div>
        <Label htmlFor="business_name" required>Business Name</Label>
        <Input id="business_name" placeholder="Smith's Gun Shop" {...register("business_name")} />
        <FieldError message={errors.business_name?.message} />
      </div>
      <div>
        <Label htmlFor="ffl_number" required>FFL License Number</Label>
        <Input id="ffl_number" placeholder="1-23-456-78-9A-12345" {...register("ffl_number")} />
        <FieldError message={errors.ffl_number?.message} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="phone" required>Phone</Label>
          <Input id="phone" type="tel" placeholder="(555) 123-4567" {...register("phone")} />
          <FieldError message={errors.phone?.message} />
        </div>
        <div>
          <Label htmlFor="email" required>Email</Label>
          <Input id="email" type="email" placeholder="contact@yourshop.com" {...register("email")} />
          <FieldError message={errors.email?.message} />
        </div>
      </div>
      <div>
        <Label htmlFor="website">Website (optional)</Label>
        <Input id="website" type="url" placeholder="https://yourshop.com" {...register("website")} />
        <FieldError message={errors.website?.message} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 2 — Location
// ---------------------------------------------------------------------------

function StepLocation({ form }: { form: ReturnType<typeof useForm<FormData>> }) {
  const { register, control, formState: { errors } } = form;
  return (
    <div className="space-y-5">
      <div>
        <Label htmlFor="address_line1" required>Address</Label>
        <Input id="address_line1" placeholder="123 Main St" {...register("address_line1")} />
        <FieldError message={errors.address_line1?.message} />
      </div>
      <div>
        <Label htmlFor="address_line2">Address Line 2</Label>
        <Input id="address_line2" placeholder="Suite 100 (optional)" {...register("address_line2")} />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="col-span-2 sm:col-span-1">
          <Label htmlFor="city" required>City</Label>
          <Input id="city" placeholder="Springfield" {...register("city")} />
          <FieldError message={errors.city?.message} />
        </div>
        <div>
          <Label htmlFor="state" required>State</Label>
          <Controller
            name="state"
            control={control}
            render={({ field }) => (
              <Select onValueChange={field.onChange} value={field.value}>
                <SelectTrigger id="state">
                  <SelectValue placeholder="State" />
                </SelectTrigger>
                <SelectContent>
                  {US_STATES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldError message={errors.state?.message} />
        </div>
        <div>
          <Label htmlFor="zip" required>ZIP</Label>
          <Input id="zip" placeholder="12345" {...register("zip")} />
          <FieldError message={errors.zip?.message} />
        </div>
      </div>
      <div>
        <Label htmlFor="timezone" required>Timezone</Label>
        <Controller
          name="timezone"
          control={control}
          render={({ field }) => (
            <Select onValueChange={field.onChange} value={field.value}>
              <SelectTrigger id="timezone">
                <SelectValue placeholder="Select timezone" />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FieldError message={errors.timezone?.message} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 3 — Services
// ---------------------------------------------------------------------------

function StepServices({ form }: { form: ReturnType<typeof useForm<FormData>> }) {
  const { register, watch, setValue, formState: { errors } } = form;
  const selectedServices = watch("services") ?? [];

  function toggleService(service: string) {
    const next = selectedServices.includes(service)
      ? selectedServices.filter((s) => s !== service)
      : [...selectedServices, service];
    setValue("services", next, { shouldValidate: true });
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-400">
        Select all services your shop offers. These will appear on your dealer
        site and be available for online booking.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SERVICE_OPTIONS.map((service) => {
          const checked = selectedServices.includes(service);
          return (
            <button
              key={service}
              type="button"
              onClick={() => toggleService(service)}
              className={cn(
                "flex items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium text-left transition-colors",
                checked
                  ? "border-blue-500 bg-blue-500/10 text-blue-300"
                  : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500 hover:text-white"
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                  checked ? "border-blue-500 bg-blue-500" : "border-slate-600 bg-transparent"
                )}
              >
                {checked && <Check className="h-3 w-3 text-white" />}
              </span>
              {service}
            </button>
          );
        })}
      </div>
      {errors.services && (
        <FieldError message={errors.services.message as string} />
      )}
      <div>
        <Label htmlFor="other_service">Other Services</Label>
        <Input
          id="other_service"
          placeholder="e.g., Engraving, Silencer Cleaning"
          {...register("other_service")}
        />
        <p className="mt-1 text-xs text-slate-500">
          List additional services separated by commas.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 4 — Hours & Pricing
// ---------------------------------------------------------------------------

function StepHoursPricing({ form }: { form: ReturnType<typeof useForm<FormData>> }) {
  const { control, watch, register, formState: { errors } } = form;
  const selectedServices = watch("services") ?? [];
  const hours = watch("hours");

  return (
    <div className="space-y-8">
      {/* Business Hours */}
      <div>
        <h3 className="text-base font-semibold text-slate-100 mb-4">
          Business Hours
        </h3>
        <div className="space-y-3">
          {DAYS_OF_WEEK.map((day) => {
            const openVal = hours?.[day]?.open ?? "closed";
            const isClosed = openVal === "closed";
            return (
              <div
                key={day}
                className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
              >
                <span className="w-28 text-sm font-medium text-slate-300 shrink-0">
                  {day}
                </span>
                <div className="flex items-center gap-2 flex-1">
                  <div className="flex-1">
                    <Controller
                      name={`hours.${day}.open`}
                      control={control}
                      render={({ field }) => (
                        <Select onValueChange={field.onChange} value={field.value}>
                          <SelectTrigger>
                            <SelectValue placeholder="Opens at" />
                          </SelectTrigger>
                          <SelectContent>
                            {TIME_OPTIONS.map((t) => (
                              <SelectItem key={t.value} value={t.value}>
                                {t.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                  {!isClosed && (
                    <>
                      <span className="text-slate-500 text-sm shrink-0">to</span>
                      <div className="flex-1">
                        <Controller
                          name={`hours.${day}.close`}
                          control={control}
                          render={({ field }) => (
                            <Select onValueChange={field.onChange} value={field.value}>
                              <SelectTrigger>
                                <SelectValue placeholder="Closes at" />
                              </SelectTrigger>
                              <SelectContent>
                                {TIME_OPTIONS.filter((t) => t.value !== "closed").map(
                                  (t) => (
                                    <SelectItem key={t.value} value={t.value}>
                                      {t.label}
                                    </SelectItem>
                                  )
                                )}
                              </SelectContent>
                            </Select>
                          )}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {errors.hours && (
          <p className="mt-2 text-xs text-red-400">
            Please fill in all business hours.
          </p>
        )}
      </div>

      {/* Service Pricing */}
      {selectedServices.length > 0 && (
        <div>
          <h3 className="text-base font-semibold text-slate-100 mb-1">
            Service Pricing
          </h3>
          <p className="text-sm text-slate-400 mb-4">
            Enter the price for each service (optional — leave blank to show
            &ldquo;Call for pricing&rdquo;).
          </p>
          <div className="space-y-3">
            {selectedServices.map((service) => (
              <div key={service} className="flex items-center gap-3">
                <span className="w-44 shrink-0 text-sm text-slate-300">
                  {service}
                </span>
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                    $
                  </span>
                  <Input
                    className="pl-6"
                    placeholder="35.00"
                    {...register(`pricing.${service}`)}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 5 — Plan Selection
// ---------------------------------------------------------------------------

function StepPlanSelection({ form }: { form: ReturnType<typeof useForm<FormData>> }) {
  const { watch, setValue } = form;
  const selectedPlan = watch("plan");

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-400">
        Choose the plan that best fits your business. You can upgrade at any
        time from your dashboard.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(["base", "pro"] as const).map((planKey) => {
          const plan = PLANS[planKey];
          const isSelected = selectedPlan === planKey;
          return (
            <button
              key={planKey}
              type="button"
              onClick={() => setValue("plan", planKey, { shouldValidate: true })}
              className={cn(
                "rounded-xl border p-5 text-left transition-all",
                isSelected
                  ? "border-blue-500 bg-blue-500/10 ring-1 ring-blue-500"
                  : "border-slate-700 bg-slate-800 hover:border-slate-500"
              )}
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
                    {plan.name}
                  </p>
                  <p className="text-2xl font-bold text-white mt-0.5">
                    ${plan.price / 100}
                    <span className="text-sm font-normal text-slate-400">/mo</span>
                  </p>
                </div>
                <div
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors",
                    isSelected
                      ? "border-blue-500 bg-blue-500"
                      : "border-slate-600 bg-transparent"
                  )}
                >
                  {isSelected && <div className="h-2 w-2 rounded-full bg-white" />}
                </div>
              </div>
              <ul className="space-y-1.5">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-center gap-2 text-sm text-slate-300"
                  >
                    <Check className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                    {feature}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 6 — Review & Submit
// ---------------------------------------------------------------------------

function ReviewRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between py-2 border-b border-slate-800 last:border-0">
      <span className="text-sm text-slate-400">{label}</span>
      <span className="text-sm text-slate-100 text-right max-w-[60%]">
        {value || <span className="text-slate-600 italic">—</span>}
      </span>
    </div>
  );
}

function StepReview({ form }: { form: ReturnType<typeof useForm<FormData>> }) {
  const data = form.watch();
  const openDays = DAYS_OF_WEEK.filter(
    (d) => data.hours?.[d]?.open && data.hours[d].open !== "closed"
  );

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-400">
        Review your information below before submitting. You can go back to edit
        any section.
      </p>

      {/* Business Info */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-blue-400 mb-2">
          Business Info
        </h3>
        <div className="rounded-lg bg-slate-800/50 px-4">
          <ReviewRow label="Business Name" value={data.business_name} />
          <ReviewRow label="FFL Number"    value={data.ffl_number} />
          <ReviewRow label="Phone"         value={data.phone} />
          <ReviewRow label="Email"         value={data.email} />
          <ReviewRow label="Website"       value={data.website} />
        </div>
      </section>

      {/* Location */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-blue-400 mb-2">
          Location
        </h3>
        <div className="rounded-lg bg-slate-800/50 px-4">
          <ReviewRow
            label="Address"
            value={[data.address_line1, data.address_line2].filter(Boolean).join(", ")}
          />
          <ReviewRow
            label="City / State / ZIP"
            value={`${data.city}, ${data.state} ${data.zip}`}
          />
          <ReviewRow
            label="Timezone"
            value={TIMEZONES.find((tz) => tz.value === data.timezone)?.label ?? data.timezone}
          />
        </div>
      </section>

      {/* Services */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-blue-400 mb-2">
          Services
        </h3>
        <div className="rounded-lg bg-slate-800/50 px-4">
          <ReviewRow
            label="Selected Services"
            value={[...data.services, data.other_service].filter(Boolean).join(", ")}
          />
        </div>
      </section>

      {/* Hours */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-blue-400 mb-2">
          Hours
        </h3>
        <div className="rounded-lg bg-slate-800/50 px-4">
          {openDays.length === 0 ? (
            <p className="py-3 text-sm text-slate-500 italic">No hours set.</p>
          ) : (
            openDays.map((day) => {
              const open  = TIME_OPTIONS.find((t) => t.value === data.hours[day].open)?.label ?? data.hours[day].open;
              const close = TIME_OPTIONS.find((t) => t.value === data.hours[day].close)?.label ?? data.hours[day].close;
              return (
                <ReviewRow key={day} label={day} value={`${open} – ${close}`} />
              );
            })
          )}
        </div>
      </section>

      {/* Plan */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-blue-400 mb-2">
          Plan
        </h3>
        <div className="rounded-lg bg-slate-800/50 px-4">
          <ReviewRow
            label="Selected Plan"
            value={`${PLANS[data.plan]?.name} — $${PLANS[data.plan]?.price / 100}/mo`}
          />
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main form component
// ---------------------------------------------------------------------------

export function OnboardingForm() {
  const [currentStep, setCurrentStep] = React.useState(1);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      business_name: "",
      ffl_number:    "",
      phone:         "",
      email:         "",
      website:       "",
      address_line1: "",
      address_line2: "",
      city:          "",
      state:         "",
      zip:           "",
      timezone:      "",
      services:      [],
      other_service: "",
      hours: Object.fromEntries(
        DAYS_OF_WEEK.map((day) => [day, { open: "closed", close: "17:00" }])
      ) as FormData["hours"],
      pricing: {},
      plan: "base",
    },
    mode: "onTouched",
  });

  // Fields to validate per step before advancing
  const stepFields: Record<number, (keyof FormData)[]> = {
    1: ["business_name", "ffl_number", "phone", "email"],
    2: ["address_line1", "city", "state", "zip", "timezone"],
    3: ["services"],
    4: ["hours"],
    5: ["plan"],
    6: [],
  };

  async function handleNext() {
    const fields = stepFields[currentStep] as (keyof FormData)[];
    const valid = await form.trigger(fields);
    if (valid) setCurrentStep((s) => Math.min(s + 1, STEPS.length));
  }

  function handleBack() {
    setCurrentStep((s) => Math.max(s - 1, 1));
  }

  async function onSubmit(data: FormData) {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      // Merge other_service into services array
      const services = data.other_service
        ? [...data.services, ...data.other_service.split(",").map((s) => s.trim()).filter(Boolean)]
        : data.services;

      // Build hours record: only store open days as "HH:MM-HH:MM"
      const hours: Record<string, string> = {};
      for (const day of DAYS_OF_WEEK) {
        const { open, close } = data.hours[day];
        if (open && open !== "closed") {
          hours[day] = `${open}-${close}`;
        }
      }

      const body = {
        business_name: data.business_name,
        ffl_number:    data.ffl_number,
        phone:         data.phone,
        email:         data.email,
        website:       data.website || null,
        address_line1: data.address_line1,
        address_line2: data.address_line2 || null,
        city:          data.city,
        state:         data.state,
        zip:           data.zip,
        timezone:      data.timezone,
        services,
        hours,
        pricing:       data.pricing,
        plan:          data.plan,
      };

      const res = await fetch("/api/onboarding", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Submission failed" }));
        throw new Error(err.error ?? "Submission failed. Please try again.");
      }

      const { url } = await res.json();
      if (url) {
        window.location.href = url;
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const stepTitles: Record<number, { title: string; description: string }> = {
    1: { title: "Business Information", description: "Tell us about your FFL dealership." },
    2: { title: "Location",             description: "Where is your business located?" },
    3: { title: "Services Offered",     description: "What services does your shop provide?" },
    4: { title: "Hours & Pricing",      description: "Set your business hours and service pricing." },
    5: { title: "Choose Your Plan",     description: "Select the subscription that fits your needs." },
    6: { title: "Review & Submit",      description: "Everything look good? Let's launch your site." },
  };

  const { title, description } = stepTitles[currentStep];
  const isLastStep = currentStep === STEPS.length;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <ProgressIndicator currentStep={currentStep} />

      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          {currentStep === 1 && <StepBusinessInfo form={form} />}
          {currentStep === 2 && <StepLocation     form={form} />}
          {currentStep === 3 && <StepServices     form={form} />}
          {currentStep === 4 && <StepHoursPricing form={form} />}
          {currentStep === 5 && <StepPlanSelection form={form} />}
          {currentStep === 6 && <StepReview       form={form} />}

          {submitError && (
            <div className="mt-5 rounded-lg border border-red-700 bg-red-900/20 px-4 py-3 text-sm text-red-300">
              {submitError}
            </div>
          )}

          <div className="mt-8 flex justify-between items-center">
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              disabled={currentStep === 1}
              className={cn(currentStep === 1 && "invisible")}
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              Back
            </Button>

            {isLastStep ? (
              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                className="bg-blue-600 hover:bg-blue-500 text-white px-8"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing…
                  </>
                ) : (
                  "Submit & Go to Checkout"
                )}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleNext}
                className="bg-blue-600 hover:bg-blue-500 text-white"
              >
                Continue
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
