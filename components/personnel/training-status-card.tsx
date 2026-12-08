"use client";

import { Paperclip } from "lucide-react";
import { TONE_STYLES } from "@/components/equipment/document-status-card";
import { TRAINING_TONE_LABELS } from "@/data/personnel-config";
import { formatDate } from "@/lib/dates";
import type { StatusTone } from "@/lib/expiration";
import { attachmentsLabel, trainingStatus } from "@/lib/personnel/personnel-logic";
import { cn } from "@/lib/utils";
import type { PersonTraining } from "@/types/personnel";

type TrainingLike = Pick<PersonTraining, "state" | "expirationDate"> | undefined;

/**
 * Case compacte d'une rubrique : pastille et statut calculé, échéance éventuelle et nombre de
 * justificatifs. L'absence de justificatif est affichée séparément du statut d'échéance.
 */
export function TrainingStatusCard({
  training,
  attachmentCount,
  today,
  label,
  onClick,
  className,
}: {
  training: TrainingLike;
  attachmentCount: number;
  today: string;
  /** Rubrique et personne (accessibilité). Sans `onClick`, la case n'est pas interactive. */
  label?: string;
  onClick?: () => void;
  className?: string;
}) {
  const status = trainingStatus(training, today);
  const style = TONE_STYLES[status.tone];
  const date = training?.state === "avec_echeance" && training.expirationDate ? formatDate(training.expirationDate) : null;
  const files = attachmentsLabel(attachmentCount);
  const content = (
    <>
      <span className="flex items-center gap-1.5 font-semibold">
        <span className={cn("size-2 shrink-0 rounded-full", style.dot)} aria-hidden />
        {status.label}
      </span>
      {date ? <strong className="mt-1.5 block text-[13px]">{date}</strong> : null}
      <span className={cn("mt-1 inline-flex items-center gap-1 text-xs font-normal", attachmentCount ? "" : "opacity-80")}>
        {attachmentCount ? <Paperclip className="size-3" aria-hidden /> : null}
        {files}
      </span>
    </>
  );
  const classes = cn(
    "flex min-h-[64px] w-full flex-col justify-center rounded-lg border border-black/[0.03] px-2.5 py-2 text-left text-xs",
    style.card,
    className,
  );
  if (!onClick) return <div className={classes}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label ?? "Rubrique"} : ${status.label}${date ? `, échéance ${date}` : ""}, ${files}. Ouvrir la rubrique`}
      className={cn(classes, "transition-colors focus-visible:ring-[3px] focus-visible:ring-brand-teal/30 focus-visible:outline-none")}
    >
      {content}
    </button>
  );
}

export function TrainingLegend({ className }: { className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-ink-soft", className)} aria-label="Légende des statuts">
      {(Object.keys(TRAINING_TONE_LABELS) as StatusTone[]).map((tone) => (
        <li key={tone} className="inline-flex items-center gap-2">
          <span className={cn("size-2.5 rounded-full", TONE_STYLES[tone].dot)} aria-hidden />
          {TRAINING_TONE_LABELS[tone]}
        </li>
      ))}
    </ul>
  );
}
