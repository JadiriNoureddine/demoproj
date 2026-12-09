/**
 * Bilans mensuels fictifs de démonstration (v1.3.0) : 6 mois précédant le jour de la première
 * initialisation, pour les 3 chantiers. Ils illustrent des valeurs nulles enregistrées, un champ
 * non renseigné et un bilan manquant (périodes incomplètes). Aucun accident réel.
 */
import { SITES } from "@/data/config";
import type { MonthlyReport } from "@/types/monthly-report";
import type { Site } from "@/types/observation";

type Row = [
  averageWorkforce: number | null,
  workedHours: number | null,
  incidents: number | null,
  accidentsWithoutLostTime: number | null,
  nonFatalLostTimeAccidents: number | null,
  fatalAccidents: number | null,
  lostDays: number | null,
];

/** 6 mois, du plus ancien au plus récent ; `undefined` = bilan non saisi. */
const DATA: Record<Site, Array<Row | undefined>> = {
  "Parc Éolien de Boujmil": [
    [42, 7728, 1, 0, 0, 0, 0],
    [46, 8464, 0, 1, 1, 0, 6],
    [48, 8832, 2, 0, 0, 0, 0],
    [52, 9568, 1, 1, 0, 0, 0],
    [55, 10120, 0, 0, 1, 0, 4],
    [58, 10672, 1, 0, 0, 0, 0],
  ],
  "Chantier Nord – Démo": [
    [20, 3520, 0, 1, 0, 0, 0],
    [22, 3872, 1, 0, 0, 0, 0],
    [24, 4224, 0, 0, 0, 0, 0],
    [24, 4224, 0, 0, 1, 0, null], // journées perdues non renseignées
    [26, 4576, 1, 0, 0, 0, 0],
    [25, 4400, 0, 1, 0, 0, 0],
  ],
  "Chantier Sud – Démo": [
    [12, 2040, 0, 0, 0, 0, 0],
    [14, 2380, 0, 0, 0, 0, 0],
    [15, 2550, 1, 0, 0, 0, 0],
    [16, 2720, 0, 0, 0, 0, 0],
    undefined, // bilan non saisi
    [18, 3060, 0, 0, 0, 0, 0],
  ],
};

const SLUGS: Record<Site, string> = {
  "Parc Éolien de Boujmil": "boujmil",
  "Chantier Nord – Démo": "nord",
  "Chantier Sud – Démo": "sud",
};

/** Mois précédents (du plus ancien au plus récent) par rapport à `today` (AAAA-MM-JJ). */
export function previousMonths(today: string, count: number): Array<{ year: number; month: number }> {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const index = y * 12 + (m - 1) - (count - i);
    return { year: Math.floor(index / 12), month: (index % 12) + 1 };
  });
}

export function buildMonthlyReportSeed(today: string): MonthlyReport[] {
  const createdAt = `${today}T07:00:00.000Z`;
  const months = previousMonths(today, 6);
  return SITES.flatMap((site) =>
    months.flatMap(({ year, month }, i) => {
      const row = DATA[site][i];
      if (!row) return [];
      const [averageWorkforce, workedHours, incidents, accidentsWithoutLostTime, nonFatalLostTimeAccidents, fatalAccidents, lostDays] = row;
      return [
        {
          id: `mr-${SLUGS[site]}-${year}-${String(month).padStart(2, "0")}`,
          siteId: site,
          year,
          month,
          averageWorkforce,
          workedHours,
          incidents,
          accidentsWithoutLostTime,
          nonFatalLostTimeAccidents,
          fatalAccidents,
          lostDays,
          createdAt,
          updatedAt: createdAt,
        },
      ];
    }),
  );
}
