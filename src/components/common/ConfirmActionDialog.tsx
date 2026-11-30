"use client";

import { useState, type ReactNode } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** What onConfirm may return: `{ error }` keeps the dialog open and shows the message. */
type ConfirmResult = void | { error?: string | null } | { success?: boolean; error?: string | null };

const TONES = {
  danger: { icon: "bg-rose-50 text-rose-600 border-rose-200", button: "bg-rose-600 hover:bg-rose-700" },
  primary: { icon: "bg-blue-50 text-[#024AE5] border-blue-200", button: "bg-[#024AE5] hover:bg-[#023ecc]" },
  success: { icon: "bg-emerald-50 text-emerald-600 border-emerald-200", button: "bg-emerald-600 hover:bg-emerald-700" },
  warning: { icon: "bg-amber-50 text-amber-600 border-amber-200", button: "bg-amber-600 hover:bg-amber-700" },
} as const;

/**
 * Confirmation that stays open while the action runs: the confirm button shows a spinner and both
 * buttons are disabled (no double submit, no closing half-way). On success it closes; on failure
 * the error is shown inside the dialog so the admin can retry or cancel.
 */
export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel,
  busyLabel = "Working…",
  tone = "danger",
  icon,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** Extra content under the description (e.g. a reason field). */
  children?: ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  tone?: keyof typeof TONES;
  icon?: ReactNode;
  onConfirm: () => Promise<ConfirmResult>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = (next: boolean) => {
    if (busy) return; // never close half-way through
    if (!next) setError(null);
    onOpenChange(next);
  };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await onConfirm();
      if (res && typeof res === "object" && res.error) {
        setError(res.error);
        return;
      }
      setBusy(false);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const t = TONES[tone];
  return (
    <AlertDialog open={open} onOpenChange={close}>
      <AlertDialogContent className="max-w-md bg-white border border-slate-200 shadow-2xl rounded-2xl p-6" aria-busy={busy || undefined}>
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border", t.icon)}>
              {icon ?? <AlertTriangle className="h-5 w-5" />}
            </div>
            <AlertDialogTitle className="text-base font-bold text-slate-900">{title}</AlertDialogTitle>
          </div>
          {description && (
            <AlertDialogDescription asChild>
              <div className="text-xs text-slate-600 pt-2 leading-relaxed">{description}</div>
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        {children}
        {error && (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}
        <AlertDialogFooter className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
          <AlertDialogCancel disabled={busy} className="h-8 text-xs border-slate-200 text-slate-700 hover:bg-slate-50">
            Cancel
          </AlertDialogCancel>
          {/* A plain button, not AlertDialogAction: that one closes the dialog before the work is done. */}
          <Button type="button" onClick={run} disabled={busy} className={cn("h-8 text-xs font-medium text-white shadow-none gap-1.5", t.button)}>
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {busy ? busyLabel : error ? "Try again" : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
