# Changelog

Toutes les évolutions notables de la démonstration GMC HSE sont consignées ici.
Le format s'inspire de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et le projet suit le
[versionnage sémantique](https://semver.org/lang/fr/).

## [1.5.0] — 2026-12-09

### Ajouté

- **Module « Rapports »** (`/rapports`), activé dans la barre latérale : six types de rapports (global HSE,
  observations, inspections, équipements, personnel et formations, anomalies), configuration (chantier,
  archivés compris ; période ; titre ; auteur ; sections compatibles), aperçu A4 avec page de garde,
  résumé exécutif déterministe, indicateurs, graphiques, tableaux et photos avant / après.
- Indicateurs calculés avec les fonctions du tableau de bord ; taux de clôture des anomalies ; N/D sur
  dénominateur nul ; bilans mensuels limités aux mois calendaires complets (mois partiels signalés) ;
  sections « situation à la date de génération » pour les documents et les formations.
- Impression et PDF via la boîte de dialogue du navigateur (A4, page de garde isolée, en-têtes de
  tableaux répétés, pied de page et numérotation des pages sous Chrome / Edge).
- Export **Excel** réel (`.xlsx`, ExcelJS chargé à la demande) et export **CSV** (UTF-8 BOM, `;`), tous
  deux protégés contre l'injection de formules.
- **Historique des rapports** : instantanés immuables dans la base IndexedDB `gmc-hse-reports`, avec copie
  des photos ; recherche, filtre, consultation, exports, suppression avec confirmation.
- Tests : configuration, filtres, parité des indicateurs avec le tableau de bord, mois partiels, données
  manquantes, absence de CIN, exports CSV et XLSX (relus avec ExcelJS), enregistrement, doublons,
  immuabilité des instantanés et des photos.

### Modifié

- `csvCell` (export CSV des observations) est exporté pour être réutilisé par les rapports.

### Migration

- Aucune migration LocalStorage : les données existantes ne sont ni lues autrement ni réécrites. La base
  IndexedDB `gmc-hse-reports` est créée au premier enregistrement d'un rapport.

## [1.4.0] — 2026-12-09

### Ajouté

- **Module « Chantiers & équipes »** (`/chantiers`), activé dans la barre latérale : cartes par chantier
  (statut, localisation, observations, collaborateurs, destinataires et personnel rattaché, tous calculés),
  création, gestion en trois onglets (Informations, Collaborateurs, Destinataires), QR chantier,
  suppression ou archivage, section « Chantiers archivés » avec restauration.
- **Annuaire central des chantiers** (`ConstructionSite`, `SiteMember`, `SiteRecipient`) à identifiants
  stables, partagé par tous les modules ; les chantiers inactifs ou archivés sont refusés pour les nouveaux
  enregistrements et conservés dans les filtres et l'historique.
- **QR code chantier** généré localement (`qrcode`) : affiche imprimable, lien basé sur l'origine courante
  et le seul identifiant du chantier, copie avec repli, partage facultatif, téléchargement PNG.
- **Accès terrain** (`/acces-terrain?site=…`) : ouvre le formulaire « Nouvelle observation » avec le
  chantier verrouillé ; erreurs en français (lien sans chantier, inconnu, archivé, inactif) et avertissement
  sur l'absence de synchronisation entre appareils.
- Destinataires enregistrés pour de futures notifications (aucun envoi réel, adresses `example.com`).
- Tests : gestion des chantiers, références partagées et alias, compteurs, archivage / suppression /
  restauration, collaborateurs, destinataires, rattachement, résolution du lien terrain, lien et lecture
  réelle du QR code (décodage du PNG), migration v1.3.0 → v1.4.0.

### Modifié

- Les sélecteurs de chantier de tous les modules lisent l'annuaire ; le tableau de bord ne compte que les
  chantiers actifs (plus ceux ayant un bilan sur le mois) lorsqu'aucun chantier n'est filtré.
- La liste figée `SITES` de `data/config.ts` est remplacée par l'annuaire.

### Migration

- Schéma 5 : trois nouvelles clés LocalStorage écrites une seule fois si absentes. Les données existantes
  (observations, matériels, inspections, personnel, bilans, IndexedDB) ne sont pas réécrites : les anciens
  noms de chantier restent des alias des identifiants stables ; une référence inconnue devient un chantier
  inactif à compléter.

## [1.3.0] — 2026-12-09

### Ajouté

- **Module « Indicateurs clés HSE »** (`/indicateurs`), activé dans la barre latérale et devenu la page
  d'accueil. Tous les indicateurs sont calculés à partir des données enregistrées des autres modules.
  - Filtres chantier et dates « Du / au » (inclusifs, début ≤ fin vérifié) pour les observations et les
    inspections ; sélecteurs « Année » (graphiques) et « Période » (cartes du bilan).
  - Effectif moyen et heures travaillées du mois, avec la couverture des bilans (« 2 / 3 bilans mensuels
    renseignés… ») et le signalement des totaux partiels.
  - Accidents et incidents : 5 compteurs, taux de fréquence interne et taux de gravité (conventions de
    démonstration documentées), calculés uniquement pour une période complète avec des heures > 0.
  - Graphiques Recharts en 3 onglets (Accidents, Effectifs et heures, Inspections) avec légende,
    info-bulle, unités, état vide et tableau « Voir les valeurs » ; les valeurs manquantes ne sont pas
    tracées à zéro.
  - Inspections : « Échéances de la période réalisées » et « Contrôles conformes » (« Non applicable »
    exclu).
  - Documents des équipements : statuts actuels des matériels actifs (4 catégories).
  - Statistiques d'observations par domaine et anomalies détectées en inspection (graphique par état,
    tableau ouvrant la fiche de l'observation, nombre à résoudre mis à jour en direct).
  - Panneau « Comprendre les indicateurs ».
- **Bilans mensuels** (`MonthlyReport`) : modèle partagé, stockage LocalStorage, unicité chantier / mois,
  validation, et bilans fictifs de démonstration (dont un bilan absent et une valeur non renseignée).
- **Échéances d'inspection** (`InspectionOccurrence`) : chaque date prévue est enregistrée et reliée
  explicitement à l'inspection qui la réalise (`scheduledOccurrenceId`, facultatif).
- Tests des calculs (TF, TG, heures nulles, périodes incomplètes, zéros saisis, « Non applicable » exclu,
  échéances sans historique inventé, documents, domaines, anomalies) et de la migration v1.2.0 → v1.3.0.

### Modifié

- La page d'accueil redirige vers `/indicateurs` (au lieu de `/observations`).
- Enregistrer, modifier, archiver, restaurer ou supprimer un matériel, ou enregistrer une inspection, met
  à jour les échéances dans la même opération atomique.

### Migration

- Schéma 4, une seule fois et sans rien effacer : pour un navigateur existant, seule l'échéance courante
  de chaque matériel actif est enregistrée (aucun historique reconstitué) et des bilans mensuels fictifs
  sont ajoutés si la clé est absente. Le module Personnel et formations n'est pas modifié.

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
