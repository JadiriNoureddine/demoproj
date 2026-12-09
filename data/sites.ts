/**
 * Chantiers prédéfinis de démonstration (v1.4.0). Leurs identifiants sont stables : ils sont
 * identiques dans chaque navigateur, ce qui permet à un QR code imprimé d'ouvrir le bon
 * chantier sur un autre appareil. Les noms enregistrés par les versions 1.0 à 1.3 restent
 * des alias permanents de ces identifiants (aucune donnée existante n'est réécrite).
 */
export const SITE_IDS = {
  boujmil: "site-001",
  nord: "site-002",
  sud: "site-003",
} as const;

export const PREDEFINED_SITES = [
  { id: SITE_IDS.boujmil, name: "Parc Éolien de Boujmil", location: "Boujmil", description: "Parc éolien — chantier de démonstration." },
  { id: SITE_IDS.nord, name: "Chantier Nord – Démo", location: "Zone nord (fictive)", description: "Chantier fictif de démonstration." },
  { id: SITE_IDS.sud, name: "Chantier Sud – Démo", location: "Zone sud (fictive)", description: "Chantier fictif de démonstration." },
] as const;

/** Nom enregistré avant v1.4.0 → identifiant stable. */
export const LEGACY_SITE_ALIASES: Readonly<Record<string, string>> = Object.fromEntries(PREDEFINED_SITES.map((s) => [s.name, s.id]));
