"use client";

import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { monthLongLabel, parsePeriod } from "@/lib/dashboard/monthly";

export function MonthlyPeriodSelector({ year, years, onYearChange, period, periods, onPeriodChange }: {
  year: number;
  years: number[];
  onYearChange: (y: number) => void;
  period: string;
  periods: string[];
  onPeriodChange: (p: string) => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3 sm:w-[360px]">
      <Field label="Année" htmlFor="dash-year">
        <NativeSelect id="dash-year" value={year} onChange={(e) => onYearChange(Number(e.target.value))}>
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Période" htmlFor="dash-period">
        <NativeSelect id="dash-period" value={period} onChange={(e) => onPeriodChange(e.target.value)}>
          {periods.map((p) => {
            const parsed = parsePeriod(p)!;
            return (
              <option key={p} value={p}>
                {monthLongLabel(parsed.year, parsed.month)}
              </option>
            );
          })}
        </NativeSelect>
      </Field>
    </div>
  );
}
