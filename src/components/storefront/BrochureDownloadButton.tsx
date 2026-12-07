"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { requestBrochure, type BrochureDetails } from "@/actions/brochure";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FIELDS = [
  { name: "fullName", label: "Full name", type: "text", autoComplete: "name", maxLength: 100, required: true },
  { name: "email", label: "Email", type: "email", autoComplete: "email", maxLength: 254, required: true },
  { name: "mobile", label: "Mobile number", type: "tel", autoComplete: "tel", maxLength: 20, required: true },
  { name: "company", label: "Company", type: "text", autoComplete: "organization", maxLength: 150, required: false },
] as const;

/** Signed-in users download in one click; visitors give their contact details in a popup first. */
export function BrochureDownloadButton() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const request = async (details?: BrochureDetails) => {
    setBusy(true);
    setError("");
    try {
      const res = await requestBrochure(details);
      if (res.success) {
        setOpen(false);
        toast.success("Your brochure is downloading.");
        window.location.assign(res.url); // sent as an attachment: the page stays open
      } else if (res.needsDetails) {
        setOpen(true);
      } else if (details) {
        setError(res.error);
      } else {
        toast.error(res.error);
      }
    } catch {
      const message = "Something went wrong. Check your connection and try again.";
      if (details) setError(message);
      else toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "");
    void request({
      fullName: text("fullName"),
      email: text("email"),
      mobile: text("mobile"),
      company: text("company"),
      website: text("website"),
      privacyAccepted: form.get("privacy") === "on",
    });
  };

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => request()}
        className="inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-lg bg-[#024AE5] hover:bg-[#013bb8] text-white font-bold text-sm sm:text-base transition-all duration-200 shadow-md hover:shadow-lg active:scale-95 cursor-pointer font-skoda disabled:pointer-events-none disabled:opacity-70"
      >
        <span>Download Brochure</span>
        {busy ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> : <Download className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />}
      </button>
      <p className="mt-3 text-xs text-slate-500">If you are logged in, your account contact details are shared with our team.</p>

      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto bg-white">
          <DialogHeader>
            <DialogTitle>Download our brochure</DialogTitle>
            <DialogDescription>Enter your contact details and the download will start.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {FIELDS.map(({ name, label, required, ...input }) => (
              <div key={name} className="space-y-1.5">
                <Label htmlFor={`brochure-${name}`}>
                  {label} {required ? <span className="text-rose-600">*</span> : <span className="font-normal text-slate-400">(optional)</span>}
                </Label>
                <Input id={`brochure-${name}`} name={name} required={required} {...input} />
              </div>
            ))}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            <label className="flex items-start gap-2 text-sm text-slate-600">
              <input type="checkbox" name="privacy" required className="mt-0.5 h-4 w-4 shrink-0 accent-[#024AE5]" />
              <span>
                I agree to the{" "}
                <Link href="/privacy-policy" target="_blank" className="text-[#024AE5] underline">
                  Privacy Policy
                </Link>{" "}
                and to being contacted by Sojar Solutions.
              </span>
            </label>
            {error && (
              <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy} className="h-11 w-full bg-[#024AE5] text-white hover:bg-[#013bb8]">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download Brochure
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
