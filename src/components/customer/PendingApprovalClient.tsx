"use client";
import { useProgressRouter } from "@/lib/progress";

import React, { useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Profile } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RefreshCw } from "lucide-react";
import { signOutUser } from "@/actions/auth";
import { COMPANY_CONTACT } from "@/lib/company";

interface PendingApprovalClientProps {
  user: { id: string; email: string };
  profile: Profile | null;
  /** Just arrived from the email-verification link. */
  verified?: boolean;
}

const STEPS: { title: string; state: "done" | "active" | "next" }[] = [
  { title: "Registration received", state: "done" },
  { title: "Company and GSTIN verification", state: "active" },
  { title: "Portal access: pricing, ordering, tracking", state: "next" },
];
const STATE_LABEL = { done: "Complete", active: "In progress", next: "Pending" };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-sm text-slate-900 sm:col-span-2 break-words">{children || "—"}</dd>
    </div>
  );
}

export function PendingApprovalClient({ user, profile, verified }: PendingApprovalClientProps) {
  const router = useProgressRouter();
  const [checking, startCheck] = useTransition();
  // The server page sends an approved account to its dashboard, so a refresh is the whole check.
  const checkStatus = () => startCheck(() => router.refresh());

  const name = profile ? [profile.title, profile.first_name, profile.last_name].filter(Boolean).join(" ") : "";
  const role = profile ? [profile.designation, profile.department].filter(Boolean).join(", ") : "";
  const address = profile
    ? [profile.company_address, profile.additional_address, [profile.city, profile.state].filter(Boolean).join(", "), profile.pincode]
        .filter(Boolean)
        .join(", ")
    : "";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="h-16 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-full max-w-2xl items-center justify-between px-4">
          <Link href="/" title="Sojar Solutions Home">
            <Image src="/assets/sojar-logo.svg" alt="Sojar Solutions" width={160} height={44} className="h-8 w-auto" priority />
          </Link>
          <form action={signOutUser}>
            <button type="submit" className="text-sm text-slate-500 hover:text-slate-900">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-10 sm:py-14">
        {verified && (
          <p className="mb-6 border-l-2 border-emerald-500 bg-white px-4 py-3 text-sm text-slate-700">
            Email verified. Your application is now with our team.
          </p>
        )}

        <div className="rounded-xl border border-slate-200 bg-white">
          <section className="p-6 sm:p-8">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Application status</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Your account is under review</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Thank you{name ? `, ${name}` : ""}. We are verifying{" "}
              <span className="font-medium text-slate-900">{profile?.company_name || "your company"}</span> and usually
              respond within one working day. We will email <span className="font-medium text-slate-900">{user.email}</span>{" "}
              once your account is approved.
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Button onClick={checkStatus} disabled={checking} variant="primary" className="h-10 gap-2 px-5 text-sm">
                <RefreshCw className={cn("h-3.5 w-3.5", checking && "animate-spin")} />
                {checking ? "Checking…" : "Check status"}
              </Button>
              <Button asChild variant="outline" className="h-10 px-5 text-sm border-slate-200">
                <Link href="/products">Browse the catalogue</Link>
              </Button>
            </div>
          </section>

          <section className="border-t border-slate-200 px-6 py-5 sm:px-8">
            <h2 className="text-sm font-semibold text-slate-900">Progress</h2>
            <ol className="mt-3 divide-y divide-slate-100">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex items-center justify-between gap-4 py-2.5" aria-current={s.state === "active" ? "step" : undefined}>
                  <span className={cn("text-sm", s.state === "next" ? "text-slate-400" : "text-slate-900")}>
                    <span className="mr-3 tabular-nums text-slate-400">{i + 1}.</span>
                    {s.title}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 text-xs font-medium",
                      s.state === "done" && "text-emerald-700",
                      s.state === "active" && "text-amber-700",
                      s.state === "next" && "text-slate-400"
                    )}
                  >
                    {STATE_LABEL[s.state]}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="border-t border-slate-200 px-6 py-5 sm:px-8">
            <h2 className="text-sm font-semibold text-slate-900">Submitted details</h2>
            <dl className="mt-1 divide-y divide-slate-100">
              <Row label="Company">{profile?.company_name}</Row>
              <Row label="GSTIN">{profile?.gstin ? <span className="font-mono">{profile.gstin}</span> : "Not provided"}</Row>
              <Row label="Contact person">
                {name}
                {role && <span className="text-slate-500"> · {role}</span>}
              </Row>
              <Row label="Phone">{profile?.mobile}</Row>
              <Row label="Email">{user.email}</Row>
              <Row label="Address">{address}</Row>
            </dl>
          </section>
        </div>

        <p className="mt-6 text-center text-sm leading-relaxed text-slate-500">
          Questions about your application? Call{" "}
          {COMPANY_CONTACT.phones.map((p, i) => (
            <React.Fragment key={p.href}>
              {i > 0 && " or "}
              <a href={p.href} className="font-medium text-slate-700 hover:text-[#024AE5]">{p.label}</a>
            </React.Fragment>
          ))}
          , or email{" "}
          <a
            href={`mailto:${COMPANY_CONTACT.email}?subject=${encodeURIComponent(`Account approval: ${profile?.company_name ?? user.email}`)}`}
            className="font-medium text-slate-700 hover:text-[#024AE5] break-all"
          >
            {COMPANY_CONTACT.email}
          </a>
          .<span className="block text-xs text-slate-400 mt-1">{COMPANY_CONTACT.hours}</span>
        </p>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-400">
        &copy; {new Date().getFullYear()} Sojar Solutions · Plot No. 7, GIDC Char Rasta, Vapi, Gujarat, India
      </footer>
    </div>
  );
}
