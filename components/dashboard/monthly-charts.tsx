"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface Series {
  key: string;
  name: string;
  color: string;
}

export type ChartRow = { label: string } & Record<string, number | null | string>;

const AXIS = { fontSize: 11, fill: "#687780" };
const INK = "#43535c";

function formatTooltip(digits: number, unit: string) {
  return (value: unknown) => {
    if (typeof value !== "number") return "Non renseigné";
    const n = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits }).format(value);
    return unit ? `${n} ${unit}` : n;
  };
}

const legendFormatter = (value: string) => <span style={{ color: INK, fontSize: 12 }}>{value}</span>;

/** Histogramme mensuel : les valeurs `null` ne sont pas tracées (aucune barre à zéro). */
export function MonthlyBarChart({ data, series, unit, yLabel, digits = 0 }: { data: ChartRow[]; series: Series[]; unit: string; yLabel: string; digits?: number }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 260 }}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 4 }} barGap={2}>
        <CartesianGrid vertical={false} stroke="#e9edf0" />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "#dce3e7" }} interval={0} angle={-35} textAnchor="end" height={44} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={digits > 0} width={52}
          label={{ value: yLabel, angle: -90, position: "insideLeft", style: { ...AXIS, textAnchor: "middle" }, offset: 6 }} />
        <Tooltip formatter={formatTooltip(digits, unit)} cursor={{ fill: "rgba(20,44,59,0.05)" }} />
        {series.length > 1 ? <Legend formatter={legendFormatter} iconType="circle" iconSize={8} /> : null}
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Courbe mensuelle : un mois sans valeur interrompt la courbe (`connectNulls` désactivé). */
export function MonthlyLineChart({ data, series, unit, yLabel, digits = 2, domain }: { data: ChartRow[]; series: Series[]; unit: string; yLabel: string; digits?: number; domain?: [number, number] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 260 }}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
        <CartesianGrid vertical={false} stroke="#e9edf0" />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "#dce3e7" }} interval={0} angle={-35} textAnchor="end" height={44} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={52} domain={domain}
          label={{ value: yLabel, angle: -90, position: "insideLeft", style: { ...AXIS, textAnchor: "middle" }, offset: 6 }} />
        <Tooltip formatter={formatTooltip(digits, unit)} />
        {series.length > 1 ? <Legend formatter={legendFormatter} iconType="circle" iconSize={8} /> : null}
        {series.map((s) => (
          <Line key={s.key} type="linear" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2}
            dot={{ r: 4, fill: s.color, stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
