import { CircleCheck, Clock, Eye, ThumbsUp, TriangleAlert, CircleDot } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Observation, ObservationType, Priority, Status } from "@/types/observation";

const STATUS_STYLE: Record<Status, { tone: "orange" | "blue" | "violet" | "green"; icon: typeof Clock }> = {
  "À traiter": { tone: "orange", icon: CircleDot },
  "En cours": { tone: "blue", icon: Clock },
  "À valider": { tone: "violet", icon: Eye },
  Clôturée: { tone: "green", icon: CircleCheck },
};

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const { tone, icon: Icon } = STATUS_STYLE[status];
  return (
    <Badge tone={tone} className={className}>
      <Icon aria-hidden />
      {status}
    </Badge>
  );
}

/** Statut affiché pour une observation (les bonnes pratiques n'ont pas de cycle de traitement). */
export function ObservationStatus({ observation, className }: { observation: Observation; className?: string }) {
  if (observation.type === "bonne_pratique") {
    return (
      <Badge tone="green" className={cn("bg-brand-green/10 text-brand-green", className)}>
        <ThumbsUp aria-hidden />
        Bonne pratique
      </Badge>
    );
  }
  return <StatusBadge status={observation.status} className={className} />;
}

const PRIORITY_STYLE: Record<Priority, string> = {
  Faible: "bg-surface-muted text-ink-muted",
  Modérée: "bg-amber-100 text-amber-800",
  Élevée: "bg-orange-100 text-orange-800",
  Critique: "bg-danger/10 text-danger",
};

export function PriorityBadge({ priority, className }: { priority: Priority; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold", PRIORITY_STYLE[priority], className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {priority}
    </span>
  );
}

/** Libellé de type au-dessus de la description (ambre = à corriger, vert = bonne pratique). */
export function TypeLabel({ type, className }: { type: ObservationType; className?: string }) {
  const good = type === "bonne_pratique";
  const Icon = good ? ThumbsUp : TriangleAlert;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-bold",
        good ? "text-status-closed" : "text-warning",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {good ? "Bonne pratique" : "À corriger"}
    </span>
  );
}
