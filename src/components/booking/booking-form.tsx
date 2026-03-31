"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { BookingType } from "@/types/database";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface BookingFormProps {
  dealerId: string;
  dealerName: string;
  timezone: string;
  services: string[];
}

interface TimeSlot {
  start_time: string;
  end_time: string;
  label: string;
  available: boolean;
}

interface CustomerInfo {
  name: string;
  email: string;
  phone: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SERVICE_TO_BOOKING_TYPE: Record<string, BookingType> = {
  "FFL Transfer": "ffl_transfer",
  "CCW Class": "ccw_class",
  Gunsmithing: "gunsmithing",
  Consignment: "consignment",
  Other: "other",
};

// Reverse map for display
const BOOKING_TYPE_LABEL: Record<BookingType, string> = {
  ffl_transfer: "FFL Transfer",
  ccw_class: "CCW Class",
  gunsmithing: "Gunsmithing",
  consignment: "Consignment",
  other: "Other",
};

const STEPS = [
  "Service",
  "Date",
  "Time",
  "Info",
  "Confirm",
] as const;

// ---------------------------------------------------------------------------
// Helper: format a Date as YYYY-MM-DD in local time (no UTC shift)
// ---------------------------------------------------------------------------
function toLocalDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// ---------------------------------------------------------------------------
// Sub-component: Calendar
// ---------------------------------------------------------------------------

interface CalendarProps {
  selected: string | null;
  onSelect: (dateStr: string) => void;
}

function Calendar({ selected, onSelect }: CalendarProps) {
  const today = new Date();
  const [viewYear, setViewYear] = React.useState(today.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(today.getMonth()); // 0-indexed

  const todayStr = toLocalDateString(today);

  // First day-of-week for the view month
  const firstDay = new Date(viewYear, viewMonth, 1).getDay(); // 0 = Sun
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const monthName = new Date(viewYear, viewMonth, 1).toLocaleString("default", {
    month: "long",
    year: "numeric",
  });

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="select-none">
      {/* Month navigation */}
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={prevMonth}
          className="p-1.5 rounded-md hover:bg-slate-700 text-slate-400 hover:text-slate-100 transition-colors"
          aria-label="Previous month"
        >
          &#8249;
        </button>
        <span className="text-sm font-semibold text-slate-100">{monthName}</span>
        <button
          type="button"
          onClick={nextMonth}
          className="p-1.5 rounded-md hover:bg-slate-700 text-slate-400 hover:text-slate-100 transition-colors"
          aria-label="Next month"
        >
          &#8250;
        </button>
      </div>

      {/* Day-of-week headers */}
      <div className="grid grid-cols-7 mb-1">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <div
            key={d}
            className="text-center text-xs text-slate-500 font-medium py-1"
          >
            {d}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((day, idx) => {
          if (day === null) {
            return <div key={`empty-${idx}`} />;
          }

          const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const isPast = dateStr < todayStr;
          const isSelected = dateStr === selected;
          const isToday = dateStr === todayStr;

          return (
            <button
              key={dateStr}
              type="button"
              disabled={isPast}
              onClick={() => onSelect(dateStr)}
              className={[
                "mx-auto flex h-8 w-8 items-center justify-center rounded-full text-sm transition-colors",
                isPast
                  ? "text-slate-600 cursor-not-allowed"
                  : isSelected
                  ? "bg-blue-600 text-white font-semibold"
                  : isToday
                  ? "border border-blue-500 text-blue-400 hover:bg-slate-700"
                  : "text-slate-200 hover:bg-slate-700",
              ].join(" ")}
              aria-label={dateStr}
              aria-pressed={isSelected}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function BookingForm({
  dealerId,
  dealerName,
  timezone,
  services,
}: BookingFormProps) {
  const [step, setStep] = React.useState(0);

  // Step 1 - service
  const [selectedService, setSelectedService] = React.useState<string | null>(null);
  const bookingType: BookingType | null = selectedService
    ? (SERVICE_TO_BOOKING_TYPE[selectedService] ?? "other")
    : null;

  // Step 2 - date
  const [selectedDate, setSelectedDate] = React.useState<string | null>(null);

  // Step 3 - time slot
  const [slots, setSlots] = React.useState<TimeSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = React.useState(false);
  const [slotsError, setSlotsError] = React.useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = React.useState<TimeSlot | null>(null);

  // Step 4 - customer info
  const [customer, setCustomer] = React.useState<CustomerInfo>({
    name: "",
    email: "",
    phone: "",
  });
  const [formErrors, setFormErrors] = React.useState<Partial<CustomerInfo>>({});

  // Step 5 - submission
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [confirmation, setConfirmation] = React.useState<{
    id: string;
    title: string;
  } | null>(null);

  // Derive available services from props.services, mapping to known types
  const availableServices = React.useMemo(() => {
    return services.flatMap((s) => {
      const knownKey = Object.keys(SERVICE_TO_BOOKING_TYPE).find(
        (k) => k.toLowerCase() === s.toLowerCase()
      );
      if (knownKey) return [knownKey];
      // If the service string itself is a BookingType value, derive a label
      const asLabel = BOOKING_TYPE_LABEL[s as BookingType];
      if (asLabel) return [asLabel];
      // Unknown service — show it as-is, map to "other"
      return [s];
    });
  }, [services]);

  // -------------------------------------------------------------------------
  // Fetch slots when step advances to step 2 (time selection)
  // -------------------------------------------------------------------------
  React.useEffect(() => {
    if (step !== 2 || !selectedDate || !bookingType) return;

    setSlotsLoading(true);
    setSlotsError(null);
    setSlots([]);

    const params = new URLSearchParams({
      dealerId,
      date: selectedDate,
      type: bookingType,
    });

    fetch(`/api/bookings/slots?${params.toString()}`)
      .then((r) => r.json())
      .then((data: { slots?: TimeSlot[]; error?: string }) => {
        if (data.error) {
          setSlotsError(data.error);
        } else {
          setSlots(data.slots ?? []);
        }
      })
      .catch(() => setSlotsError("Failed to load time slots. Please try again."))
      .finally(() => setSlotsLoading(false));
  }, [step, selectedDate, bookingType, dealerId]);

  // -------------------------------------------------------------------------
  // Navigation
  // -------------------------------------------------------------------------
  function goNext() {
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function goBack() {
    setStep((s) => Math.max(s - 1, 0));
  }

  // -------------------------------------------------------------------------
  // Validation for step 3 (customer info)
  // -------------------------------------------------------------------------
  function validateCustomer(): boolean {
    const errors: Partial<CustomerInfo> = {};
    if (!customer.name.trim()) errors.name = "Name is required";
    if (!customer.email.trim()) {
      errors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
      errors.email = "Enter a valid email";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  // -------------------------------------------------------------------------
  // Submit
  // -------------------------------------------------------------------------
  async function handleSubmit() {
    if (!selectedSlot || !selectedDate || !bookingType) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dealerId,
          bookingType,
          date: selectedDate,
          startTime: selectedSlot.start_time,
          endTime: selectedSlot.end_time,
          timezone,
          customerName: customer.name.trim(),
          customerEmail: customer.email.trim(),
          customerPhone: customer.phone.trim() || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setSubmitError(data.error ?? "Booking failed. Please try again.");
        return;
      }

      setConfirmation({ id: data.booking.id, title: data.booking.title });
      goNext();
    } catch {
      setSubmitError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  // -------------------------------------------------------------------------
  // Render helpers
  // -------------------------------------------------------------------------

  function formatTime(timeStr: string): string {
    // timeStr is "HH:MM:SS" or "HH:MM"
    const [hStr, mStr] = timeStr.split(":");
    const h = parseInt(hStr, 10);
    const suffix = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${mStr} ${suffix}`;
  }

  function formatDate(dateStr: string): string {
    // dateStr is "YYYY-MM-DD" — parse as local date to avoid UTC off-by-one
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  // --- Progress bar ---
  const progressBar = (
    <div className="flex items-center justify-between mb-8">
      {STEPS.map((label, idx) => {
        const isCompleted = idx < step;
        const isCurrent = idx === step;
        return (
          <React.Fragment key={label}>
            <div className="flex flex-col items-center gap-1">
              <div
                className={[
                  "flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                  isCompleted
                    ? "bg-blue-600 text-white"
                    : isCurrent
                    ? "border-2 border-blue-500 text-blue-400"
                    : "border border-slate-600 text-slate-500",
                ].join(" ")}
              >
                {isCompleted ? (
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                ) : (
                  idx + 1
                )}
              </div>
              <span
                className={[
                  "text-xs",
                  isCurrent ? "text-blue-400 font-medium" : "text-slate-500",
                ].join(" ")}
              >
                {label}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={[
                  "flex-1 h-px mx-2 mt-[-10px]",
                  isCompleted ? "bg-blue-600" : "bg-slate-700",
                ].join(" ")}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );

  // --- Step 0: Select service ---
  const stepService = (
    <div>
      <h2 className="text-lg font-semibold text-slate-100 mb-1">
        Select a Service
      </h2>
      <p className="text-sm text-slate-400 mb-5">
        Choose the type of appointment you need.
      </p>
      <div className="grid gap-3">
        {availableServices.map((svc) => {
          const isActive = selectedService === svc;
          return (
            <button
              key={svc}
              type="button"
              onClick={() => setSelectedService(svc)}
              className={[
                "flex items-center justify-between rounded-lg border px-4 py-3 text-sm font-medium transition-colors text-left",
                isActive
                  ? "border-blue-500 bg-blue-600/10 text-blue-300"
                  : "border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-500 hover:bg-slate-700",
              ].join(" ")}
            >
              <span>{svc}</span>
              {isActive && (
                <svg
                  className="h-4 w-4 text-blue-400 shrink-0"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-6 flex justify-end">
        <Button onClick={goNext} disabled={!selectedService}>
          Continue
        </Button>
      </div>
    </div>
  );

  // --- Step 1: Select date ---
  const stepDate = (
    <div>
      <h2 className="text-lg font-semibold text-slate-100 mb-1">
        Select a Date
      </h2>
      <p className="text-sm text-slate-400 mb-5">
        Pick an available date for your appointment.
      </p>
      <div className="rounded-lg border border-slate-700 bg-slate-800 p-4">
        <Calendar selected={selectedDate} onSelect={setSelectedDate} />
      </div>
      {selectedDate && (
        <p className="mt-3 text-sm text-blue-400">
          Selected: {formatDate(selectedDate)}
        </p>
      )}
      <div className="mt-6 flex justify-between">
        <Button variant="outline" onClick={goBack}>
          Back
        </Button>
        <Button onClick={goNext} disabled={!selectedDate}>
          Continue
        </Button>
      </div>
    </div>
  );

  // --- Step 2: Select time slot ---
  const stepTime = (
    <div>
      <h2 className="text-lg font-semibold text-slate-100 mb-1">
        Select a Time
      </h2>
      <p className="text-sm text-slate-400 mb-5">
        {selectedDate ? formatDate(selectedDate) : ""}
        {timezone ? (
          <span className="ml-1 text-slate-500">({timezone})</span>
        ) : null}
      </p>

      {slotsLoading && (
        <div className="flex items-center justify-center py-12 text-slate-400 text-sm">
          <svg
            className="animate-spin mr-2 h-4 w-4"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v8H4z"
            />
          </svg>
          Loading available times…
        </div>
      )}

      {!slotsLoading && slotsError && (
        <div className="rounded-lg border border-red-800 bg-red-900/20 px-4 py-3 text-sm text-red-400">
          {slotsError}
        </div>
      )}

      {!slotsLoading && !slotsError && slots.length === 0 && (
        <div className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-8 text-center text-sm text-slate-400">
          No available time slots for this date. Please select another day.
        </div>
      )}

      {!slotsLoading && !slotsError && slots.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {slots.map((slot) => {
            const isActive =
              selectedSlot?.start_time === slot.start_time &&
              selectedSlot?.end_time === slot.end_time;

            return (
              <button
                key={`${slot.start_time}-${slot.end_time}`}
                type="button"
                disabled={!slot.available}
                onClick={() => setSelectedSlot(slot)}
                className={[
                  "rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors",
                  !slot.available
                    ? "border-slate-800 bg-slate-800/40 text-slate-600 cursor-not-allowed line-through"
                    : isActive
                    ? "border-blue-500 bg-blue-600/10 text-blue-300"
                    : "border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-500 hover:bg-slate-700",
                ].join(" ")}
              >
                {slot.label ?? `${formatTime(slot.start_time)} – ${formatTime(slot.end_time)}`}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-6 flex justify-between">
        <Button variant="outline" onClick={goBack}>
          Back
        </Button>
        <Button onClick={goNext} disabled={!selectedSlot}>
          Continue
        </Button>
      </div>
    </div>
  );

  // --- Step 3: Customer info ---
  const stepInfo = (
    <div>
      <h2 className="text-lg font-semibold text-slate-100 mb-1">
        Your Information
      </h2>
      <p className="text-sm text-slate-400 mb-5">
        We&apos;ll send your confirmation to the email below.
      </p>
      <div className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="booking-name">Full Name *</Label>
          <Input
            id="booking-name"
            placeholder="Jane Smith"
            value={customer.name}
            onChange={(e) => {
              setCustomer((c) => ({ ...c, name: e.target.value }));
              setFormErrors((err) => ({ ...err, name: undefined }));
            }}
          />
          {formErrors.name && (
            <p className="text-xs text-red-400">{formErrors.name}</p>
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="booking-email">Email Address *</Label>
          <Input
            id="booking-email"
            type="email"
            placeholder="jane@example.com"
            value={customer.email}
            onChange={(e) => {
              setCustomer((c) => ({ ...c, email: e.target.value }));
              setFormErrors((err) => ({ ...err, email: undefined }));
            }}
          />
          {formErrors.email && (
            <p className="text-xs text-red-400">{formErrors.email}</p>
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="booking-phone">Phone Number</Label>
          <Input
            id="booking-phone"
            type="tel"
            placeholder="(555) 555-5555"
            value={customer.phone}
            onChange={(e) =>
              setCustomer((c) => ({ ...c, phone: e.target.value }))
            }
          />
        </div>
      </div>
      <div className="mt-6 flex justify-between">
        <Button variant="outline" onClick={goBack}>
          Back
        </Button>
        <Button
          onClick={() => {
            if (validateCustomer()) goNext();
          }}
        >
          Review Booking
        </Button>
      </div>
    </div>
  );

  // --- Step 4: Confirmation summary ---
  const isConfirmed = !!confirmation;

  const stepConfirm = (
    <div>
      {isConfirmed ? (
        // Success state
        <div className="text-center py-4">
          <div className="flex justify-center mb-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-600/20 border border-green-600">
              <svg
                className="h-8 w-8 text-green-400"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          </div>
          <h2 className="text-xl font-bold text-slate-100 mb-2">
            Booking Confirmed!
          </h2>
          <p className="text-slate-400 text-sm mb-4">
            Your appointment has been booked at {dealerName}.
          </p>
          {confirmation && (
            <p className="text-xs text-slate-500">
              Confirmation #{confirmation.id.slice(0, 8).toUpperCase()}
            </p>
          )}
          <p className="text-sm text-slate-400 mt-4">
            A confirmation will be sent to{" "}
            <span className="text-slate-200">{customer.email}</span>.
          </p>
        </div>
      ) : (
        // Review state
        <div>
          <h2 className="text-lg font-semibold text-slate-100 mb-1">
            Review &amp; Confirm
          </h2>
          <p className="text-sm text-slate-400 mb-5">
            Please review your booking details before confirming.
          </p>

          <div className="rounded-lg border border-slate-700 bg-slate-800 divide-y divide-slate-700 mb-6">
            <SummaryRow label="Service" value={selectedService ?? ""} />
            <SummaryRow
              label="Date"
              value={selectedDate ? formatDate(selectedDate) : ""}
            />
            <SummaryRow
              label="Time"
              value={
                selectedSlot
                  ? `${formatTime(selectedSlot.start_time)} – ${formatTime(selectedSlot.end_time)}`
                  : ""
              }
            />
            <SummaryRow label="Timezone" value={timezone} />
            <SummaryRow label="Name" value={customer.name} />
            <SummaryRow label="Email" value={customer.email} />
            {customer.phone && (
              <SummaryRow label="Phone" value={customer.phone} />
            )}
          </div>

          {submitError && (
            <div className="mb-4 rounded-lg border border-red-800 bg-red-900/20 px-4 py-3 text-sm text-red-400">
              {submitError}
            </div>
          )}

          <div className="flex justify-between">
            <Button variant="outline" onClick={goBack} disabled={submitting}>
              Back
            </Button>
            <Button onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Booking…" : "Confirm Booking"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );

  const stepContent = [
    stepService,
    stepDate,
    stepTime,
    stepInfo,
    stepConfirm,
  ][step];

  return (
    <Card className="w-full max-w-lg mx-auto">
      <CardHeader>
        <CardTitle>Book an Appointment</CardTitle>
        <CardDescription>{dealerName}</CardDescription>
      </CardHeader>
      <CardContent>
        {progressBar}
        {stepContent}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Helper sub-component
// ---------------------------------------------------------------------------

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between px-4 py-3">
      <span className="text-sm text-slate-400">{label}</span>
      <span className="text-sm text-slate-100 font-medium text-right max-w-[55%] truncate">
        {value}
      </span>
    </div>
  );
}
