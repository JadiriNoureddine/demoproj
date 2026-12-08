# Changelog

Toutes les évolutions notables de la démonstration GMC HSE sont consignées ici.
Le format s'inspire de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et le projet suit le
[versionnage sémantique](https://semver.org/lang/fr/).

## [1.2.0] — 2026-12-08

### Ajouté

- **Module « Personnel et formations »**, activé dans la barre latérale (`/personnel`).
  - Recherche par chantier et texte (nom, CIN, fonction, entreprise), insensible à la casse et aux
    accents ; bouton « Actualiser » qui relit les données enregistrées sans rien effacer.
  - Matrice défilante (horizontalement et verticalement) avec colonne « Nom & prénom » et en-tête fixes :
    4 colonnes d'identité et les 24 rubriques de formation, dans l'ordre de référence et avec des
    identifiants stables. « Formation équipement mobile » et « Équipements mobiles » restent distinctes.
  - Case de statut : pastille, statut calculé, échéance éventuelle et nombre de justificatifs.
  - Fenêtre de rubrique : état (À renseigner, Non concerné, Manquant, OK sans échéance, Formation avec
    échéance), une seule date — l'échéance —, statut recalculé immédiatement, commentaire et justificatifs.
  - Justificatifs multiples (PDF, JPEG, PNG, WebP, 8 Mo) stockés dans IndexedDB : ajout, aperçu,
    téléchargement, retrait avec confirmation ; fichier introuvable signalé.
  - Ajout et modification des fiches ; CIN unique parmi les fiches actives (comparaison normalisée) ;
    24 rubriques initialisées « À renseigner ».
  - Fiche détaillée avec synthèse des 24 rubriques et actions Modifier, Consulter les formations,
    Déplacer vers la corbeille, Fermer.
  - Corbeille du personnel : suppression réversible, restauration avec l'identifiant, les rubriques et les
    justificatifs d'origine ; conflit de CIN géré sans écrasement.
  - 14 personnes fictives (CIN DEMO001…) sur les 3 chantiers, illustrant les 7 statuts affichés, et un
    justificatif PDF fictif.
- Sélecteur de responsable commun aux observations, actions correctives et inspections : il ajoute le
  personnel actif du chantier aux responsables existants et enregistre un `responsibleId` facultatif.
- Tests : statuts des formations (seuils de 0 et 10 jours, changement d'heure), ordre des rubriques,
  recherche, CIN, justificatifs (y compris échec d'enregistrement), corbeille, migration v1.1 → v1.2 et
  affectations historiques.

### Modifié

- Calcul des échéances partagé (`lib/expiration.ts`) entre les documents des matériels et les formations.
- « Restaurer les données de démonstration » ne modifie plus que les observations, matériels, documents
  et inspections ; le personnel est conservé.

### Compatibilité

- Migration unique et non destructive (schéma 3) : les observations, matériels, documents, inspections et
  fichiers IndexedDB existants sont conservés à l'identique.
- `responsibleId` est facultatif : les observations et inspections existantes restent lisibles telles
  quelles, et le nom enregistré reste celui affiché, même si la personne est renommée ou supprimée.

## [1.1.0] — 2026-12-08

### Ajouté

- **Module « Équipements et inspections »**, activé dans la barre latérale (`/equipements`).
  - Planning des matériels et zones : tableau défilant horizontalement avec première colonne fixe,
    7 documents par matériel, prochaine inspection et fréquence, retards signalés en rouge.
  - Statut des documents calculé en jours calendaires (vert, orange sous 10 jours, rouge, gris), avec
    légende et filtre « Documents ».
  - Gestion des documents : applicabilité, référence, dates, option « Sans échéance », notes et pièce
    jointe PDF ou image stockée dans IndexedDB (consulter, télécharger, remplacer, retirer).
  - Création, modification, archivage et restauration des matériels et zones. La suppression définitive
    n'est possible que pour un matériel sans historique.
  - Inspection : checklist de démonstration de 18 points pour pelle hydraulique, checklists génériques
    pour les autres matériels et pour les zones, champs d'anomalie dynamiques, compteur de progression
    et validations complètes.
  - Onglet « Inspections réalisées » : historique filtrable, fiche détaillée et rapport imprimable.
- **Intégration avec les observations** : chaque point non conforme crée automatiquement une observation
  « à corriger » liée au matériel et à l'inspection. L'enregistrement est atomique et idempotent (aucun
  doublon après un rechargement ou une nouvelle tentative).
- Compteur d'anomalies non résolues par matériel, calculé à partir des observations liées et
  consultable dans une fenêtre dédiée.
- Fiche, tableau, export CSV et rapport imprimé d'une observation : affichage de la source (inspection
  et équipement).
- Données de démonstration : 6 matériels ou zones, dont la pelle hydraulique PE520 (XCMG, châssis 00043),
  des documents illustrant chaque statut, et une inspection avec 2 observations liées.
- Tests automatisés (Vitest) : calcul des échéances, planning, génération des observations, idempotence,
  compatibilité et migration des données v1.0.0.
- Numéro de version affiché dans la barre latérale.

### Modifié

- Couche de stockage commune (`lib/storage`) : collections LocalStorage, écritures multi-clés « tout ou
  rien », validation des données relues, initialisation et migrations exécutées une seule fois.
- « Restaurer les données de démonstration » réinitialise désormais l'ensemble des modules pour garder
  des liens cohérents.
- Une photo n'est supprimée d'IndexedDB que lorsqu'elle n'est plus référencée par aucun enregistrement
  (l'historique des inspections est préservé).
- Une modification d'observation conserve son lien vers l'inspection d'origine.

### Compatibilité

- Clé LocalStorage des observations et base IndexedDB inchangées. Les observations v1.0.0 sont conservées
  à l'identique ; le champ `source` est facultatif.
- Aucune donnée existante n'est effacée par la migration.

## [1.0.0] — 2026-12-08

### Ajouté

- Première version de la démonstration : module « Observations » (liste, filtres, recherche, export CSV,
  création et modification avec photo, fiche détaillée, actions correctives, clôture, suppression,
  rapport imprimable), persistance LocalStorage et IndexedDB, 15 observations de démonstration.
