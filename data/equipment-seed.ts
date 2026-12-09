/**
 * Données de démonstration du module « Équipements et inspections » (fictives).
 * Les dates sont calculées par rapport au jour de la première initialisation,
 * pour illustrer chaque statut de document. Elles sont ensuite enregistrées telles quelles.
 */
import {
  EXCAVATOR_TEMPLATE_ID,
  GENERIC_EQUIPMENT_TEMPLATE_ID,
  GENERIC_ZONE_TEMPLATE_ID,
  findChecklistTemplate,
} from "@/data/checklists";
import { addDays } from "@/lib/dates";
import { applyInspection, withSchedule } from "@/lib/equipment/schedule";
import { buildInspectionRecord, type CheckpointAnswer } from "@/lib/equipment/inspection-logic";
import { newOccurrence, recordInspection } from "@/lib/equipment/occurrences";
import type { DocumentState, DocumentType, Equipment, EquipmentDocument, Inspection, InspectionOccurrence } from "@/types/equipment";
import type { AnomalyObservation, Observation } from "@/types/observation";

export const SEED_EXCAVATOR_ID = "eq-pe520";
export const SEED_INSPECTION_KEY = "seed-inspection-pe520";

type DocSeed = [DocumentType, DocumentState, number | null, string?];

export interface EquipmentSeed {
  equipment: Equipment[];
  documents: EquipmentDocument[];
  inspections: Inspection[];
  /** Observations générées par l'inspection de démonstration (à ajouter aux existantes). */
  observations: AnomalyObservation[];
  /** Échéances planifiées (v1.3.0). */
  occurrences: InspectionOccurrence[];
}

export function buildEquipmentSeed(today: string, existingObservations: Observation[]): EquipmentSeed {
  const now = `${today}T08:00:00.000Z`;
  const eq = (e: Omit<Equipment, "nextInspectionDate" | "archived" | "createdAt" | "updatedAt" | "lastInspectionDate">): Equipment =>
    withSchedule({ ...e, lastInspectionDate: null, nextInspectionDate: e.firstInspectionDate, archived: false, createdAt: now, updatedAt: now });

  let equipment: Equipment[] = [
    eq({
      id: SEED_EXCAVATOR_ID,
      name: "Pelle hydraulique",
      kind: "materiel",
      type: "Pelle hydraulique sur pneus",
      reference: "PE520",
      manufacturer: "XCMG",
      chassisNumber: "00043",
      company: "GMC",
      site: "Parc Éolien de Boujmil",
      inspectionFrequency: 10,
      firstInspectionDate: addDays(today, -16),
      checklistTemplateId: EXCAVATOR_TEMPLATE_ID,
    }),
    eq({
      id: "eq-ch310",
      name: "Chargeuse sur pneus",
      kind: "materiel",
      type: "Chargeuse sur pneus",
      reference: "CH310",
      manufacturer: "Démo Machines",
      chassisNumber: "CH-88214",
      company: "GMC",
      site: "Chantier Nord – Démo",
      inspectionFrequency: 7,
      firstInspectionDate: addDays(today, -2),
      checklistTemplateId: GENERIC_EQUIPMENT_TEMPLATE_ID,
    }),
    eq({
      id: "eq-cb12",
      name: "Camion benne 6x4",
      kind: "materiel",
      type: "Camion benne",
      reference: "CB-12",
      manufacturer: "Démo Trucks",
      chassisNumber: "VF6-551203",
      company: "Transports Démo SARL",
      site: "Chantier Sud – Démo",
      inspectionFrequency: 14,
      firstInspectionDate: addDays(today, 5),
      checklistTemplateId: GENERIC_EQUIPMENT_TEMPLATE_ID,
    }),
    eq({
      id: "eq-na08",
      name: "Nacelle élévatrice articulée",
      kind: "materiel",
      type: "Nacelle élévatrice",
      reference: "NA-08",
      manufacturer: "Élévation Démo",
      chassisNumber: "NA-2210-08",
      company: "Atlas Levage (sous-traitant démo)",
      site: "Parc Éolien de Boujmil",
      inspectionFrequency: 7,
      firstInspectionDate: addDays(today, 1),
      checklistTemplateId: GENERIC_EQUIPMENT_TEMPLATE_ID,
    }),
    eq({
      id: "eq-ge04",
      name: "Groupe électrogène 100 kVA",
      kind: "materiel",
      type: "Groupe électrogène",
      reference: "GE-04",
      manufacturer: "Énergie Démo",
      chassisNumber: "GE100-0457",
      company: "Électro Sud Services (démo)",
      site: "Chantier Nord – Démo",
      inspectionFrequency: 30,
      firstInspectionDate: addDays(today, 12),
      checklistTemplateId: GENERIC_EQUIPMENT_TEMPLATE_ID,
    }),
    eq({
      id: "eq-zs01",
      name: "Aire de stockage hydrocarbures",
      kind: "zone",
      type: "Zone de stockage",
      reference: "ZS-01",
      manufacturer: "",
      chassisNumber: "",
      company: "GMC",
      site: "Chantier Sud – Démo",
      inspectionFrequency: 30,
      firstInspectionDate: addDays(today, 9),
      checklistTemplateId: GENERIC_ZONE_TEMPLATE_ID,
    }),
  ];

  const docSets: Record<string, DocSeed[]> = {
    [SEED_EXCAVATOR_ID]: [
      ["assurance", "avec_echeance", 23, "POL-AX-2026-0457"],
      ["carte_grise", "sans_echeance", null, "CG-PE520"],
      ["visite_technique", "avec_echeance", 6, "VT-2026-1187"],
      ["controle_reglementaire", "avec_echeance", 12, "VGP-PE520-03"],
      ["vignette", "avec_echeance", -12, "VIG-2026-PE520"],
      ["autorisation_circulation", "non_applicable", null],
      ["chronotachygraphe", "non_applicable", null],
    ],
    "eq-ch310": [
      ["assurance", "manquant", null],
      ["carte_grise", "sans_echeance", null, "CG-CH310"],
      ["visite_technique", "avec_echeance", -3, "VT-2025-0932"],
      ["controle_reglementaire", "avec_echeance", 45, "VGP-CH310-01"],
      ["autorisation_circulation", "non_applicable", null],
      ["chronotachygraphe", "non_applicable", null],
    ],
    "eq-cb12": [
      ["assurance", "avec_echeance", 140, "POL-TD-7781"],
      ["carte_grise", "sans_echeance", null, "CG-CB12"],
      ["visite_technique", "avec_echeance", 75, "VT-2026-2201"],
      ["controle_reglementaire", "non_applicable", null],
      ["vignette", "avec_echeance", 210, "VIG-2026-CB12"],
      ["autorisation_circulation", "avec_echeance", 32, "AUT-SUD-118"],
      ["chronotachygraphe", "avec_echeance", 9, "CHR-CB12-2025"],
    ],
    "eq-na08": [
      ["assurance", "avec_echeance", 61, "POL-AL-0098"],
      ["carte_grise", "non_applicable", null],
      ["visite_technique", "non_applicable", null],
      ["controle_reglementaire", "avec_echeance", 2, "VGP-NA08-07"],
      ["vignette", "non_applicable", null],
      ["autorisation_circulation", "non_applicable", null],
      ["chronotachygraphe", "non_applicable", null],
    ],
    "eq-ge04": [
      ["assurance", "avec_echeance", 98, "POL-ES-3321"],
      ["controle_reglementaire", "sans_echeance", null, "CTRL-ELEC-GE04"],
      ["carte_grise", "non_applicable", null],
      ["vignette", "non_applicable", null],
      ["autorisation_circulation", "non_applicable", null],
      ["chronotachygraphe", "non_applicable", null],
    ],
    "eq-zs01": [
      ["assurance", "non_applicable", null],
      ["carte_grise", "non_applicable", null],
      ["visite_technique", "non_applicable", null],
      ["controle_reglementaire", "non_applicable", null],
      ["vignette", "non_applicable", null],
      ["autorisation_circulation", "non_applicable", null],
      ["chronotachygraphe", "non_applicable", null],
    ],
  };

  const documents: EquipmentDocument[] = Object.entries(docSets).flatMap(([equipmentId, docs]) =>
    docs.map(([documentType, state, days, reference]) => ({
      id: `doc-${equipmentId}-${documentType}`,
      equipmentId,
      documentType,
      state,
      reference: reference ?? "",
      issueDate: state === "avec_echeance" && days !== null ? addDays(today, days - 365) : null,
      expirationDate: state === "avec_echeance" && days !== null ? addDays(today, days) : null,
      attachmentId: null,
      attachmentName: null,
      attachmentType: null,
      notes: "",
      updatedAt: now,
    })),
  );

  // Inspection de démonstration de la pelle PE520 : 2 non-conformités → 2 observations liées.
  const template = findChecklistTemplate(EXCAVATOR_TEMPLATE_ID)!;
  const excavator = equipment[0];
  const nonConform: Record<string, { description: string; priority: CheckpointAnswer["priority"]; photoId: string }> = {
    "PH-05": {
      description: "Suintement d'huile hydraulique au niveau du vérin de flèche, traces au sol sous la machine.",
      priority: "Élevée",
      photoId: "demo:engin",
    },
    "PH-07": {
      description: "Avertisseur de recul inaudible ; gyrophare arrière hors service.",
      priority: "Modérée",
      photoId: "demo:electrique",
    },
  };
  const notApplicable = new Set(["PH-17", "PH-18"]);
  const inspectionDate = addDays(today, -6);
  const { inspection, observations } = buildInspectionRecord({
    equipment: excavator,
    template,
    input: {
      submissionKey: SEED_INSPECTION_KEY,
      inspectionDate,
      responsible: "Karim Benali — Responsable HSE",
      correctionDeadline: addDays(today, 3),
      answers: template.checkpoints.map((c) => ({
        checkpointId: c.id,
        result: nonConform[c.id] ? "non_conforme" : notApplicable.has(c.id) ? "non_applicable" : "conforme",
        description: nonConform[c.id]?.description ?? "",
        domain: c.id === "PH-05" ? "Environnement" : "Sécurité (SOR)",
        priority: nonConform[c.id]?.priority ?? "Modérée",
        photoId: nonConform[c.id]?.photoId ?? null,
      })),
    },
    existingObservations,
    existingInspections: [],
    now: `${inspectionDate}T09:30:00.000Z`,
  });
  // Échéances (v1.3.0) : la première inspection prévue de chaque matériel ; celle de la pelle
  // est réalisée par l'inspection de démonstration, puis la suivante est planifiée.
  const firstDue = equipment.map((e) => newOccurrence(e, e.firstInspectionDate, now, "planning", `occ-seed-${e.id}-1`));
  equipment = equipment.map((e) => (e.id === excavator.id ? applyInspection(e, inspectionDate, now) : e));
  const planned = recordInspection(firstDue, equipment.find((e) => e.id === excavator.id)!, inspection.id, now);
  const linked = planned.occurrenceId ? { ...inspection, scheduledOccurrenceId: planned.occurrenceId } : inspection;

  return { equipment, documents, inspections: [linked], observations, occurrences: planned.occurrences };
}
