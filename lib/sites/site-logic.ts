/**
 * Annuaire des chantiers (v1.4.0) — logique pure : recherche, libellés, validations,
 * compteurs calculés, dépendances avant suppression et lien du QR code.
 */
import { normalizeText } from "@/lib/observation-utils";
import type { Equipment, Inspection, InspectionOccurrence } from "@/types/equipment";
import type { MonthlyReport } from "@/types/monthly-report";
import type { Observation } from "@/types/observation";
import type { Person } from "@/types/personnel";
import type { ConstructionSite, SiteId, SiteMember, SiteRecipient, SiteStatus } from "@/types/site";

/** Nom comparable : espaces normalisés, sans casse ni accents. */
export function normalizeSiteName(name: string): string {
  return normalizeText(name.replace(/\s+/g, " ").trim());
}

export function findSite(sites: readonly ConstructionSite[], id: SiteId | null | undefined): ConstructionSite | undefined {
  return id ? sites.find((s) => s.id === id) : undefined;
}

export const isArchived = (s: ConstructionSite) => s.archivedAt !== null;

/** Un chantier accepte de nouveaux enregistrements s'il est actif et non archivé. */
export const isSelectable = (s: ConstructionSite) => !isArchived(s) && s.status === "actif";

/** Nom affiché d'une référence ; une référence absente de l'annuaire reste visible. */
export function siteDisplayName(sites: readonly ConstructionSite[], id: SiteId): string {
  return findSite(sites, id)?.name ?? `Chantier inconnu (${id})`;
}

export function siteStateLabel(s: ConstructionSite): string | null {
  if (isArchived(s)) return "archivé";
  if (s.status === "inactif") return "inactif";
  return null;
}

export function siteOptionLabel(s: ConstructionSite): string {
  const state = siteStateLabel(s);
  return state ? `${s.name} (${state})` : s.name;
}

/**
 * Ordre de l'annuaire : création, puis identifiant. Les chantiers prédéfinis gardent ainsi l'ordre des
 * versions précédentes (Boujmil en premier, chantier proposé par défaut).
 */
export const bySiteOrder = (a: ConstructionSite, b: ConstructionSite) =>
  a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);

export interface SiteOption {
  id: SiteId;
  label: string;
}

/**
 * Choix proposés pour un nouvel enregistrement : chantiers actifs non archivés. La valeur
 * actuelle d'un enregistrement existant reste proposée même si son chantier est devenu inactif.
 */
export function assignableSiteOptions(sites: readonly ConstructionSite[], current?: SiteId | null): SiteOption[] {
  const options = sites.filter(isSelectable).sort(bySiteOrder).map((s) => ({ id: s.id, label: s.name }));
  if (current && !options.some((o) => o.id === current)) {
    const site = findSite(sites, current);
    options.unshift({ id: current, label: site ? siteOptionLabel(site) : `Chantier inconnu (${current})` });
  }
  return options;
}

/** Choix d'un filtre (historique) : tous les chantiers, les archivés en dernier et signalés. */
export function filterSiteOptions(sites: readonly ConstructionSite[]): SiteOption[] {
  const current = sites.filter((s) => !isArchived(s)).sort(bySiteOrder);
  const archived = sites.filter(isArchived).sort(bySiteOrder);
  return [...current, ...archived].map((s) => ({ id: s.id, label: siteOptionLabel(s) }));
}

export function firstAssignableSite(sites: readonly ConstructionSite[]): SiteId {
  return sites.filter(isSelectable).sort(bySiteOrder)[0]?.id ?? "";
}

// ---------------------------------------------------------------- Validation

export interface SiteInput {
  name: string;
  location: string;
  description: string;
  status: SiteStatus;
}

export type SiteInputErrors = Partial<Record<"name" | "location", string>>;

/** Champs obligatoires et nom unique parmi les chantiers non archivés (comparaison normalisée). */
export function validateSiteInput(input: SiteInput, sites: readonly ConstructionSite[], excludeId?: SiteId): SiteInputErrors {
  const errors: SiteInputErrors = {};
  const name = input.name.trim();
  if (!name) errors.name = "Le nom du chantier est obligatoire.";
  else if (name.length > 120) errors.name = "Le nom ne doit pas dépasser 120 caractères.";
  else if (hasNameConflict(name, sites, excludeId)) errors.name = "Un chantier porte déjà ce nom.";
  if (!input.location.trim()) errors.location = "La localisation est obligatoire.";
  return errors;
}

export function hasNameConflict(name: string, sites: readonly ConstructionSite[], excludeId?: SiteId): boolean {
  const key = normalizeSiteName(name);
  return sites.some((s) => s.id !== excludeId && !isArchived(s) && normalizeSiteName(s.name) === key);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim()) && email.trim().length <= 254;
}

/** Message d'erreur d'une adresse (format ou doublon sur le chantier), sinon `null`. */
export function validateRecipientEmail(email: string, siteId: SiteId, recipients: readonly SiteRecipient[], excludeId?: string): string | null {
  if (!email.trim()) return "Saisissez une adresse e-mail.";
  if (!isValidEmail(email)) return "Adresse e-mail invalide.";
  const key = normalizeEmail(email);
  if (recipients.some((r) => r.siteId === siteId && r.id !== excludeId && normalizeEmail(r.email) === key)) {
    return "Cette adresse est déjà enregistrée pour ce chantier.";
  }
  return null;
}

// ---------------------------------------------------------------- Compteurs et dépendances

export interface SiteCounters {
  observations: number;
  collaborators: number;
  recipients: number;
  /** Personnel actif rattaché au chantier (module Personnel), distinct des collaborateurs affectés. */
  personnel: number;
}

export function siteCounters(
  siteId: SiteId,
  data: { observations: readonly Observation[]; members: readonly SiteMember[]; recipients: readonly SiteRecipient[]; people: readonly Person[] },
): SiteCounters {
  return {
    observations: data.observations.filter((o) => o.site === siteId).length,
    collaborators: data.members.filter((m) => m.siteId === siteId).length,
    recipients: data.recipients.filter((r) => r.siteId === siteId).length,
    personnel: data.people.filter((p) => p.siteId === siteId && !p.deletedAt).length,
  };
}

export interface SiteDependencyData {
  observations: readonly Observation[];
  equipment: readonly Equipment[];
  inspections: readonly Inspection[];
  people: readonly Person[];
  members: readonly SiteMember[];
  recipients: readonly SiteRecipient[];
  monthlyReports: readonly MonthlyReport[];
  occurrences: readonly InspectionOccurrence[];
}

export const DEPENDENCY_LABELS = {
  observations: ["observation", "observations"],
  equipment: ["matériel", "matériels"],
  inspections: ["inspection", "inspections"],
  people: ["fiche du personnel", "fiches du personnel"],
  members: ["collaborateur affecté", "collaborateurs affectés"],
  recipients: ["destinataire", "destinataires"],
  monthlyReports: ["bilan mensuel", "bilans mensuels"],
  occurrences: ["échéance d'inspection", "échéances d'inspection"],
} as const;

export type SiteDependencies = Record<keyof typeof DEPENDENCY_LABELS, number> & { total: number };

/** Enregistrements liés au chantier (corbeille du personnel comprise). */
export function siteDependencies(siteId: SiteId, d: SiteDependencyData): SiteDependencies {
  const counts = {
    observations: d.observations.filter((o) => o.site === siteId).length,
    equipment: d.equipment.filter((e) => e.site === siteId).length,
    inspections: d.inspections.filter((i) => i.equipment.site === siteId).length,
    people: d.people.filter((p) => p.siteId === siteId).length,
    members: d.members.filter((m) => m.siteId === siteId).length,
    recipients: d.recipients.filter((r) => r.siteId === siteId).length,
    monthlyReports: d.monthlyReports.filter((r) => r.siteId === siteId).length,
    occurrences: d.occurrences.filter((o) => o.site === siteId).length,
  };
  return { ...counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}

/** « 12 observations, 3 matériels… » */
export function describeDependencies(deps: SiteDependencies): string[] {
  return (Object.keys(DEPENDENCY_LABELS) as Array<keyof typeof DEPENDENCY_LABELS>)
    .filter((k) => deps[k] > 0)
    .map((k) => `${deps[k]} ${deps[k] > 1 ? DEPENDENCY_LABELS[k][1] : DEPENDENCY_LABELS[k][0]}`);
}

// ---------------------------------------------------------------- Accès terrain (QR code)

export const FIELD_ACCESS_PATH = "/acces-terrain";

/** Lien du QR code : origine courante + identifiant stable (aucune donnée personnelle). */
export function fieldAccessUrl(origin: string, siteId: SiteId): string {
  const url = new URL(FIELD_ACCESS_PATH, origin);
  url.searchParams.set("site", siteId);
  return url.toString();
}

export type FieldSiteResolution =
  | { kind: "missing" }
  | { kind: "unknown"; id: string }
  | { kind: "archived"; site: ConstructionSite }
  | { kind: "inactive"; site: ConstructionSite }
  | { kind: "ok"; site: ConstructionSite };

/** Chantier d'un lien d'accès terrain ; un identifiant inconnu n'est jamais créé. */
export function resolveFieldSite(sites: readonly ConstructionSite[], id: string | null): FieldSiteResolution {
  const ref = id?.trim();
  if (!ref) return { kind: "missing" };
  const site = findSite(sites, ref);
  if (!site) return { kind: "unknown", id: ref };
  if (isArchived(site)) return { kind: "archived", site };
  if (site.status !== "actif") return { kind: "inactive", site };
  return { kind: "ok", site };
}
