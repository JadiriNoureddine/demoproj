"use client";

import { BarChart3 } from "lucide-react";
import type { ReactNode } from "react";

export interface ValueTable {
  columns: string[];
  rows: string[][];
}

/** Carte d'un graphique : titre, unité, zone de tracé, état vide et tableau « Voir les valeurs ». */
export function ChartCard({
  title,
  description,
  empty,
  emptyText = "Aucune donnée enregistrée pour cette année.",
  table,
  note,
  children,
}: {
  title: string;
  description: string;
  empty: boolean;
  emptyText?: string;
  table: ValueTable;
  note?: string;
  children: ReactNode;
}) {
  return (
    <figure className="flex min-w-0 flex-col rounded-xl border border-line bg-white p-4 sm:p-5">
      <figcaption>
        <h3 className="font-bold">{title}</h3>
        <p className="mt-0.5 text-xs text-ink-muted">{description}</p>
      </figcaption>
      {empty ? (
        <div className="mt-4 flex h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-line bg-surface-subtle px-4 text-center text-sm text-ink-muted">
          <BarChart3 className="mb-2 size-6 text-ink-faint" aria-hidden />
          {emptyText}
        </div>
      ) : (
        <div className="mt-4 h-[260px] w-full min-w-0" aria-hidden>
          {children}
        </div>
      )}
      {note ? <p className="mt-2 text-xs text-ink-muted">{note}</p> : null}
      <details className="group mt-3 border-t border-line-soft pt-2 text-sm">
        <summary className="cursor-pointer rounded text-[13px] font-semibold text-brand-teal select-none hover:underline">
          Voir les valeurs
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[360px] text-left text-[13px]">
            <caption className="sr-only">{title} — valeurs</caption>
            <thead>
              <tr className="border-b border-line text-ink-muted">
                {table.columns.map((c) => (
                  <th key={c} scope="col" className="px-2 py-1.5 font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row[0]} className="border-b border-line-soft last:border-0">
                  {row.map((cell, i) =>
                    i === 0 ? (
                      <th key={i} scope="row" className="px-2 py-1.5 font-medium">
                        {cell}
                      </th>
                    ) : (
                      <td key={i} className={`px-2 py-1.5 tabular-nums ${cell === "À renseigner" || cell === "N/D" || cell === "—" ? "text-ink-faint" : ""}`}>
                        {cell}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
