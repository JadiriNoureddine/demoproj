"use client";

import { useEffect, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import type { ReportChart as ReportChartData } from "@/types/report";

const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/** Largeur mesurée du conteneur ; aucun rendu tant qu'elle est nulle (aperçu masqué à l'impression). */
function MeasuredChart({ data, height }: { data: ReportChartData["data"]; height: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ height }} aria-hidden>
      {width > 0 ? <Chart data={data} width={width} height={height} /> : null}
    </div>
  );
}

function Chart({ data, width, height }: { data: ReportChartData["data"]; width: number; height: number }) {
  return (
    <BarChart width={width} height={height} data={data} layout="vertical" margin={{ top: 4, right: 44, bottom: 4, left: 4 }}>
      <CartesianGrid horizontal={false} stroke="#e9edf0" />
      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "#687780" }} tickLine={false} axisLine={{ stroke: "#dce3e7" }} />
      <YAxis type="category" dataKey="label" width={Math.min(168, Math.round(width * 0.42))} tick={{ fontSize: 11, fill: "#142c3b" }} tickLine={false} axisLine={false} interval={0} />
      <Bar dataKey="value" fill="#087d7d" radius={[0, 3, 3, 0]} maxBarSize={18} isAnimationActive={false}>
        <LabelList dataKey="value" position="right" formatter={(v: unknown) => nf.format(Number(v))} style={{ fontSize: 11, fontWeight: 700, fill: "#142c3b" }} />
      </Bar>
    </BarChart>
  );
}

/**
 * Graphique en barres horizontales d'un rapport. Les valeurs sont écrites à côté de chaque
 * barre (lisible en niveaux de gris). À l'impression, la largeur est fixe (A4).
 */
export function ReportChart({ chart, variant }: { chart: ReportChartData; variant: "screen" | "print" }) {
  const total = chart.data.reduce((a, d) => a + d.value, 0);
  const height = Math.max(70, chart.data.length * 26 + 28);
  return (
    <figure className="report-avoid-break m-0 rounded-lg border border-[#e3e9eb] p-3">
      <figcaption className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-[12.5px]">
        <span className="font-bold text-[#112d3e]">{chart.title}</span>
        <span className="text-[11px] text-ink-muted">
          Total : {nf.format(total)} {chart.unit}
        </span>
      </figcaption>
      {chart.data.length === 0 || total === 0 ? (
        <p className="py-3 text-[12px] text-ink-muted">Aucune donnée à représenter.</p>
      ) : variant === "print" ? (
        <Chart data={chart.data} width={620} height={height} />
      ) : (
        <MeasuredChart data={chart.data} height={height} />
      )}
      {/* Valeurs exactes en texte : accessibles et rapprochables avec les tableaux. */}
      <ul className="sr-only">
        {chart.data.map((d) => (
          <li key={d.label}>
            {d.label} : {d.value}
          </li>
        ))}
      </ul>
    </figure>
  );
}
