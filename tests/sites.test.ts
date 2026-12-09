import jsQR from "jsqr";
import { PNG } from "pngjs";
import QRCode from "qrcode";
import { beforeEach, describe, expect, it } from "vitest";
import { LEGACY_SITE_ALIASES, PREDEFINED_SITES, SITE_IDS } from "@/data/sites";
import { resetDemoData } from "@/lib/observations-store";
import {
  addSiteMember,
  addSiteRecipient,
  createSite,
  deleteOrArchiveSite,
  removeSiteMember,
  removeSiteRecipient,
  restoreSite,
  updateSite,
  updateSiteMemberRole,
  updateSiteRecipient,
} from "@/lib/sites/site-actions";
import {
  assignableSiteOptions,
  fieldAccessUrl,
  filterSiteOptions,
  resolveFieldSite,
  siteCounters,
  siteDisplayName,
} from "@/lib/sites/site-logic";
import { QR_COLORS } from "@/lib/sites/qr";
import { normalizeSiteRef } from "@/lib/sites/site-ref";
import { assertSiteAssignable, defaultSiteId } from "@/lib/sites/site-store";
import { CURRENT_SCHEMA_VERSION, initialSiteDirectory } from "@/lib/storage/bootstrap";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import { kvGet } from "@/lib/storage/kv";
import {
  observationsCollection,
  personnelCollection,
  siteMembersCollection,
  siteRecipientsCollection,
  sitesCollection,
} from "@/lib/stores";
import { resetStorage } from "./helpers";

const base = { description: "", status: "actif" as const };

function counters(siteId: string) {
  return siteCounters(siteId, {
    observations: observationsCollection.items(),
    members: siteMembersCollection.items(),
    recipients: siteRecipientsCollection.items(),
    people: personnelCollection.items(),
  });
}

describe("annuaire des chantiers — première installation", () => {
  beforeEach(() => resetStorage());

  it("crée les chantiers prédéfinis avec des identifiants stables", () => {
    const sites = sitesCollection.items();
    expect(sites.map((s) => s.id).sort()).toEqual(PREDEFINED_SITES.map((s) => s.id).sort());
    expect(sites.every((s) => s.status === "actif" && s.archivedAt === null)).toBe(true);
    expect(JSON.parse(kvGet(STORAGE_KEYS.meta)!).schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });

  it("garde l'ordre des versions précédentes : le premier chantier prédéfini est proposé par défaut", () => {
    expect(defaultSiteId()).toBe(PREDEFINED_SITES[0].id);
    expect(assignableSiteOptions(sitesCollection.items()).map((o) => o.id)).toEqual(PREDEFINED_SITES.map((s) => s.id));
    const created = createSite({ ...base, name: "AAA en premier par le nom", location: "x" });
    expect(assignableSiteOptions(sitesCollection.items()).at(-1)!.id).toBe(created.id);
  });

  it("rattache toutes les données de démonstration à des chantiers existants", () => {
    const ids = new Set(sitesCollection.items().map((s) => s.id));
    expect(observationsCollection.items().every((o) => ids.has(o.site))).toBe(true);
    expect(personnelCollection.items().every((p) => ids.has(p.siteId))).toBe(true);
    expect(siteMembersCollection.items().every((m) => ids.has(m.siteId))).toBe(true);
  });

  it("calcule dynamiquement les compteurs", () => {
    for (const site of sitesCollection.items()) {
      const c = counters(site.id);
      expect(c.observations).toBe(observationsCollection.items().filter((o) => o.site === site.id).length);
      expect(c.collaborators).toBe(siteMembersCollection.items().filter((m) => m.siteId === site.id).length);
    }
    const before = counters(SITE_IDS.sud).recipients;
    addSiteRecipient(SITE_IDS.sud, "equipe.sud@example.com");
    expect(counters(SITE_IDS.sud).recipients).toBe(before + 1);
  });

  it("un nouveau chantier démarre avec des compteurs à zéro", () => {
    const site = createSite({ ...base, name: "Carrière Est", location: "Est" });
    expect(counters(site.id)).toEqual({ observations: 0, collaborators: 0, recipients: 0, personnel: 0 });
  });
});

describe("création et modification", () => {
  beforeEach(() => resetStorage());

  it("nettoie la saisie et exige nom et localisation", () => {
    const site = createSite({ ...base, name: "  Carrière   Est ", location: " Zone est " });
    expect(site).toMatchObject({ name: "Carrière Est", location: "Zone est", status: "actif", archivedAt: null });
    expect(() => createSite({ ...base, name: "   ", location: "x" })).toThrow();
    expect(() => createSite({ ...base, name: "x", location: "" })).toThrow();
  });

  it("refuse un doublon de nom (casse, accents et espaces ignorés)", () => {
    expect(() => createSite({ ...base, name: "parc eolien de  BOUJMIL", location: "x" })).toThrow(/existe déjà|déjà/);
  });

  it("le renommage conserve l'identifiant et les liens", () => {
    const linked = observationsCollection.items().filter((o) => o.site === SITE_IDS.nord).length;
    const renamed = updateSite(SITE_IDS.nord, { ...base, name: "Chantier Nord renommé", location: "Nord" });
    expect(renamed.id).toBe(SITE_IDS.nord);
    expect(observationsCollection.items().filter((o) => o.site === SITE_IDS.nord)).toHaveLength(linked);
    expect(siteDisplayName(sitesCollection.items(), SITE_IDS.nord)).toBe("Chantier Nord renommé");
  });
});

describe("références partagées et compatibilité", () => {
  it("convertit les anciens noms en identifiants stables", () => {
    for (const s of PREDEFINED_SITES) expect(normalizeSiteRef(s.name)).toBe(s.id);
    expect(normalizeSiteRef("  Chantier Nord – Démo ")).toBe(SITE_IDS.nord);
    expect(normalizeSiteRef("Chantier Inconnu")).toBe("Chantier Inconnu");
    expect(normalizeSiteRef("")).toBeNull();
    expect(normalizeSiteRef(42)).toBeNull();
  });

  it("une référence inconnue devient un chantier inactif à compléter, sans doublon", () => {
    const sites = initialSiteDirectory([SITE_IDS.boujmil, "Carrière X", "Carrière X"], "2026-01-01T00:00:00.000Z");
    expect(sites.filter((s) => s.id === "Carrière X")).toHaveLength(1);
    expect(sites.find((s) => s.id === "Carrière X")).toMatchObject({ status: "inactif", name: "Carrière X" });
    expect(sites).toHaveLength(PREDEFINED_SITES.length + 1);
  });

  it("migre un navigateur v1.3.0 sans modifier ses données et sans écraser l'annuaire ensuite", () => {
    const legacyName = PREDEFINED_SITES[1].name;
    resetStorage();
    const raw = observationsCollection.items().map((o) => ({ ...o, site: o.site === SITE_IDS.nord ? legacyName : o.site }));
    raw.push({ ...raw[0], id: "obs-orphan", site: "Carrière Ouest" });
    resetStorage({
      [STORAGE_KEYS.observations]: raw,
      [STORAGE_KEYS.meta]: { schemaVersion: 4, equipmentSeeded: true, personnelSeeded: true, scheduleInitialized: true, monthlyReportsSeeded: true },
    });
    const obs = observationsCollection.items();
    expect(obs.filter((o) => o.site === SITE_IDS.nord).length).toBeGreaterThan(0);
    expect(obs.find((o) => o.id === "obs-orphan")!.site).toBe("Carrière Ouest");
    expect(sitesCollection.items().find((s) => s.id === "Carrière Ouest")?.status).toBe("inactif");
    expect(LEGACY_SITE_ALIASES[legacyName]).toBe(SITE_IDS.nord);

    // Les modifications de l'utilisateur ne sont jamais écrasées par une nouvelle initialisation.
    updateSite(SITE_IDS.sud, { ...base, name: "Sud modifié", location: "Sud" });
    const sitesRaw = kvGet(STORAGE_KEYS.sites);
    resetDemoData();
    sitesCollection.items();
    expect(kvGet(STORAGE_KEYS.sites)).toBe(sitesRaw);
  });
});

describe("rattachement aux chantiers", () => {
  beforeEach(() => resetStorage());

  it("refuse un chantier inactif ou archivé pour un nouvel enregistrement", () => {
    expect(assertSiteAssignable(PREDEFINED_SITES[0].name)).toBe(SITE_IDS.boujmil);
    updateSite(SITE_IDS.sud, { ...base, name: "Chantier Sud – Démo", location: "Sud", status: "inactif" });
    expect(() => assertSiteAssignable(SITE_IDS.sud)).toThrow(/inactif/);
    // Conserver le chantier d'origine d'un enregistrement existant reste permis.
    expect(assertSiteAssignable(SITE_IDS.sud, SITE_IDS.sud)).toBe(SITE_IDS.sud);
    expect(() => assertSiteAssignable("site-inexistant")).toThrow(/introuvable/);
  });

  it("les sélecteurs excluent les chantiers archivés des nouveaux enregistrements mais les gardent dans les filtres", () => {
    const site = createSite({ ...base, name: "Temporaire", location: "x" });
    expect(deleteOrArchiveSite(site.id)).toBe("deleted");
    const withDeps = createSite({ ...base, name: "Archivable", location: "x" });
    addSiteRecipient(withDeps.id, "a@example.com");
    expect(deleteOrArchiveSite(withDeps.id)).toBe("archived");
    const sites = sitesCollection.items();
    expect(assignableSiteOptions(sites).some((o) => o.id === withDeps.id)).toBe(false);
    expect(assignableSiteOptions(sites, withDeps.id).some((o) => o.id === withDeps.id)).toBe(true);
    expect(filterSiteOptions(sites).some((o) => o.id === withDeps.id)).toBe(true);
    expect(() => assertSiteAssignable(withDeps.id)).toThrow(/archivé/);
  });
});

describe("suppression, archivage et restauration", () => {
  beforeEach(() => resetStorage());

  it("archive un chantier lié sans supprimer aucune donnée", () => {
    const obs = observationsCollection.items().length;
    const people = personnelCollection.items().length;
    const members = siteMembersCollection.items().length;
    expect(deleteOrArchiveSite(SITE_IDS.nord)).toBe("archived");
    expect(sitesCollection.items().find((s) => s.id === SITE_IDS.nord)!.archivedAt).not.toBeNull();
    expect(observationsCollection.items()).toHaveLength(obs);
    expect(personnelCollection.items()).toHaveLength(people);
    expect(siteMembersCollection.items()).toHaveLength(members);
  });

  it("supprime définitivement un chantier sans dépendance", () => {
    const site = createSite({ ...base, name: "Vide", location: "x" });
    expect(deleteOrArchiveSite(site.id)).toBe("deleted");
    expect(sitesCollection.items().some((s) => s.id === site.id)).toBe(false);
  });

  it("restaure avec le même identifiant et gère les conflits de nom", () => {
    deleteOrArchiveSite(SITE_IDS.nord);
    createSite({ ...base, name: PREDEFINED_SITES[1].name, location: "Nouveau" });
    expect(() => restoreSite(SITE_IDS.nord)).toThrow();
    const restored = restoreSite(SITE_IDS.nord, "Chantier Nord – historique");
    expect(restored).toMatchObject({ id: SITE_IDS.nord, archivedAt: null, name: "Chantier Nord – historique" });
  });
});

describe("collaborateurs et destinataires", () => {
  beforeEach(() => resetStorage());

  it("affecte, change le rôle et retire un collaborateur sans supprimer la personne", () => {
    const site = createSite({ ...base, name: "Équipe", location: "x" });
    const person = personnelCollection.items().find((p) => !p.deletedAt)!;
    const member = addSiteMember(site.id, person.id, "Agent terrain");
    expect(() => addSiteMember(site.id, person.id, "Collaborateur")).toThrow();
    updateSiteMemberRole(member.id, "Chef de chantier");
    expect(siteMembersCollection.items().find((m) => m.id === member.id)!.role).toBe("Chef de chantier");
    removeSiteMember(member.id);
    expect(siteMembersCollection.items().some((m) => m.id === member.id)).toBe(false);
    expect(personnelCollection.items().some((p) => p.id === person.id)).toBe(true);
  });

  it("refuse une affectation sur un chantier inactif", () => {
    const site = createSite({ ...base, name: "Inactif", location: "x", status: "inactif" });
    const person = personnelCollection.items().find((p) => !p.deletedAt)!;
    expect(() => addSiteMember(site.id, person.id, "Collaborateur")).toThrow();
  });

  it("valide les adresses et refuse les doublons sans tenir compte de la casse", () => {
    const site = createSite({ ...base, name: "Mails", location: "x" });
    expect(() => addSiteRecipient(site.id, "pas-une-adresse")).toThrow();
    const r = addSiteRecipient(site.id, " Chef.Site@Example.com ");
    expect(r.email).toBe("chef.site@example.com");
    expect(() => addSiteRecipient(site.id, "CHEF.SITE@example.com")).toThrow();
    // Même adresse autorisée sur un autre chantier.
    expect(() => addSiteRecipient(SITE_IDS.sud, "chef.site@example.com")).not.toThrow();
    updateSiteRecipient(r.id, "autre@example.com");
    expect(siteRecipientsCollection.items().find((x) => x.id === r.id)!.email).toBe("autre@example.com");
    removeSiteRecipient(r.id);
    expect(siteRecipientsCollection.items().some((x) => x.id === r.id)).toBe(false);
  });

  it("les destinataires de démonstration utilisent example.com", () => {
    expect(siteRecipientsCollection.items().every((r) => r.email.endsWith("@example.com"))).toBe(true);
  });
});

describe("accès terrain et QR code", () => {
  beforeEach(() => resetStorage());

  it("construit le lien à partir de l'origine courante et du seul identifiant", () => {
    expect(fieldAccessUrl("https://exemple.test", SITE_IDS.boujmil)).toBe("https://exemple.test/acces-terrain?site=site-001");
    expect(fieldAccessUrl("http://localhost:3000/", "site a&b")).toBe("http://localhost:3000/acces-terrain?site=site+a%26b");
  });

  it("résout le chantier d'un lien et signale chaque cas d'erreur", () => {
    const sites = () => sitesCollection.items();
    expect(resolveFieldSite(sites(), null).kind).toBe("missing");
    expect(resolveFieldSite(sites(), "  ").kind).toBe("missing");
    expect(resolveFieldSite(sites(), "site-999").kind).toBe("unknown");
    expect(resolveFieldSite(sites(), SITE_IDS.boujmil).kind).toBe("ok");
    updateSite(SITE_IDS.sud, { ...base, name: "Chantier Sud – Démo", location: "Sud", status: "inactif" });
    expect(resolveFieldSite(sites(), SITE_IDS.sud).kind).toBe("inactive");
    deleteOrArchiveSite(SITE_IDS.nord);
    expect(resolveFieldSite(sites(), SITE_IDS.nord).kind).toBe("archived");
    // Un identifiant inconnu n'est jamais créé.
    expect(sites().some((s) => s.id === "site-999")).toBe(false);
  });

  it("génère un QR code lisible contenant exactement le lien", async () => {
    const url = fieldAccessUrl("https://exemple.test", SITE_IDS.nord);
    const buffer = await QRCode.toBuffer(url, { errorCorrectionLevel: "M", margin: 4, width: 512, color: QR_COLORS });
    const png = PNG.sync.read(buffer);
    const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    expect(decoded?.data).toBe(url);
    expect(url).not.toMatch(/@|cin/i);
  });
});
