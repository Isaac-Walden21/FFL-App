"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { BookingStatus } from "@/types/database";

interface Props {
  bookingId: string;
  currentStatus: BookingStatus;
}

const TRANSITIONS: Record<
  BookingStatus,
  { label: string; next: BookingStatus; variant: "default" | "destructive" | "outline" | "secondary" | "ghost" }[]
> = {
  pending: [
    { label: "Confirm",  next: "confirmed",  variant: "default" },
    { label: "Cancel",   next: "cancelled",  variant: "destructive" },
  ],
  confirmed: [
    { label: "Complete", next: "completed",  variant: "secondary" },
    { label: "Cancel",   next: "cancelled",  variant: "destructive" },
  ],
  completed: [],
  cancelled: [],
  no_show:   [],
};

export function BookingStatusButton({ bookingId, currentStatus }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const actions = TRANSITIONS[currentStatus] ?? [];

  if (actions.length === 0) {
    return <span className="text-xs text-slate-400 italic">—</span>;
  }

  async function handleAction(next: BookingStatus) {
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/bookings/${bookingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: next }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error ?? "Failed to update status");
          return;
        }
        router.refresh();
      } catch {
        setError("Network error. Please try again.");
      }
    });
  }

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {actions.map(({ label, next, variant }) => (
        <Button
          key={next}
          size="sm"
          variant={variant}
          disabled={isPending}
          onClick={() => handleAction(next)}
          className="text-xs h-7 px-2"
        >
          {label}
        </Button>
      ))}
      {error && (
        <span className="text-xs text-red-500 mt-1 w-full">{error}</span>
      )}
    </div>
  );
}
