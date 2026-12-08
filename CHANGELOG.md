# Changelog

Toutes les évolutions notables de la démonstration GMC HSE sont consignées ici.
Le format s'inspire de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et le projet suit le
[versionnage sémantique](https://semver.org/lang/fr/).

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
