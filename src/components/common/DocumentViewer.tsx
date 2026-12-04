"use client";

import { useState } from "react";
import { Download, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { pdfViewerSrc } from "@/lib/pdf-viewer";

export interface ViewerDoc {
  /** Changes when a different document (or a re-rendered one) is shown, so the loader comes back. */
  key: string;
  title: string;
  subtitle?: string | null;
  /** The PDF route, e.g. /api/invoices/:id/pdf (may carry its own ?query). */
  src: string;
}

const withDownload = (src: string) => `${src}${src.includes("?") ? "&" : "?"}download=1`;

/** One PDF preview for every document: fixed header with a Download button, the page below. */
export function DocumentViewer({ doc, onClose }: { doc: ViewerDoc | null; onClose: () => void }) {
  // Key of the document whose PDF has arrived; the loader shows until it matches.
  const [loaded, setLoaded] = useState<string | null>(null);
  const loading = !!doc && loaded !== doc.key;

  return (
    <Dialog open={!!doc} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl h-[92vh] p-0 gap-0 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 pr-14">
          <DialogHeader className="modal-plain min-w-0 border-0 p-0 text-left">
            <DialogTitle className="font-mono text-base truncate">{doc?.title}</DialogTitle>
            {doc?.subtitle ? <DialogDescription className="truncate">{doc.subtitle}</DialogDescription> : null}
          </DialogHeader>
          {doc && (
            <Button asChild size="sm" variant="outline" className="gap-1.5 shrink-0 border-slate-200">
              <a href={withDownload(doc.src)}>
                <Download className="h-4 w-4" />
                Download
              </a>
            </Button>
          )}
        </div>

        {doc && (
          <div className="relative flex-1 min-h-0 bg-slate-100">
            {loading && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-slate-100" role="status" aria-live="polite">
                {/* A blank page with a spinner, roughly where the document will appear. */}
                <div className="relative flex h-56 w-44 items-center justify-center rounded-md bg-white shadow-sm ring-1 ring-slate-200">
                  <FileText className="h-10 w-10 text-slate-200" />
                  <Loader2 className="absolute -bottom-3 -right-3 h-7 w-7 animate-spin rounded-full bg-white p-1 text-[#024AE5] shadow ring-1 ring-slate-200" />
                </div>
                <p className="text-xs font-medium text-slate-500">Preparing {doc.title}…</p>
              </div>
            )}
            <iframe
              key={doc.key}
              title={doc.title}
              src={pdfViewerSrc(doc.src)}
              onLoad={() => setLoaded(doc.key)}
              className="h-full w-full border-0"
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
