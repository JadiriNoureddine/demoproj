import { LEGACY_SITE_ALIASES } from "@/data/sites";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { APP_VERSION } from "@/data/config";
import { SEED_EXCAVATOR_ID } from "@/data/equipment-seed";
import { buildSeedObservations } from "@/data/seed";
import { openLinkedObservations } from "@/lib/equipment/inspection-logic";
import { resetBootstrap } from "@/lib/storage/bootstrap";
import { invalidateAll } from "@/lib/storage/collection";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import { kvGet } from "@/lib/storage/kv";
import { sanitizeObservation } from "@/lib/storage/sanitize";
import { documentsCollection, equipmentCollection, inspectionsCollection, observationsCollection } from "@/lib/stores";
import { resetStorage } from "./helpers";

/** Observation telle qu'enregistrée par la v1.0.0 (sans champ `source`). */
const v100Observation = {
  id: "OBS-2026-0042",
  type: "anomalie",
  domain: "Santé",
  site: "Chantier Sud – Démo",
  zone: "Atelier",
  category: "Autre",
  description: "Observation créée en v1.0.0",
  reporterName: "Agent",
  reporterCompany: "GMC",
  date: "2026-11-30",
  photoId: "img-legacy-1",
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
  status: "En cours",
  situation: "Non-conformité",
  concernedCompany: "GMC",
  priority: "Élevée",
  responsible: "",
  dueDate: "2026-12-15",
  closedAt: null,
  correction: { description: "En cours", photoId: null, recordedAt: "2026-12-01" },
};

function reload() {
  resetBootstrap();
  invalidateAll();
}

describe("compatibilité des données v1.0.0", () => {
  beforeEach(() => resetStorage({ [STORAGE_KEYS.observations]: [v100Observation] }));

  it("une observation v1.0.0 reste lisible à l'identique", () => {
    // Seul le nom de chantier enregistré est lu comme alias de son identifiant stable (v1.4.0).
    expect(sanitizeObservation(v100Observation)).toEqual({ ...v100Observation, site: LEGACY_SITE_ALIASES[v100Observation.site] });
  });

  it("la migration conserve les observations existantes et ajoute les 2 observations liées de la démo", () => {
    const list = observationsCollection.items();
    expect(list.find((o) => o.id === "OBS-2026-0042")).toEqual({ ...v100Observation, site: LEGACY_SITE_ALIASES[v100Observation.site] });
    const linked = list.filter((o) => o.source);
    expect(linked).toHaveLength(2);
    // Références attribuées après les existantes, sans collision.
    expect(linked.map((o) => o.id).sort()).toEqual(["OBS-2026-0043", "OBS-2026-0044"]);
    expect(equipmentCollection.items().find((e) => e.id === SEED_EXCAVATOR_ID)).toMatchObject({
      name: "Pelle hydraulique",
      type: "Pelle hydraulique sur pneus",
      reference: "PE520",
      manufacturer: "XCMG",
      chassisNumber: "00043",
      company: "GMC",
      site: "site-001",
      inspectionFrequency: 10,
    });
    expect(inspectionsCollection.items()).toHaveLength(1);
    expect(documentsCollection.items().length).toBeGreaterThan(0);
    // Liens cohérents : chaque résultat non conforme pointe vers une observation existante.
    const ids = new Set(list.map((o) => o.id));
    for (const r of inspectionsCollection.items()[0].results) if (r.observationId) expect(ids.has(r.observationId)).toBe(true);
    expect(openLinkedObservations(list, SEED_EXCAVATOR_ID)).toHaveLength(2);
  });

  it("l'initialisation n'a lieu qu'une fois (pas de doublon au rechargement)", () => {
    const first = observationsCollection.items().length;
    reload();
    reload();
    expect(observationsCollection.items()).toHaveLength(first);
    expect(inspectionsCollection.items()).toHaveLength(1);
  });

  it("ne réinitialise pas un module Équipements vidé par l'utilisateur", () => {
    equipmentCollection.items();
    // L'utilisateur supprime tout : la graine ne doit pas revenir.
    resetStorage({
      [STORAGE_KEYS.observations]: [v100Observation],
      [STORAGE_KEYS.equipment]: [],
      [STORAGE_KEYS.meta]: { schemaVersion: 2, equipmentSeeded: true },
    });
    expect(equipmentCollection.items()).toEqual([]);
    expect(observationsCollection.items()).toHaveLength(1);
  });
});

describe("premier lancement et données corrompues", () => {
  it("premier lancement : 15 observations de démonstration + 2 liées à l'inspection", () => {
    resetStorage();
    expect(observationsCollection.items()).toHaveLength(buildSeedObservations().length + 2);
  });

  it("des observations illisibles ne sont jamais écrasées", () => {
    resetStorage({ [STORAGE_KEYS.observations]: "{corrompu" });
    expect(observationsCollection.items()).toEqual([]);
    expect(kvGet(STORAGE_KEYS.observations)).toBe("{corrompu");
    expect(inspectionsCollection.items()).toEqual([]);
  });
});

describe("version", () => {
  it("la version affichée correspond à package.json", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
    expect(pkg.version).toBe("1.4.0");
    expect(APP_VERSION).toBe(pkg.version);
  });
});
