"use client";

import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ANOMALY_BUCKETS, type AnomalyBucket } from "@/lib/dashboard/observations";

const COLORS: Record<AnomalyBucket, string> = { "À traiter": "#ae6838", "En cours": "#73979f", Clôturée: "#344550" };

export function InspectionAnomalyChart({ counts, awaitingValidation }: { counts: Record<AnomalyBucket, number>; awaitingValidation: number }) {
  const data = ANOMALY_BUCKETS.map((b) => ({ label: b, value: counts[b] }));
  return (
    <figure className="min-w-0 rounded-xl border border-line bg-white p-4">
      <figcaption>
        <h3 className="font-bold">État des anomalies</h3>
        <p className="text-xs text-ink-muted">Nombre d&apos;observations liées · « À valider » compté dans « En cours »</p>
      </figcaption>
      <div className="mt-3 h-[220px]" aria-hidden>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 280, height: 220 }}>
          <BarChart data={data} margin={{ top: 18, right: 4, bottom: 0, left: -12 }}>
            <CartesianGrid vertical={false} stroke="#e9edf0" />
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#43535c" }} tickLine={false} axisLine={{ stroke: "#dce3e7" }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#687780" }} tickLine={false} axisLine={false} />
            <Tooltip formatter={(v) => [`${v}`, "Anomalies"]} cursor={{ fill: "rgba(20,44,59,0.05)" }} />
            <Bar dataKey="value" name="Anomalies" radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false}>
              {data.map((d) => <Cell key={d.label} fill={COLORS[d.label]} />)}
              <LabelList dataKey="value" position="top" style={{ fontSize: 12, fontWeight: 700, fill: "#142c3b" }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
        {ANOMALY_BUCKETS.map((b) => (
          <li key={b}>
            {b} : <strong>{counts[b]}</strong>
            {b === "En cours" && awaitingValidation ? ` (dont ${awaitingValidation} à valider)` : ""}
          </li>
        ))}
      </ul>
    </figure>
  );
}
