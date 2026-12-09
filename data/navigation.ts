import {
  Bell,
  Building2,
  CalendarRange,
  ClipboardList,
  FileText,
  HardHat,
  LayoutDashboard,
  QrCode,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  slug: string;
  label: string;
  icon: LucideIcon;
  /** Faux pour les modules affichant « Module à venir ». */
  implemented: boolean;
  /**
   * Page dédiée existante alors que le module n'est pas encore complet (« Bientôt » conservé) :
   * la page « Module à venir » générique n'est pas générée pour ce chemin.
   */
  hasRoute?: boolean;
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  { slug: "indicateurs", label: "Indicateurs clés HSE", icon: LayoutDashboard, implemented: true, description: "Tableau de bord : effectifs, accidents, TF, TG, inspections, documents et observations." },
  { slug: "observations", label: "Observations", icon: ClipboardList, implemented: true, description: "Remontées terrain, anomalies et bonnes pratiques." },
  { slug: "equipements", label: "Équipements et inspections", icon: HardHat, implemented: true, description: "Registre des équipements, vérifications périodiques et inspections." },
  { slug: "personnel", label: "Personnel et formations", icon: Users, implemented: true, description: "Habilitations, formations, échéances et justificatifs du personnel." },
  { slug: "bilan-mensuel", label: "Bilan mensuel", icon: CalendarRange, implemented: false, description: "Synthèse mensuelle des indicateurs et des actions HSE." },
  { slug: "rapports", label: "Rapports", icon: FileText, implemented: true, description: "Rapports HSE personnalisables : aperçu, impression PDF, Excel, CSV et historique." },
  { slug: "chantiers", label: "Chantiers & équipes", icon: Building2, implemented: true, description: "Annuaire des chantiers, collaborateurs affectés, destinataires et QR codes." },
  { slug: "acces-terrain", label: "Accès terrain", icon: QrCode, implemented: false, hasRoute: true, description: "Accès mobile des équipes terrain par QR code." },
  { slug: "notifications", label: "Notifications", icon: Bell, implemented: false, description: "Alertes d'échéance et notifications des responsables." },
];

export function findNavItem(slug: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => item.slug === slug);
}
