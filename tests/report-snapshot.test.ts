import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { SITE_IDS } from "@/data/sites";
import { closeObservation } from "@/lib/observation-actions";
import { moveToTrash } from "@/lib/personnel/personnel-actions";
import { prepareSnapshot } from "@/lib/reports/report-snapshot";
import {
  REPORT_DB_NAME,
  REPORT_IMAGE_PREFIX,
  deleteSnapshot,
  getReportImage,
  listSnapshots,
  resetReportDbForTests,
  sanitizeSnapshot,
  saveSnapshot,
} from "@/lib/reports/report-store";
import { updateSite } from "@/lib/sites/site-actions";
import { observationsCollection, personnelCollection, sitesCollection } from "@/lib/stores";
import type { AnomalyObservation } from "@/types/observation";
import type { ReportDocument } from "@/types/report";
import { resetStorage } from "./helpers";
import { TODAY, generate } from "./report-helpers";

const PERIOD = { startDate: "2026-06-01", endDate: TODAY };

beforeEach(() => {
  resetStorage();
  globalThis.indexedDB = new IDBFactory();
  resetReportDbForTests();
});

/** Document dont une photo pointe vers un fichier importé (IndexedDB de l'application). */
function docWithPhotos(): ReportDocument {
  const doc = generate({ ...PERIOD, reportType: "observations", selectedSections: ["cover", "summary", "observations", "photos"], includePhotos: true });
  doc.photos = [
    { observationId: "obs-a", caption: "A", before: "file-before", after: "file-after", expectsAfter: true },
    { observationId: "obs-b", caption: "B", before: "demo:engin", after: null, expectsAfter: false },
    { observationId: "obs-c", caption: "C", before: "file-missing", after: null, expectsAfter: false },
  ];
  return doc;
}

const files = new Map<string, Blob>([
  ["file-before", new Blob(["avant"], { type: "image/jpeg" })],
  ["file-after", new Blob(["après"], { type: "image/jpeg" })],
]);
const reader = async (ref: string) => files.get(ref) ?? null;

describe("préparation d'un instantané", () => {
  it("copie profondément le document et recopie les photos importées", async () => {
    const doc = docWithPhotos();
    const { snapshot, images, missingPhotos } = await prepareSnapshot(doc, "2026-12-09T10:00:00.000Z", reader);
    expect(snapshot.schemaVersion).toBe(1);
    expect(snapshot.tables[0]).not.toBe(doc.tables[0]);
    expect(images).toHaveLength(2);
    expect(snapshot.imageIds).toEqual(images.map((i) => i.id));
    expect(snapshot.photos[0].before).toBe(`${REPORT_IMAGE_PREFIX}${images[0].id}`);
    expect(snapshot.photos[1].before).toBe("demo:engin"); // illustration statique conservée
    expect(snapshot.photos[2].before).toBeNull(); // introuvable → « Photo non disponible »
    expect(missingPhotos).toBe(1);
    expect(doc.photos[0].before).toBe("file-before"); // l'aperçu n'est pas modifié
    expect(sanitizeSnapshot(snapshot)).not.toBeNull();
  });
});

describe("historique des rapports (IndexedDB)", () => {
  it("enregistre, relit, refuse les doublons et supprime sans toucher aux sources", async () => {
    const sourcesBefore = JSON.stringify(observationsCollection.items());
    const { snapshot, images } = await prepareSnapshot(docWithPhotos(), "2026-12-09T10:00:00.000Z", reader);
    expect(await saveSnapshot(snapshot, images)).toBe("saved");
    expect(await saveSnapshot(snapshot, images)).toBe("duplicate");
    expect(await saveSnapshot({ ...snapshot, id: "autre-id" }, [])).toBe("duplicate"); // même référence

    resetReportDbForTests(); // nouvelle connexion, comme après un rafraîchissement
    const { snapshots, invalid } = await listSnapshots();
    expect(invalid).toBe(0);
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]).toEqual(snapshot);
    expect(await getReportImage(images[0].id)).not.toBeNull();

    await deleteSnapshot(snapshot.id);
    expect((await listSnapshots()).snapshots).toHaveLength(0);
    expect(await getReportImage(images[0].id)).toBeNull();
    expect(JSON.stringify(observationsCollection.items())).toBe(sourcesBefore);
  });

  it("ignore un enregistrement illisible sans le réécrire", async () => {
    const { snapshot } = await prepareSnapshot(generate(PERIOD), "2026-12-09T10:00:00.000Z", reader);
    await saveSnapshot(snapshot, []);
    await new Promise<void>((resolve) => {
      const req = indexedDB.open(REPORT_DB_NAME);
      req.onsuccess = () => {
        const tx = req.result.transaction("snapshots", "readwrite");
        tx.objectStore("snapshots").put({ id: "cassé", title: 42 });
        tx.oncomplete = () => {
          req.result.close();
          resolve();
        };
      };
    });
    const { snapshots, invalid } = await listSnapshots();
    expect(snapshots.map((s) => s.id)).toEqual([snapshot.id]);
    expect(invalid).toBe(1);
  });

  it("trie les rapports du plus récent au plus ancien", async () => {
    const a = (await prepareSnapshot(generate(PERIOD), "2026-12-01T08:00:00.000Z", reader)).snapshot;
    const b = (await prepareSnapshot(generate(PERIOD), "2026-12-08T08:00:00.000Z", reader)).snapshot;
    await saveSnapshot(a, []);
    await saveSnapshot(b, []);
    expect((await listSnapshots()).snapshots.map((s) => s.id)).toEqual([b.id, a.id]);
  });
});

describe("immuabilité des instantanés", () => {
  it("un rapport enregistré ne change pas quand les données sources changent", async () => {
    const doc = generate(PERIOD);
    const { snapshot, images } = await prepareSnapshot(doc, "2026-12-09T10:00:00.000Z", reader);
    await saveSnapshot(snapshot, images);
    const frozen = JSON.stringify((await listSnapshots()).snapshots[0]);

    // Clôture d'une anomalie, renommage d'un chantier, suppression d'une personne.
    const open = observationsCollection.items().find((o): o is AnomalyObservation => o.type === "anomalie" && o.status !== "Clôturée" && o.date >= PERIOD.startDate)!;
    closeObservation(open, TODAY);
    const site = sitesCollection.items().find((s) => s.id === SITE_IDS.boujmil)!;
    updateSite(site.id, { name: "Chantier renommé", location: site.location, description: site.description, status: site.status });
    moveToTrash(personnelCollection.items().find((p) => !p.deletedAt)!);

    const regenerated = generate(PERIOD);
    expect(JSON.stringify(regenerated.tables)).toContain("Chantier renommé");
    expect(JSON.stringify(regenerated.tables)).not.toBe(JSON.stringify(doc.tables));

    resetReportDbForTests();
    const reread = (await listSnapshots()).snapshots[0];
    expect(JSON.stringify(reread)).toBe(frozen);
    expect(JSON.stringify(reread)).not.toContain("Chantier renommé");
    expect(JSON.stringify(reread)).toContain(site.name);
  });

  it("la copie de la photo survit à la suppression du fichier source", async () => {
    const local = new Map(files);
    const { snapshot, images } = await prepareSnapshot(docWithPhotos(), "2026-12-09T10:00:00.000Z", async (ref) => local.get(ref) ?? null);
    await saveSnapshot(snapshot, images);
    local.clear(); // la photo de l'observation est supprimée ou remplacée
    const ref = (await listSnapshots()).snapshots[0].photos[0].before!;
    const blob = await getReportImage(ref.slice(REPORT_IMAGE_PREFIX.length));
    expect(blob).not.toBeNull();
    expect(await blob!.text()).toBe("avant");
  });
});
