# GMC HSE – Observations, équipements et inspections (démonstration)

Version **1.1.0** — voir le [CHANGELOG](CHANGELOG.md).

Application web de démonstration pour **GMC (La Générale des Mines et Carrières)** : gestion des
observations HSE (Santé, Sécurité, Environnement) sur chantier. Elle sert à présenter le produit :
ce n'est pas un système de production. Les données sont **fictives** et restent dans le navigateur.

Deux modules sont implémentés : **Observations** (v1.0.0) et **Équipements et inspections** (v1.1.0).
Les autres entrées du menu affichent « Module à venir ».

## Fonctionnalités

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

## Stack technique

| Élément | Choix |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript strict |
| Styles | Tailwind CSS 4, composants dans le style shadcn/ui (primitives Radix UI) |
| Icônes | Lucide React |
| Notifications | Sonner |
| Données | LocalStorage (données structurées) et IndexedDB (photos et pièces jointes) |
| Tests | Vitest |

L'application ne dépend d'aucune base de données externe, d'aucun service d'authentification ni d'aucune
variable d'environnement.

## Architecture

```
app/
  layout.tsx                 Gabarit global : barre latérale, en-tête, notifications
  page.tsx                   Redirige vers /observations
  observations/page.tsx      Module Observations
  equipements/page.tsx       Module Équipements et inspections
  [module]/page.tsx          Modules « à venir » (générés statiquement)
components/
  layout/                    Barre latérale, menu mobile, en-tête, logo provisoire
  observations/              Vue, filtres, tableau, formulaire, fiche détaillée,
                             correction, clôture, envoi de photo, étiquettes de statut, rapport imprimable
  equipment/                 EquipmentPage, EquipmentTable, EquipmentFormDialog, EquipmentDocumentDialog,
                             DocumentStatusCard, InspectionFormDialog, InspectionCheckpoint,
                             InspectionProgress, InspectionHistory, InspectionDetailsDialog…
  ui/                        Composants de base (Button, Input, Dialog, ConfirmDialog, Badge…)
data/
  config.ts                  Listes partagées (domaines, chantiers, catégories, statuts, responsables…)
  equipment-config.ts        Types de matériels, types et états de documents, résultats d'inspection
  checklists.ts              Modèles de checklists (séparés de l'interface)
  navigation.ts              Entrées du menu
  seed.ts                    Les 15 observations fictives de départ
  equipment-seed.ts          Matériels, documents et inspection de démonstration
hooks/                       useObservations, useEquipment…, useImageUrl, useToday, usePrintSlot
lib/
  storage/                   kv (LocalStorage, repli en mémoire, écriture tout ou rien), collections,
                             validation des données relues, initialisation et migrations
  stores.ts                  Collections : observations, matériels, documents, inspections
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
types/equipment.ts           Equipment, EquipmentDocument, Inspection, InspectionResult, ChecklistTemplate
tests/                       Tests Vitest
public/demo/                 Illustrations SVG des données de démonstration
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
  `gmc-hse-demo:meta`, qui garde la trace des initialisations et migrations déjà faites.
- Au premier chargement, les 15 observations de démonstration sont écrites. **Migration v1.1.0** : elle
  n'a lieu qu'une fois et n'efface rien. Elle ajoute les matériels, les documents (avec des dates calculées
  par rapport à ce jour-là) et une inspection de la pelle PE520. Les deux observations liées à cette
  inspection reçoivent des références qui suivent les observations existantes. Les observations créées en
  v1.0.0 restent intactes et un contenu illisible n'est jamais réécrit.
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
| `npm test` | Tests Vitest : statut des documents, planning, génération des observations, idempotence, compatibilité des données |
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
d'inspection ne certifie aucune conformité réglementaire.*
