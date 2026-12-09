/**
 * Annuaire central des chantiers (v1.4.0), partagé par tous les modules.
 *
 * Les enregistrements des autres modules référencent un chantier par son identifiant stable
 * (`SiteId`). Les versions antérieures enregistraient le nom du chantier : ces anciens noms
 * restent reconnus comme alias de l'identifiant (voir `data/sites.ts`).
 */
export type SiteId = string;

export const SITE_STATUSES = ["actif", "inactif"] as const;
export type SiteStatus = (typeof SITE_STATUSES)[number];

export const SITE_STATUS_LABELS: Record<SiteStatus, string> = { actif: "Actif", inactif: "Inactif" };

export interface ConstructionSite {
  id: SiteId;
  name: string;
  location: string;
  description: string;
  status: SiteStatus;
  createdAt: string;
  updatedAt: string;
  /** Date d'archivage ; `null` pour un chantier non archivé. */
  archivedAt: string | null;
}

/** Rôles informatifs de démonstration (aucun contrôle d'accès réel). */
export const SITE_ROLES = ["Responsable HSE", "Chef de chantier", "Responsable maintenance", "Agent terrain", "Collaborateur"] as const;
export type SiteRole = (typeof SITE_ROLES)[number];

/** Collaborateur affecté à un chantier : référence une fiche du module Personnel. */
export interface SiteMember {
  id: string;
  siteId: SiteId;
  personId: string;
  role: SiteRole;
  assignedAt: string;
}

/** Destinataire des futures notifications d'un chantier (aucun e-mail n'est envoyé). */
export interface SiteRecipient {
  id: string;
  siteId: SiteId;
  email: string;
  createdAt: string;
  updatedAt: string;
}
