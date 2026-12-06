"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

/**
 * Modal layout: DialogHeader on top and the footer (DialogFooter, or anything with the
 * `modal-actions` class) at the bottom stay fixed; only the part between them scrolls.
 * Header and footer are picked out of the direct children, or of a direct <form> child
 * (rendered `display: contents` so its submit buttons still belong to it).
 * A dialog with `p-0` lays itself out and is left alone.
 */
// By displayName, not identity: after a hot reload a page can hold an older copy of the component.
const slotName = (el: React.ReactElement) =>
  typeof el.type === "string" ? undefined : (el.type as { displayName?: string }).displayName;
const isFooterEl = (el: React.ReactElement) =>
  slotName(el) === "DialogFooter" || /\bmodal-actions\b/.test(String((el.props as { className?: string }).className ?? ""));
const isHeaderEl = (el: React.ReactElement) => slotName(el) === "DialogHeader";

type Wrapper = React.ReactElement<{ className?: string; children?: React.ReactNode }>;
/** A plain div / form / section that holds the footer somewhere inside (a few levels at most). */
const wrapsFooter = (el: React.ReactNode, depth = 0): el is Wrapper =>
  depth < 4 &&
  React.isValidElement(el) &&
  typeof el.type === "string" &&
  React.Children.toArray((el as Wrapper).props.children).some(
    (c) => React.isValidElement(c) && (isFooterEl(c) || wrapsFooter(c, depth + 1))
  );

function splitModal(children: React.ReactNode): React.ReactNode {
  const head: React.ReactNode[] = [];
  const body: React.ReactNode[] = [];
  const foot: React.ReactNode[] = [];
  // Fragments (e.g. `{item && (<>…</>)}`) are looked through, so their header/footer are found too.
  const flat = (nodes: React.ReactNode): React.ReactNode[] =>
    React.Children.toArray(nodes).flatMap((c) =>
      React.isValidElement(c) && c.type === React.Fragment ? flat((c.props as { children?: React.ReactNode }).children) : [c]
    );
  for (const child of flat(children)) {
    if (!React.isValidElement(child)) body.push(child);
    else if (isHeaderEl(child)) head.push(child);
    else if (isFooterEl(child)) foot.push(child);
    else if (wrapsFooter(child)) {
      // Keep the wrapper (a form keeps its submit wiring) but let its parts join the dialog's
      // layout: it renders `display: contents`, its own body scrolls, its footer stays put.
      foot.push(React.cloneElement(child, { className: cn(child.props.className, "contents") }, splitModal(child.props.children)));
    } else body.push(child);
  }
  return (
    <>
      {head}
      {body.length > 0 && (
        <div className="dialog-body flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain -ml-1 pl-1 -mr-2.5 pr-2.5 py-0.5">{body}</div>
      )}
      {foot}
    </>
  );
}

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed left-[50%] top-[50%] z-50 flex flex-col w-[calc(100%-2rem)] sm:w-full max-w-5xl translate-x-[-50%] translate-y-[-50%] gap-4 border border-slate-200 bg-white p-6 shadow-2xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 rounded-2xl max-h-[90vh] overflow-hidden",
        className
      )}
      {...props}
    >
      {/\bp-0\b/.test(className ?? "") ? children : splitModal(children)}
      <DialogPrimitive.Close className="dialog-x absolute right-3.5 top-4 rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#024AE5]/40 disabled:pointer-events-none">
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

/**
 * Title area. As a direct child of DialogContent it stays pinned at the top while the body scrolls
 * and carries the close button (globals.css: .modal-header); nested anywhere else it is plain.
 */
const DialogHeader = ({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "modal-header flex flex-col space-y-1.5 text-center sm:text-left border-b border-slate-100 pb-3",
      className
    )}
    {...props}
  >
    {children}
    <DialogPrimitive.Close className="header-x absolute right-3.5 top-4 rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#024AE5]/40">
      <X className="h-4 w-4" />
      <span className="sr-only">Close</span>
    </DialogPrimitive.Close>
  </div>
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "modal-actions flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 border-t border-slate-100 pt-3",
      className
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-lg font-bold tracking-tight text-slate-900",
      className
    )}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-xs text-slate-500", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
