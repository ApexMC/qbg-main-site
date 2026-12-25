"use client";

import { useRef, useState, type FormEvent } from "react";
import { Download, Upload } from "lucide-react";
import createClient from "@/app/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CONTRACT_BUCKET, CONTRACT_PDF_LIMIT } from "@/lib/booth-rentals";

export function ContractPdf({
  renterId, contractId, attached, locked,
}: { renterId: string; contractId: string; attached: boolean; locked: boolean }) {
  const picker = useRef<HTMLInputElement>(null);
  const [hasPdf, setHasPdf] = useState(attached);
  const [busy, setBusy] = useState<"upload" | "download" | null>(null);
  const [message, setMessage] = useState<{ error?: string; success?: string }>({});
  const path = `${renterId}/${contractId}.pdf`;

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = picker.current?.files?.[0];
    if (!file || file.size > CONTRACT_PDF_LIMIT) {
      setMessage({ error: "Choose a PDF that is 5 MB or smaller." });
      return;
    }

    setBusy("upload");
    setMessage({});
    try {
      if (await file.slice(0, 5).text() !== "%PDF-") {
        setMessage({ error: "Choose a valid PDF file." });
        return;
      }
      const { error } = await createClient().storage.from(CONTRACT_BUCKET)
        .upload(path, file, { contentType: "application/pdf", cacheControl: "0", upsert: hasPdf });
      if (error) throw error;
      if (picker.current) picker.current.value = "";
      setHasPdf(true);
      setMessage({ success: "Contract PDF saved." });
    } catch {
      setMessage({ error: "Couldn’t upload the PDF. Reload to check the attachment, then try again." });
    } finally {
      setBusy(null);
    }
  }

  async function download() {
    setBusy("download");
    setMessage({});
    try {
      const { data, error } = await createClient().storage.from(CONTRACT_BUCKET).download(path);
      if (error) throw error;
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "booth-rental-contract.pdf";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setMessage({ error: "Couldn’t download the PDF. Reload to check the attachment, then try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{hasPdf ? "Private PDF attached" : "No PDF attached"}</p>
        {hasPdf && (
          <Button type="button" onClick={download} variant="outline" disabled={!!busy}>
            <Download aria-hidden="true" /> {busy === "download" ? "Downloading…" : "Download PDF"}
          </Button>
        )}
      </div>
      {!locked && <form onSubmit={upload} className="flex flex-wrap items-end gap-2">
        <label className="block min-w-0 flex-1 basis-52 text-sm font-medium">
          <span className="mb-1.5 block">{hasPdf ? "Replace contract PDF" : "Attach contract PDF"} <span className="font-normal text-muted-foreground">(up to 5 MB)</span></span>
          <Input ref={picker} type="file" accept="application/pdf,.pdf" required disabled={!!busy} />
        </label>
        <Button type="submit" variant="outline" disabled={!!busy}>
          <Upload aria-hidden="true" /> {busy === "upload" ? "Uploading…" : hasPdf ? "Replace PDF" : "Upload PDF"}
        </Button>
      </form>}
      {message.error && <p role="alert" className="text-sm font-medium text-destructive">{message.error}</p>}
      {message.success && <p role="status" className="text-sm font-medium">{message.success}</p>}
    </div>
  );
}
