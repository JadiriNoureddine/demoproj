import { formatCell } from "@/lib/reports/report-format";
import { cn } from "@/lib/utils";
import type { ReportTable } from "@/types/report";

/**
 * Tableau détaillé : les textes longs passent à la ligne, les en-têtes se répètent à chaque
 * page imprimée (`thead` en `table-header-group`), aucune cellule n'est tronquée.
 */
export function ReportDataTable({ table }: { table: ReportTable }) {
  return (
    <div className="report-table mt-3">
      <h3 className="report-keep-with-next mb-1.5 text-[13px] font-bold text-[#112d3e]">
        {table.title} <span className="font-normal text-ink-muted">· {table.rows.length} ligne{table.rows.length > 1 ? "s" : ""}</span>
      </h3>
      {table.rows.length === 0 ? (
        <p className="rounded-md border border-dashed border-[#dce3e7] px-3 py-3 text-[12px] text-ink-muted">{table.emptyLabel}</p>
      ) : (
        <div className="report-table-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[11.5px] leading-snug">
            <thead>
              <tr>
                {table.columns.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    className={cn(
                      "border-b-2 border-[#087d7d] bg-[#e9f2f4] px-2 py-1.5 text-left align-bottom text-[10.5px] font-bold text-[#39525d]",
                      (c.kind === "number" || c.kind === "percent") && "text-right",
                    )}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i} className="report-row border-b border-[#e5eaed] even:bg-[#fafcfc]">
                  {row.map((value, j) => {
                    const c = table.columns[j];
                    const numeric = c.kind === "number" || c.kind === "percent";
                    return (
                      <td
                        key={c.key}
                        className={cn(
                          "px-2 py-1.5 align-top",
                          numeric ? "text-right whitespace-nowrap tabular-nums" : c.kind === "date" || c.key === "month" ? "whitespace-nowrap" : "break-words",
                          c.wrap && "min-w-[9rem]",
                          value === null && "text-ink-muted",
                        )}
                      >
                        {formatCell(value, c)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
