import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { applyInspection, computeNextInspection, isInspectionOverdue, withSchedule } from "@/lib/equipment/schedule";
import type { Equipment } from "@/types/equipment";

const base: Equipment = {
  id: "eq",
  name: "Pelle hydraulique",
  kind: "materiel",
  type: "Pelle hydraulique sur pneus",
  reference: "PE520",
  manufacturer: "XCMG",
  chassisNumber: "00043",
  company: "GMC",
  site: "Parc Éolien de Boujmil",
  inspectionFrequency: 10,
  firstInspectionDate: "2026-09-25",
  checklistTemplateId: "pelle-hydraulique-v1",
  lastInspectionDate: null,
  nextInspectionDate: "2026-09-25",
  archived: false,
  createdAt: "",
  updatedAt: "",
};

describe("planification des inspections", () => {
  it("exemple : fréquence 10 jours, dernière inspection 02/10/2026 → 12/10/2026", () => {
    expect(computeNextInspection("2026-10-02", 10, "2026-09-25")).toBe("2026-10-12");
    expect(applyInspection(base, "2026-10-02", "now")).toMatchObject({
      lastInspectionDate: "2026-10-02",
      nextInspectionDate: "2026-10-12",
    });
  });
  it("utilise la première inspection tant qu'aucune inspection n'a eu lieu", () => {
    expect(withSchedule(base).nextInspectionDate).toBe("2026-09-25");
  });
  it("arithmétique calendaire : fin de mois, d'année, année bissextile", () => {
    expect(addDays("2026-10-25", 10)).toBe("2026-11-04");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2028-02-25", 5)).toBe("2028-03-01");
    expect(addDays("2026-03-25", 10)).toBe("2026-04-04");
  });
  it("une inspection antérieure ne fait pas reculer le planning", () => {
    const inspected = applyInspection(base, "2026-10-02", "now");
    expect(applyInspection(inspected, "2026-09-28", "now").nextInspectionDate).toBe("2026-10-12");
  });
  it("recalcule la prochaine date si la fréquence change", () => {
    const inspected = applyInspection(base, "2026-10-02", "now");
    expect(withSchedule({ ...inspected, inspectionFrequency: 7 }).nextInspectionDate).toBe("2026-10-09");
  });
  it("signale le retard", () => {
    const e = withSchedule({ ...base, lastInspectionDate: "2026-10-02" });
    expect(isInspectionOverdue(e, "2026-10-12")).toBe(false);
    expect(isInspectionOverdue(e, "2026-10-13")).toBe(true);
    expect(isInspectionOverdue({ ...e, archived: true }, "2026-10-13")).toBe(false);
  });
});
