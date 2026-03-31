import type { Metadata } from "next";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";

export const metadata: Metadata = {
  title: "Get Started | FFL Site",
  description:
    "Sign up and set up your FFL dealer website in minutes. Enter your business info, services, hours, and choose your plan.",
};

export default function OnboardingPage() {
  return (
    <main className="min-h-screen bg-slate-950 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-bold text-white tracking-tight">
            Welcome to FFL Site
          </h1>
          <p className="mt-2 text-slate-400 text-base">
            Let&apos;s get your dealer site up and running. It only takes a few
            minutes.
          </p>
        </div>
        <OnboardingForm />
      </div>
    </main>
  );
}
