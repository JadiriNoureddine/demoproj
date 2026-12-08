/**
 * Modèles de checklists d'inspection (définitions séparées de l'interface).
 *
 * Ces modèles sont des exemples de démonstration : ils ne constituent pas une liste
 * réglementaire universelle. Pour ajouter une checklist spécifique à un matériel,
 * ajoutez un modèle à CHECKLIST_TEMPLATES avec des identifiants de points stables.
 */
import type { ChecklistTemplate, EquipmentKind } from "@/types/equipment";

export const EXCAVATOR_TEMPLATE_ID = "pelle-hydraulique-v1";
export const GENERIC_EQUIPMENT_TEMPLATE_ID = "generique-materiel-v1";
export const GENERIC_ZONE_TEMPLATE_ID = "generique-zone-v1";

const excavator: ChecklistTemplate = {
  id: EXCAVATOR_TEMPLATE_ID,
  name: "Pelle hydraulique — 18 points (démo)",
  description: "Modèle de démonstration pour pelles hydrauliques. Ne remplace pas les vérifications réglementaires.",
  kinds: ["materiel"],
  compatibleTypes: ["Pelle hydraulique sur pneus", "Pelle hydraulique sur chenilles"],
  category: "Véhicules / Équipement mobile",
  checkpoints: [
    { id: "PH-01", label: "Accès, marchepieds et poignées en bon état" },
    { id: "PH-02", label: "Siège et ceinture de sécurité en bon état" },
    { id: "PH-03", label: "Visibilité, rétroviseurs et essuie-glaces" },
    { id: "PH-04", label: "Commandes et dispositifs de sécurité fonctionnels" },
    { id: "PH-05", label: "Absence de fuite apparente" },
    { id: "PH-06", label: "Protections et capots en place" },
    { id: "PH-07", label: "Avertisseur sonore et signalisation" },
    { id: "PH-08", label: "Documents et autorisations applicables à jour" },
    { id: "PH-09", label: "Extincteur prévu pour cet équipement accessible et en état", conditional: true },
    { id: "PH-10", label: "Trousse de secours exigée pour cet équipement disponible", conditional: true },
    { id: "PH-11", label: "Pneus, jantes et écrous en bon état" },
    { id: "PH-12", label: "Frein de service fonctionnel" },
    { id: "PH-13", label: "Frein de stationnement fonctionnel" },
    { id: "PH-14", label: "Flexibles, raccords et vérins hydrauliques en bon état" },
    { id: "PH-15", label: "Bras, godet, dents et axes en bon état" },
    { id: "PH-16", label: "Attache rapide et verrouillage de sécurité" },
    { id: "PH-17", label: "Protections contre retournement et chute d'objets", conditional: true },
    { id: "PH-18", label: "Stabilisateurs et équipements de levage selon utilisation", conditional: true },
  ],
};

const genericEquipment: ChecklistTemplate = {
  id: GENERIC_EQUIPMENT_TEMPLATE_ID,
  name: "Checklist générique matériel (démo)",
  description: "Contrôles visuels généraux pour tout matériel, en l'absence de modèle spécifique.",
  kinds: ["materiel"],
  category: "Véhicules / Équipement mobile",
  checkpoints: [
    { id: "GM-01", label: "État général et propreté du matériel" },
    { id: "GM-02", label: "Accès, marchepieds et poignées en bon état" },
    { id: "GM-03", label: "Commandes et arrêt d'urgence fonctionnels" },
    { id: "GM-04", label: "Absence de fuite apparente", category: "Environnement" },
    { id: "GM-05", label: "Protections et carters en place" },
    { id: "GM-06", label: "Signalisation sonore et lumineuse" },
    { id: "GM-07", label: "Documents et autorisations applicables à jour" },
    { id: "GM-08", label: "Extincteur prévu pour ce matériel accessible et en état", conditional: true },
    { id: "GM-09", label: "Installations électriques du matériel en bon état", conditional: true, category: "Installations électriques" },
    { id: "GM-10", label: "Équipements de levage selon utilisation", conditional: true },
  ],
};

const genericZone: ChecklistTemplate = {
  id: GENERIC_ZONE_TEMPLATE_ID,
  name: "Checklist générique zone (démo)",
  description: "Contrôles d'une zone de travail ou de stockage.",
  kinds: ["zone"],
  category: "Nettoyage / stockage",
  checkpoints: [
    { id: "GZ-01", label: "Balisage et délimitation de la zone" },
    { id: "GZ-02", label: "Circulations dégagées et éclairage suffisant" },
    { id: "GZ-03", label: "Stockage ordonné et stable" },
    { id: "GZ-04", label: "Rétentions et produits dangereux maîtrisés", category: "Environnement" },
    { id: "GZ-05", label: "Gestion et tri des déchets", category: "Environnement" },
    { id: "GZ-06", label: "Signalisation de sécurité et consignes affichées" },
    { id: "GZ-07", label: "Moyens de secours et extincteurs accessibles", conditional: true },
    { id: "GZ-08", label: "Installations électriques protégées", conditional: true, category: "Installations électriques" },
  ],
};

export const CHECKLIST_TEMPLATES: readonly ChecklistTemplate[] = [excavator, genericEquipment, genericZone];

export function findChecklistTemplate(id: string): ChecklistTemplate | undefined {
  return CHECKLIST_TEMPLATES.find((t) => t.id === id);
}

/** Un modèle est-il compatible avec la nature et le type du matériel ? */
export function isTemplateCompatible(template: ChecklistTemplate, kind: EquipmentKind, type: string): boolean {
  if (!template.kinds.includes(kind)) return false;
  return !template.compatibleTypes || template.compatibleTypes.includes(type);
}

export function compatibleTemplates(kind: EquipmentKind, type: string): ChecklistTemplate[] {
  return CHECKLIST_TEMPLATES.filter((t) => isTemplateCompatible(t, kind, type));
}

/** Modèle proposé par défaut : le plus spécifique compatible. */
export function defaultTemplateFor(kind: EquipmentKind, type: string): ChecklistTemplate | undefined {
  const list = compatibleTemplates(kind, type);
  return list.find((t) => t.compatibleTypes) ?? list[0];
}
