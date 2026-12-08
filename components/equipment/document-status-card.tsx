"use client";

import { Paperclip } from "lucide-react";
import { DOCUMENT_TONE_LABELS, documentStatus, documentStatusDetail } from "@/lib/equipment/documents";
import { cn } from "@/lib/utils";
import type { DocumentTone, EquipmentDocument } from "@/types/equipment";

export const TONE_STYLES: Record<DocumentTone, { card: string; dot: string; text: string }> = {
  green: { card: "bg-[#e8f5ee] text-[#26795a] hover:border-[#26795a]/40", dot: "bg-[#26815e]", text: "text-[#26795a]" },
  orange: { card: "bg-[#fff3df] text-[#a7680f] hover:border-[#bd7a17]/40", dot: "bg-[#bd7a17]", text: "text-[#a7680f]" },
  red: { card: "bg-[#fbe9eb] text-[#b23c47] hover:border-[#bd4550]/40", dot: "bg-[#bd4550]", text: "text-[#b23c47]" },
  grey: { card: "bg-[#f2f4f5] text-[#7d8790] hover:border-[#919ba3]/50", dot: "bg-[#919ba3]", text: "text-[#7d8790]" },
};

/** Case de statut d'un document, cliquable pour ouvrir la fenêtre de gestion. */
export function DocumentStatusCard({
  document,
  today,
  label,
  onClick,
  className,
}: {
  document: EquipmentDocument | undefined;
  today: string;
  /** Type de document (pour l'accessibilité). */
  label: string;
  onClick: () => void;
  className?: string;
}) {
  const status = documentStatus(document, today);
  const detail = documentStatusDetail(document, status);
  const style = TONE_STYLES[status.tone];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} : ${status.label}${detail ? `, ${detail}` : ""}. Ouvrir le document`}
      className={cn(
        "flex min-h-[54px] w-full min-w-[112px] flex-col justify-center rounded-lg border border-black/[0.03] px-2.5 py-2 text-left text-[13px] font-semibold transition-colors focus-visible:ring-[3px] focus-visible:ring-brand-teal/30 focus-visible:outline-none",
        style.card,
        className,
      )}
    >
      <span className="flex items-center gap-1.5">
        <span className={cn("size-2 shrink-0 rounded-full", style.dot)} aria-hidden />
        {status.label}
        {document?.attachmentId ? <Paperclip className="ml-auto size-3.5 opacity-70" aria-label="Pièce jointe" /> : null}
      </span>
      {detail ? <span className="mt-1 text-xs font-normal">{detail}</span> : null}
    </button>
  );
}

export function DocumentLegend() {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-ink-soft" aria-label="Légende des statuts de documents">
      {(Object.keys(DOCUMENT_TONE_LABELS) as DocumentTone[]).map((tone) => (
        <li key={tone} className="inline-flex items-center gap-2">
          <span className={cn("size-2.5 rounded-full", TONE_STYLES[tone].dot)} aria-hidden />
          {DOCUMENT_TONE_LABELS[tone]}
        </li>
      ))}
    </ul>
  );
}
