"use client";

import { memo } from "react";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ImageUploader } from "@/components/observations/image-uploader";
import { DOMAINS, PRIORITIES } from "@/data/config";
import { DOMAIN_SHORT_LABELS, INSPECTION_RESULT_LABELS } from "@/data/equipment-config";
import { cn } from "@/lib/utils";
import type { CheckpointDraft } from "@/lib/equipment/equipment-actions";
import type { ChecklistCheckpoint } from "@/types/equipment";
import type { Domain, Priority } from "@/types/observation";

export interface CheckpointErrors {
  result?: string;
  description?: string;
  photo?: string;
}

/** Un point de contrôle : résultat, puis champs d'anomalie si « Non conforme ». */
export const InspectionCheckpoint = memo(function InspectionCheckpoint({
  number,
  checkpoint,
  draft,
  errors,
  onChange,
}: {
  number: number;
  checkpoint: ChecklistCheckpoint;
  draft: CheckpointDraft;
  errors?: CheckpointErrors;
  onChange: (checkpointId: string, patch: Partial<CheckpointDraft>) => void;
}) {
  const id = `cp-${checkpoint.id}`;
  const nc = draft.result === "non_conforme";
  const patch = (p: Partial<CheckpointDraft>) => onChange(checkpoint.id, p);

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("border-t border-line-soft py-6 first:border-t-0", nc && "bg-danger/[0.025]")}
    >
      <h3 id={`${id}-title`} className="flex items-start gap-3 text-[15px] leading-snug font-bold text-ink">
        <span className="shrink-0 rounded-md bg-[#e5f2ef] px-2 py-1 text-[13px] font-medium text-[#397d73]">
          {String(number).padStart(2, "0")}
        </span>
        <span className="pt-0.5">{checkpoint.label}</span>
      </h3>
      {checkpoint.conditional ? (
        <p className="mt-1.5 ml-[46px] text-xs text-ink-muted italic">Selon équipement / exigences applicables</p>
      ) : null}

      <div className="mt-3 sm:ml-[46px]">
        <Field label="Résultat" htmlFor={`${id}-result`} error={errors?.result} className="sm:max-w-xs">
          <NativeSelect
            id={`${id}-result`}
            value={draft.result}
            onChange={(e) => patch({ result: e.target.value as CheckpointDraft["result"] })}
            aria-invalid={errors?.result ? true : undefined}
            className={cn(
              draft.result === "conforme" && "border-status-closed/50 bg-status-closed-bg/40",
              nc && "border-danger/50 bg-danger/5",
              draft.result === "non_applicable" && "bg-surface-muted",
            )}
          >
            <option value="">Choisir le résultat</option>
            <option value="conforme">{INSPECTION_RESULT_LABELS.conforme}</option>
            <option value="non_conforme">{INSPECTION_RESULT_LABELS.non_conforme}</option>
            <option value="non_applicable">{INSPECTION_RESULT_LABELS.non_applicable}</option>
          </NativeSelect>
        </Field>

        {nc ? (
          <div className="mt-4 space-y-4 rounded-xl border border-danger/20 bg-white p-4">
            <Field label="Description de l'anomalie" htmlFor={`${id}-description`} required error={errors?.description}>
              <Textarea
                id={`${id}-description`}
                value={draft.description}
                onChange={(e) => patch({ description: e.target.value })}
                placeholder="Décrivez la non-conformité constatée…"
                className="min-h-20"
                aria-invalid={errors?.description ? true : undefined}
                maxLength={1000}
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Domaine" htmlFor={`${id}-domain`}>
                <NativeSelect id={`${id}-domain`} value={draft.domain} onChange={(e) => patch({ domain: e.target.value as Domain })}>
                  {DOMAINS.map((d) => (
                    <option key={d} value={d}>
                      {DOMAIN_SHORT_LABELS[d]}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Priorité" htmlFor={`${id}-priority`}>
                <NativeSelect id={`${id}-priority`} value={draft.priority} onChange={(e) => patch({ priority: e.target.value as Priority })}>
                  {PRIORITIES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <Field label="Photo de l'anomalie" htmlFor={`${id}-photo`} required error={errors?.photo}>
              <ImageUploader
                id={`${id}-photo`}
                label={`Photo de l'anomalie — contrôle ${number}`}
                value={draft.photo}
                invalid={!!errors?.photo}
                onChange={(photo) => patch({ photo })}
              />
            </Field>
          </div>
        ) : null}
      </div>
    </section>
  );
});
