# GMC HSE – Observations, équipements, personnel et formations (démonstration)

Version **1.5.0** — voir le [CHANGELOG](CHANGELOG.md).

Application web de démonstration pour **GMC (La Générale des Mines et Carrières)** : gestion des
observations HSE (Santé, Sécurité, Environnement) sur chantier. Elle sert à présenter le produit :
ce n'est pas un système de production. Les données sont **fictives** et restent dans le navigateur.

Six modules sont implémentés : **Indicateurs clés HSE** (v1.3.0, page d'accueil), **Observations**
(v1.0.0), **Équipements et inspections** (v1.1.0), **Personnel et formations** (v1.2.0),
**Chantiers & équipes** (v1.4.0), avec une page d'accès terrain ouverte par QR code, et **Rapports**
(v1.5.0).
Les autres entrées du menu affichent « Module à venir ».

## Fonctionnalités

### Rapports (v1.5.0)

Page `/rapports` : « Transformer les données du terrain en décisions. » Les rapports sont produits dans le
navigateur à partir des données déjà enregistrées par les autres modules : aucun jeu de données propre,
aucune valeur codée en dur, aucun service externe.

- **Six types** : rapport global HSE, observations, inspections, équipements (documents réglementaires),
  personnel et formations, anomalies et actions correctives.
- **Configuration** : chantier (« Tous les chantiers » ou un chantier, archivés compris pour les rapports
  historiques), période (par défaut du 1er du mois à aujourd'hui, début ≤ fin vérifié), titre personnalisé,
  « Préparé par » (« Service HSE » par défaut) et sections. Seules les sections compatibles avec le type
  sont proposées ; au moins une section de contenu est requise (page de garde et photos ne suffisent pas).
  Les photos ne sont jamais incluses par défaut.
- **Sections** : page de garde, résumé exécutif, indicateurs clés HSE, observations et bonnes pratiques,
  inspections et conformité, documents des équipements, personnel et formations, anomalies et actions
  correctives, photos avant / après (24 observations au plus).
- **Aperçu A4** avec tableaux, graphiques (Recharts) et numérotation des sections ; barre d'outils :
  Imprimer, Enregistrer en PDF, Télécharger Excel, Exporter CSV, Enregistrer dans l'historique.
- **Historique** : recherche, filtre par type, consultation, impression, exports et suppression avec
  confirmation. Supprimer un rapport ne supprime aucune donnée source.

#### Conventions de calcul (`hse-kpi-2026.1`)

- Les formules sont **celles du tableau de bord** (fonctions réutilisées) : filtres par chantier et par
  date (bornes incluses), taux de conformité = conformes / (conformes + non conformes), N/A exclus ;
  échéances réalisées ; TF et TG.
- **Taux de clôture** = anomalies clôturées / anomalies × 100 (bonnes pratiques exclues).
- Un dénominateur nul donne **N/D** ; une donnée manquante est affichée « À renseigner », jamais 0.
- **Bilans mensuels** : seuls les **mois calendaires complets** de la période sont retenus ; les mois
  partiels sont exclus et signalés (aucun prorata). Les totaux de la période sont la somme des mois retenus,
  l'effectif moyen est la moyenne des effectifs mensuels, et TF / TG sont recalculés sur les sommes,
  uniquement si tous les bilans attendus sont complets.
- Documents des équipements et formations : **situation à la date de génération** (l'historique des
  statuts n'est pas conservé), indiquée en toutes lettres dans le rapport.
- Le résumé exécutif est rédigé de façon **déterministe** à partir des chiffres : aucune cause, conclusion
  ou recommandation inventée, aucune IA.
- Personnel : les fiches supprimées sont exclues ; **aucun CIN**, aucun justificatif, aucun certificat
  médical n'est exporté.

#### Instantanés et historique

« Enregistrer dans l'historique » fige le document : l'instantané contient uniquement des valeurs et des
libellés (pas de référence vers les données vivantes). Clôturer une anomalie, renommer un chantier ou
supprimer une personne ne modifie donc pas un rapport enregistré ; les exports d'un rapport enregistré
utilisent l'instantané. Les instantanés sont stockés dans une base IndexedDB dédiée, **`gmc-hse-reports`**
(magasins `snapshots` et `images`), distincte de `gmc-hse-demo` qui n'est pas modifiée. Les photos
importées sont **recopiées** (réduites à 1 600 px si elles sont volumineuses) et appartiennent au rapport ;
une photo introuvable est affichée « Photo non disponible ». L'enregistrement est atomique et un même
rapport n'est jamais enregistré deux fois. Rien n'est écrit dans LocalStorage.

#### Impression, PDF et exports

- **Imprimer / Enregistrer en PDF** ouvrent la boîte de dialogue d'impression du navigateur (choisir
  « Enregistrer au format PDF ») : aucun fichier n'est téléchargé automatiquement. La feuille d'impression
  masque l'application, utilise le format A4, place la page de garde seule sur sa page et répète les
  en-têtes de tableaux. Le pied de page « GMC · Service HSE · référence » et la **numérotation « Page n /
  N »** utilisent les marges de page CSS (`@page`), prises en charge par Chrome et Edge ; les autres
  navigateurs peuvent ne pas les afficher (le pied de fin de document reste présent).
- **Excel** : vrai classeur `.xlsx` généré avec ExcelJS, chargé uniquement au clic (feuilles Synthèse,
  Indicateurs HSE et une feuille par tableau ; en-têtes figés, filtres, nombres, pourcentages et dates
  typés). Nom : `GMC-HSE-Rapport-global-HSE-2026-12.xlsx`.
- **CSV** : un tableau au choix, UTF-8 avec BOM, séparateur `;`, nombres à virgule décimale. Nom :
  `GMC-HSE-Observations-2026-12.csv` (ou `…-2026-10-01_2026-12-09.csv` sur plusieurs mois).
- Les exports neutralisent les valeurs pouvant être interprétées comme des formules (`=`, `+`, `-`, `@`).
- Non implémenté : génération planifiée, envoi par e-mail, signature électronique, circuit d'approbation,
  stockage externe, synchronisation entre appareils. Le rapport ne vaut pas conformité réglementaire.

### Chantiers & équipes (v1.4.0)

Page `/chantiers` : « Les bons responsables, sur le bon chantier. » Une carte par chantier (deux colonnes
sur ordinateur, une sur mobile) avec le statut, la localisation, et des compteurs **calculés** à partir des
données enregistrées (observations, collaborateurs affectés, destinataires, personnel rattaché) : aucun
total n'est écrit en dur ni stocké.

- **Annuaire central des chantiers** (`ConstructionSite`) partagé par tous les modules : observations,
  matériels, inspections, personnel, bilans mensuels, échéances, filtres et tableau de bord. Chaque
  enregistrement référence un **identifiant stable** (`site-001`…) : renommer un chantier ne casse aucun lien.
- **Créer un chantier** : nom et localisation obligatoires, description, statut Actif / Inactif. La saisie
  est nettoyée et deux chantiers non archivés ne peuvent pas porter le même nom (casse, accents et espaces
  ignorés).
- **Gérer — [Nom]** en trois onglets :
  - *Informations* : modification du chantier. Un chantier **inactif** n'accepte plus de nouvelle
    affectation ni de nouvelle observation (les enregistrements existants restent modifiables).
  - *Collaborateurs* : affectation de personnes du module Personnel avec un rôle (Responsable HSE, Chef de
    chantier, Responsable maintenance, Agent terrain, Collaborateur). Pas de doublon, rôle modifiable,
    retrait confirmé qui ne supprime jamais la personne. Le nombre de collaborateurs est distinct du
    personnel rattaché au chantier.
  - *Destinataires* : adresses e-mail validées, sans doublon par chantier (casse ignorée). Les adresses de
    démonstration utilisent `example.com`. **Aucun e-mail n'est envoyé.**
- **QR chantier** : affiche « HSE · Observer pour agir » imprimable, QR code généré localement (bibliothèque
  `qrcode`, aucune API externe) contenant `origine courante + /acces-terrain?site=<identifiant>`. Le lien ne
  contient que l'identifiant du chantier (aucune donnée personnelle) et le domaine n'est pas écrit en dur.
  Actions : copier le lien (repli si le presse-papiers est refusé), partager (si le navigateur le permet),
  télécharger le PNG, imprimer l'affiche.
- **Supprimer** : si le chantier est lié à des données (observations, matériels, inspections, personnel,
  collaborateurs, destinataires, bilans mensuels, échéances), il est **archivé** au lieu d'être supprimé ;
  sinon il est supprimé après confirmation. Aucune suppression en cascade. Les chantiers archivés
  disparaissent des listes de nouveaux enregistrements mais restent dans les filtres et l'historique
  (libellé « archivé ») ; la section « Chantiers archivés » permet de les restaurer avec le même
  identifiant, en proposant un autre nom en cas de conflit.

#### Accès terrain (`/acces-terrain?site=…`)

Page ouverte par le QR code : elle vérifie que le chantier existe, n'est pas archivé et est actif, puis
ouvre le formulaire « Nouvelle observation » existant avec le chantier présélectionné et verrouillé. Des
messages en français couvrent les cas « lien sans chantier », « chantier introuvable », « archivé » et
« inactif » ; un identifiant inconnu n'est jamais créé automatiquement.

**Limites (démonstration)** : le QR code n'est **pas** un contrôle d'accès (aucune authentification). Les
données restent dans le navigateur de l'appareil qui scanne : une observation saisie sur un téléphone
n'apparaît pas sur l'ordinateur du responsable, il n'y a **aucune synchronisation entre appareils**. Les
identifiants des chantiers prédéfinis étant identiques partout, le QR d'un chantier prédéfini ouvre le bon
chantier sur n'importe quel appareil ; un chantier créé dans un navigateur est inconnu des autres
(message « chantier introuvable »).

### Indicateurs clés HSE (v1.3.0)

Tableau de bord central (`/indicateurs`, page d'accueil). Tous les chiffres sont recalculés à partir des
données enregistrées des autres modules : aucun compteur n'est saisi ou dupliqué, et les mises à jour
(nouvelle observation, inspection enregistrée, anomalie clôturée) apparaissent immédiatement.

- **Filtres** : chantier (« Tous les chantiers » par défaut) et dates « Du / au » (jours calendaires,
  bornes incluses, début ≤ fin vérifié). Les dates filtrent les observations (date du constat) et les
  inspections réalisées (date d'inspection). Les statuts de documents restent ceux du jour.
- **Bilans mensuels** : sélecteur « Période » (AAAA-MM) pour les cartes du bilan (effectif moyen, heures
  travaillées, accidents et taux) et sélecteur « Année » pour les graphiques mensuels. L'effectif provient
  des bilans mensuels, pas du nombre de fiches du personnel.
- **Accidents et incidents** : incidents, accidents sans arrêt, avec arrêt non mortels, mortels, journées
  perdues, taux de fréquence interne et taux de gravité.
- **Graphiques** (Recharts), en 3 onglets : Accidents (événements, journées perdues, TF, TG), Effectifs et
  heures, Inspections (échéances prévues / réalisées, taux de conformité). Chaque graphique a une légende,
  une info-bulle, des unités, un état vide et un tableau « Voir les valeurs ».
- **Inspections** : « Échéances de la période réalisées » et « Contrôles conformes ».
- **Documents des équipements** : statuts actuels des 7 documents de chaque matériel actif (archivés
  exclus), calculés avec la même fonction que le module Équipements.
- **Observations** : total, répartition SOR · Sécurité / EOR · Environnement (et Santé lorsqu'il y en a),
  anomalies et bonnes pratiques ; la somme des domaines est égale au total.
- **Anomalies détectées en inspection** : nombre à résoudre, graphique par état et tableau (matériel,
  anomalie, responsable, échéance, état). Une ligne ouvre la fiche de l'observation existante. Un matériel
  archivé ou supprimé est signalé ; ses informations d'origine restent affichées.
- Panneau repliable « Comprendre les indicateurs » reprenant les définitions ci-dessous.

#### Définitions et conventions de démonstration

| Indicateur | Calcul |
| --- | --- |
| Taux de fréquence interne (TF) | (accidents avec arrêt non mortels + accidents mortels) × 1 000 000 / heures travaillées |
| Taux de gravité (TG) | journées perdues × 1 000 / heures travaillées |
| Échéances réalisées | échéances enregistrées réalisées / échéances enregistrées échues ou réalisées de la période |
| Contrôles conformes | conformes / (conformes + non conformes) ; « Non applicable » exclu |

- TF et TG sont des **conventions internes de démonstration**, à valider par l'entreprise. Ils ne sont
  calculés que pour une période **complète** (un bilan pour chaque chantier sélectionné, toutes valeurs
  renseignées) avec des heures > 0 ; sinon « N/D ». Pour plusieurs chantiers, numérateurs et dénominateurs
  sont additionnés : on ne fait jamais la moyenne de taux. L'arrondi n'intervient qu'à l'affichage.
- **Valeur manquante ≠ zéro** : une valeur non saisie s'affiche « À renseigner » et n'est jamais tracée à
  zéro ; un zéro saisi s'affiche « 0 ». Un total auquel il manque un chantier ou une valeur est signalé
  « partiel » et n'est pas tracé (il figure dans « Voir les valeurs »).
- **Échéances** : chaque date d'inspection prévue est enregistrée (`InspectionOccurrence`) et l'inspection
  qui la réalise y est reliée explicitement (`scheduledOccurrenceId`). Chaque échéance compte une fois ;
  une inspection sans échéance ouverte (hors planning) n'est pas comptée ; les échéances annulées
  (matériel archivé) et futures non réalisées sont exclues. Sans échéance enregistrée : « N/D ». Aucun
  historique antérieur à la v1.3.0 n'est reconstitué : les mois sans historique restent vides.
- **Contrôles conformes** : calculés sur les résultats enregistrés des inspections. Clôturer l'anomalie
  ensuite ne modifie pas ce résultat historique.
- **État des anomalies** : « À valider » (correction déclarée en attente de validation) est regroupé avec
  « En cours ».
- Ces indicateurs ne constituent ni une certification officielle ni une déclaration réglementaire.

#### Bilans mensuels (`MonthlyReport`)

Modèle partagé, prévu pour le futur module « Bilan mensuel » (non implémenté) : `id`, `siteId`, `year`,
`month`, `averageWorkforce`, `workedHours`, `incidents`, `accidentsWithoutLostTime`,
`nonFatalLostTimeAccidents`, `fatalAccidents`, `lostDays` (nombre ou `null` si non renseigné),
`createdAt`, `updatedAt`. Un seul bilan par chantier et par mois (`lib/monthly-reports.ts`). Des bilans
fictifs des 6 mois précédant la première initialisation sont ajoutés une fois ; ils incluent un bilan
absent et une valeur non renseignée pour illustrer les périodes incomplètes.

- Liste des observations (tableau sur ordinateur et tablette, cartes sur mobile) avec compteur de résultats
- Recherche par description, référence, chantier et zone (sans tenir compte des accents ni de la casse)
- Filtres : chantier, période (du / au), statut et type d'observation, avec réinitialisation
- Export CSV des observations filtrées (séparateur `;`, UTF-8 avec BOM, pour Excel en français)
- Création et modification via une grande fenêtre modale, avec messages de validation en français
  - **Observation à corriger** : état, situation, entreprise concernée, priorité, responsable, clôture prévue
  - **Bonne pratique** : les champs liés à l'action corrective sont masqués
- Photo du constat : prise de vue avec l'appareil photo (mobile) ou choix dans la galerie, au format
  JPEG, PNG ou WebP, 8 Mo maximum, avec aperçu
- Fiche détaillée : toutes les informations, panneaux photo « Avant / constat » et « Après / correction »
- Suivi des actions correctives : affectation, priorité, statut, description de la correction,
  photo de correction, date de clôture effective et clôture
- Suppression après confirmation (les photos associées sont aussi supprimées)
- Rapport imprimable (ou enregistrable en PDF depuis la boîte d'impression du navigateur), sans la navigation
- Notifications de succès et d'erreur, états vides, indicateur « Version de démonstration »
- Bouton « Restaurer les données de démonstration » (en bas de la page Observations)

### Module Équipements et inspections (v1.1.0)

- Planning des matériels et zones : tableau défilant horizontalement, première colonne fixe, avec les
  7 documents (assurance, carte grise, visite technique, contrôle réglementaire, vignette, autorisation de
  circulation, chronotachygraphe), la prochaine inspection et la fréquence
- Statut des documents calculé en jours calendaires : vert (valide à plus de 10 jours, ou sans échéance),
  orange (échéance dans 0 à 10 jours), rouge (expiré ou manquant), gris (non applicable ou à renseigner).
  Aucune date n'est inventée
- Fenêtre de gestion des documents : applicabilité, référence, dates d'émission et d'expiration, option
  « Sans échéance », notes, pièce jointe PDF ou image (consulter, télécharger, remplacer, retirer)
- Filtres par chantier (« Tous mes chantiers ») et par statut de documents (« Tous les documents »)
- Création et modification des matériels et zones ; le fabricant et le numéro de châssis sont facultatifs
  pour une zone. La fréquence est ajustable et la checklist doit être compatible avec le type de matériel
- Un matériel qui a un historique (inspections ou observations liées) est **archivé** au lieu d'être
  supprimé, et peut être restauré
- Formulaire d'inspection : checklist de 18 points pour pelle hydraulique, aucun résultat présélectionné,
  champs d'anomalie (description, domaine, priorité, photo) affichés dès qu'un point est « Non conforme »,
  compteur « n / 18 contrôles renseignés » et validations en français
- **Intégration avec les observations** : à l'enregistrement, une observation « à corriger » est créée
  pour chaque point non conforme, avec le modèle, le stockage et l'affichage existants. Le lien vers
  l'inspection et le matériel est affiché dans la fiche de l'observation
- Compteur d'anomalies non résolues par matériel, calculé à partir des observations liées : clôturer une
  observation met le compteur à jour
- Onglet « Inspections réalisées » : historique filtrable par chantier, équipement et période, fiche
  détaillée avec photos et statut actuel des observations liées, rapport imprimable
- Planning : après une inspection, prochaine date = date d'inspection + fréquence (par exemple 02/10/2026
  + 10 jours = 12/10/2026). Les retards sont signalés en rouge. Ce planning est indicatif et ne certifie
  pas la conformité réglementaire

### Module Personnel et formations (v1.2.0)

- Recherche par chantier et texte libre (nom, CIN, fonction, entreprise), insensible à la casse et aux
  accents. « Actualiser » relit les données enregistrées sans rien effacer
- Matrice personnel × **24 rubriques** de formation et d'habilitation, dans l'ordre de référence
  (`data/training-categories.ts`, identifiants stables). Elle défile horizontalement et verticalement dans
  son propre cadre ; la colonne « Nom & prénom » et l'en-tête restent visibles
- Chaque case affiche une pastille, le statut calculé, l'échéance éventuelle et le nombre de justificatifs
  (ou « Aucun justificatif », indépendamment du statut d'échéance)
- **Une seule date par rubrique : l'échéance.** États saisissables : À renseigner, Non concerné, Manquant,
  OK sans échéance, Formation avec échéance (échéance obligatoire). Statuts affichés, calculés en jours
  calendaires : Valide (plus de 10 jours), Échéance proche (0 à 10 jours), Expiré, Manquant,
  OK sans échéance, Non concerné, À renseigner
- Plusieurs justificatifs par rubrique (PDF, JPEG, PNG, WebP, 8 Mo maximum) : ajout, aperçu,
  téléchargement et retrait avec confirmation. Les fichiers sont des blobs IndexedDB ; un fichier
  introuvable est signalé
- Ajout et modification d'une personne (Nom, Prénom, CIN, Fonction, Entreprise, Chantier). La CIN est
  unique parmi les fiches actives (comparaison normalisée) et l'identifiant interne en est indépendant.
  Une nouvelle personne a ses 24 rubriques « À renseigner » : personne n'est déclaré formé ou apte d'office
- Fiche détaillée : identité, synthèse des 24 rubriques (valides, échéances proches, expirées ou
  manquantes, non concernées ou à renseigner), accès à chaque rubrique, Modifier, Consulter les formations,
  Déplacer vers la corbeille
- **Corbeille** : suppression réversible (`deletedAt`). La fiche, ses 24 rubriques, ses échéances et ses
  justificatifs sont conservés et restaurés avec le même identifiant. Si la CIN a été reprise par une fiche
  active, la restauration est refusée sans rien écraser et une nouvelle CIN est demandée
- **Intégration** : les sélecteurs de responsable (nouvelle observation, action corrective, inspection)
  proposent, en plus des responsables existants, le personnel actif du chantier concerné. Le nom est
  enregistré tel quel avec un `responsibleId` facultatif : renommer ou supprimer une personne ne modifie
  pas l'historique. Le statut des formations ne bloque aucune action existante
- Ces statuts sont un **suivi administratif de démonstration** : ils ne certifient ni l'aptitude médicale,
  ni la compétence, ni la conformité réglementaire

## Stack technique

| Élément | Choix |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript strict |
| Styles | Tailwind CSS 4, composants dans le style shadcn/ui (primitives Radix UI) |
| Graphiques | Recharts |
| Export Excel | ExcelJS (chargé à la demande, module Rapports) |
| Icônes | Lucide React |
| Notifications | Sonner |
| Données | LocalStorage (données structurées) et IndexedDB (photos et pièces jointes) |
| Tests | Vitest (fake-indexeddb pour l'historique des rapports) |

L'application ne dépend d'aucune base de données externe, d'aucun service d'authentification ni d'aucune
variable d'environnement.

## Architecture

```
app/
  layout.tsx                 Gabarit global : barre latérale, en-tête, notifications
  page.tsx                   Redirige vers /indicateurs
  indicateurs/page.tsx       Indicateurs clés HSE (tableau de bord)
  observations/page.tsx      Module Observations
  equipements/page.tsx       Module Équipements et inspections
  personnel/page.tsx         Module Personnel et formations
  chantiers/page.tsx         Module Chantiers & équipes
  rapports/page.tsx          Module Rapports
  acces-terrain/page.tsx     Page d'accès terrain ouverte par le QR code
  [module]/page.tsx          Modules « à venir » (générés statiquement)
components/
  layout/                    Barre latérale, menu mobile, en-tête, logo provisoire
  observations/              Vue, filtres, tableau, formulaire, fiche détaillée,
                             correction, clôture, envoi de photo, étiquettes de statut, rapport imprimable
  equipment/                 EquipmentPage, EquipmentTable, EquipmentFormDialog, EquipmentDocumentDialog,
                             DocumentStatusCard, InspectionFormDialog, InspectionCheckpoint,
                             InspectionProgress, InspectionHistory, InspectionDetailsDialog…
  personnel/                 PersonnelPage, PersonnelFilters, PersonnelMatrix, PersonnelForm,
                             PersonnelDetailsModal, TrainingStatusCard, TrainingDetailsModal,
                             PersonnelRecycleBin, AttachmentManager, ResponsibleSelect (partagé)
  sites/                     SitesPage, SiteCard, CreateSiteDialog, SiteManagementModal (onglets),
                             SiteQrCodeModal, SiteQrPoster, ArchivedSitesSection, SiteSelect, SiteName
  field/                     FieldObservationPage (accès terrain)
  reports/                   ReportsPage, configuration, aperçu, document A4 (page de garde, indicateurs,
                             tableaux, graphiques, photos), impression, historique, choix du CSV
  ui/                        Composants de base (Button, Input, Dialog, ConfirmDialog, Badge…)
data/
  config.ts                  Listes partagées (domaines, chantiers, catégories, statuts, responsables…)
  equipment-config.ts        Types de matériels, types et états de documents, résultats d'inspection
  checklists.ts              Modèles de checklists (séparés de l'interface)
  navigation.ts              Entrées du menu
  report-config.ts           Types de rapports, sections compatibles et par défaut, libellés
  sites.ts                   Chantiers prédéfinis (identifiants stables) et alias des anciens noms
  site-seed.ts               Collaborateurs et destinataires de démonstration
  seed.ts                    Les 15 observations fictives de départ
  equipment-seed.ts          Matériels, documents et inspection de démonstration
  training-categories.ts     Les 24 rubriques (identifiants stables, ordre d'affichage)
  personnel-config.ts        États des rubriques, légende, fonctions proposées
  personnel-seed.ts          14 personnes fictives (CIN DEMO001…) et leurs rubriques
hooks/                       useObservations, useEquipment…, usePersonnel…, useImageUrl, useToday, usePrintSlot
lib/
  storage/                   kv (LocalStorage, repli en mémoire, écriture tout ou rien), collections,
                             validation des données relues, initialisation et migrations
  stores.ts                  Collections : observations, matériels, documents, inspections,
                             personnel, rubriques, justificatifs
  sites/                     Logique pure (validation, compteurs, dépendances, lien et résolution du QR),
                             actions (création, archivage, restauration, affectations, destinataires), QR
  reports/                   Configuration, périmètre et mois complets, générateur (fonction pure),
                             instantanés et historique IndexedDB, exports CSV et Excel
  expiration.ts              Calcul partagé des échéances (documents et formations)
  personnel/                 Logique pure (normalisation, recherche, CIN, statuts) et actions
  equipment/                 Logique métier pure (statut des documents, planning, création des
                             inspections et des observations liées) et actions de persistance
  observations-store.ts      Opérations sur les observations
  image-db.ts                Fichiers dans IndexedDB (photos, pièces jointes) et validation
  image-refs.ts              Suppression d'un fichier seulement quand plus aucun enregistrement ne l'utilise
  observation-actions.ts     Opérations métier (création, mise à jour, correction, clôture, suppression)
  observation-form.ts        Valeurs et validation du formulaire
  observation-utils.ts       Filtrage, recherche, export CSV
  dates.ts, utils.ts
types/observation.ts         Types du domaine (union discriminée anomalie / bonne pratique, champ `source` facultatif)
types/personnel.ts           Person, TrainingCategory, PersonTraining, Attachment
types/report.ts              ReportConfiguration, ReportDocument, ReportSnapshot, tableaux et indicateurs
types/site.ts                ConstructionSite, SiteMember, SiteRecipient, rôles
types/equipment.ts           Equipment, EquipmentDocument, Inspection, InspectionResult, ChecklistTemplate
tests/                       Tests Vitest
public/demo/                 Illustrations SVG et justificatif PDF fictif des données de démonstration
```

**Adapter la démo** : les listes de valeurs se trouvent dans `data/config.ts` et
`data/equipment-config.ts`, les données de départ dans `data/seed.ts` et `data/equipment-seed.ts`. Pour
ajouter une checklist propre à un matériel, ajoutez un modèle dans `data/checklists.ts`, en indiquant les
types de matériels compatibles et des identifiants de points stables.

### Lien inspection → observations

Les observations générées utilisent le modèle `Observation` existant (type « à corriger », statut
« À traiter », situation « Non-conformité »). Elles ont un champ facultatif `source` :
`{ kind: "inspection", equipmentId, equipmentReference, equipmentName, inspectionId, checkpointId }`.
Chaque résultat non conforme de l'inspection conserve l'identifiant de son observation (`observationId`).

L'enregistrement est **atomique** : observations, inspection et planning du matériel sont écrits ensemble
ou pas du tout. Si l'écriture échoue, les valeurs précédentes sont restaurées et les photos déjà copiées
dans IndexedDB sont supprimées. Il est aussi **idempotent** : une clé de soumission est générée à
l'ouverture du formulaire, et une nouvelle tentative avec la même clé renvoie l'inspection existante sans
créer de doublon.

L'inspection est un **instantané historique** : le matériel et les libellés des points y sont recopiés.
Corriger ou clôturer une observation ne modifie jamais ces résultats, et le compteur d'anomalies d'un
matériel est recalculé à partir des observations liées non clôturées.

### Persistance et rendu

- Clés LocalStorage : `gmc-hse-demo:observations:v1` (inchangée depuis v1.0.0),
  `gmc-hse-demo:equipment:v1`, `gmc-hse-demo:equipment-documents:v1`, `gmc-hse-demo:inspections:v1` et
  `gmc-hse-demo:meta`, qui garde la trace des initialisations et migrations déjà faites. Module Personnel
  (v1.2.0) : `gmc-hse-demo:personnel:v1`, `gmc-hse-demo:personnel-trainings:v1` (un suivi par couple
  personne / rubrique) et `gmc-hse-demo:personnel-attachments:v1` (métadonnées des justificatifs).
- Au premier chargement, les 15 observations de démonstration sont écrites. **Migration v1.1.0** : elle
  n'a lieu qu'une fois et n'efface rien. Elle ajoute les matériels, les documents (avec des dates calculées
  par rapport à ce jour-là) et une inspection de la pelle PE520. Les deux observations liées à cette
  inspection reçoivent des références qui suivent les observations existantes. Les observations créées en
  v1.0.0 restent intactes et un contenu illisible n'est jamais réécrit.
- **Migration v1.2.0** (schéma 3) : une seule fois, et seulement si la clé du personnel est absente, elle
  ajoute 14 personnes fictives, leurs 24 rubriques (échéances calculées par rapport au jour de
  l'initialisation) et des justificatifs fictifs `demo:justificatif-demo#…` (fichier
  `public/demo/justificatif-demo.pdf`). Aucune donnée existante n'est modifiée ; une liste vidée par
  l'utilisateur n'est jamais réinitialisée. « Restaurer les données de démonstration » (page Observations)
  ne touche pas au personnel.
- **Migration v1.3.0** (schéma 4) : clés `gmc-hse-demo:inspection-schedule:v1` (échéances d'inspection) et
  `gmc-hse-demo:monthly-reports:v1` (bilans mensuels). Une seule fois, et seulement si la clé est absente.
  Pour un navigateur existant, seule l'échéance courante (prochaine inspection) de chaque matériel actif est
  enregistrée : les inspections passées ne sont pas reliées a posteriori. Les données existantes ne sont
  pas modifiées et le champ `scheduledOccurrenceId` des inspections est facultatif. « Restaurer les données
  de démonstration » réinitialise les échéances avec les matériels, mais pas les bilans mensuels.
- **Migration v1.4.0** (schéma 5) : clés `gmc-hse-demo:sites:v1` (annuaire),
  `gmc-hse-demo:site-members:v1` (collaborateurs affectés) et `gmc-hse-demo:site-recipients:v1`
  (destinataires). Une seule fois, et seulement si chaque clé est absente : les modifications de
  l'utilisateur ne sont jamais écrasées, et « Restaurer les données de démonstration » ne touche pas à
  l'annuaire. Les données existantes ne sont **pas réécrites** : les noms de chantier enregistrés par les
  versions 1.0 à 1.3 (« Parc Éolien de Boujmil »…) sont des **alias permanents** convertis à la lecture en
  identifiants stables. Une référence inconnue n'est jamais ignorée : elle devient un chantier inactif
  « à compléter » portant cette référence comme identifiant.
- Enregistrement d'une rubrique : les nouveaux fichiers sont d'abord copiés dans IndexedDB, puis le suivi
  et les métadonnées sont écrits en une seule opération. En cas d'échec, les fichiers copiés sont supprimés ;
  les fichiers retirés ne sont effacés qu'après un enregistrement réussi.
- Les photos et pièces jointes sont enregistrées sous forme de blobs dans IndexedDB (base `gmc-hse-demo`,
  magasin `images`, inchangés). Les enregistrements ne conservent que l'identifiant du fichier. Une photo
  partagée entre une inspection et son observation n'est supprimée que lorsque plus rien ne la référence. Les illustrations de démonstration utilisent
  des références `demo:<nom>`, qui pointent vers `public/demo/<nom>.svg`.
- Les composants lisent les données via `useSyncExternalStore`. Côté serveur, ils reçoivent un instantané
  « non prêt » : la page est pré-rendue avec un squelette de chargement, puis les données locales sont
  lues dans le navigateur. Aucune API du navigateur n'est appelée côté serveur, ce qui évite les erreurs
  d'hydratation.
- Les données relues sont vérifiées : une entrée invalide est ignorée et un JSON corrompu entraîne le
  retour aux données de démonstration. Les modifications faites dans un autre onglet sont prises en compte
  (événement `storage`).

### Limites du stockage local

- Les données sont **propres à un navigateur et à un appareil**. Elles ne sont ni partagées ni sauvegardées
  sur un serveur, et vider les données du site les efface.
- Selon le navigateur, LocalStorage est limité à environ 5 Mo. IndexedDB dispose de plus d'espace, mais
  le navigateur peut le libérer quand l'espace disque manque.
- Si LocalStorage est indisponible (certains modes de navigation privée), la démo fonctionne en mémoire et
  un bandeau indique que les modifications ne seront pas conservées. Les erreurs de quota et
  d'enregistrement sont signalées par une notification, et une photo déjà enregistrée est alors supprimée.
- Le QR code chantier n'apporte ni authentification, ni contrôle d'accès, ni synchronisation : chaque
  appareil qui le scanne enregistre ses observations dans son propre navigateur.
- Les rapports enregistrés sont aussi propres au navigateur (IndexedDB `gmc-hse-reports`) ; les photos
  copiées occupent de l'espace : supprimez les anciens rapports si le navigateur signale un quota insuffisant.
- ExcelJS 4.4 tire des dépendances transitives signalées par `npm audit` (unzipper, archiver, glob, uuid).
  Elles concernent la lecture d'archives ou des outils Node.js ; l'application ne fait qu'écrire des
  classeurs dans le navigateur, et la bibliothèque n'est chargée qu'au clic sur « Télécharger Excel ».
- Aucune authentification : le profil « Administrateur » et le bouton de déconnexion sont visuels.

Pour un usage réel, il faudrait une API, une base de données, un stockage d'objets pour les photos et une
authentification.

## Installation et exécution locale

Prérequis : Node.js 20.9 ou plus récent, et npm.

```bash
npm install
```

```bash
npm run dev
```

Ouvrir ensuite <http://localhost:3000>. Pour tester l'appareil photo sur mobile, l'application doit être
servie en HTTPS, par exemple après un déploiement sur Vercel.

Scripts disponibles :

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run lint` | ESLint (configuration Next.js) |
| `npm run typecheck` | Génération des types de routes et contrôle TypeScript |
| `npm test` | Tests Vitest : statut des documents et des formations, planning, génération des observations, idempotence, personnel (CIN, corbeille, justificatifs), migrations et compatibilité des données |
| `npm run build` | Build de production |
| `npm start` | Serveur de production (après `npm run build`) |

## Déploiement sur Vercel

1. Pousser le dépôt sur GitHub.
2. Sur Vercel, cliquer sur **Add New… → Project** et importer le dépôt.
3. Garder les réglages détectés automatiquement (framework Next.js, `npm run build`), sans variable
   d'environnement.
4. Cliquer sur **Deploy**.

Autre possibilité, en ligne de commande :

```bash
npx vercel --prod
```

Toutes les pages sont générées statiquement. Les données de chaque visiteur restent dans son propre
navigateur.

---

*Version de démonstration : les noms, entreprises, matériels et situations sont fictifs. Le logo GMC est
un logo typographique provisoire. Les checklists sont des exemples, non réglementaires, et le planning
d'inspection ne certifie aucune conformité réglementaire. Le personnel, les CIN et les justificatifs sont
fictifs ; le suivi des formations est administratif et ne certifie ni aptitude médicale, ni compétence.*
