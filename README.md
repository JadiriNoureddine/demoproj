# GMC HSE – Gestion des observations (démonstration)

Application web de démonstration pour **GMC (La Générale des Mines et Carrières)** : gestion des
observations HSE (Santé, Sécurité, Environnement) sur chantier. Elle sert à présenter le produit :
ce n'est pas un système de production. Les données sont **fictives** et restent dans le navigateur.

Seul le module **Observations** est implémenté. Les autres entrées du menu affichent « Module à venir ».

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

## Stack technique

| Élément | Choix |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript strict |
| Styles | Tailwind CSS 4, composants dans le style shadcn/ui (primitives Radix UI) |
| Icônes | Lucide React |
| Notifications | Sonner |
| Données | LocalStorage (observations) et IndexedDB (photos) |

L'application ne dépend d'aucune base de données externe, d'aucun service d'authentification ni d'aucune
variable d'environnement.

## Architecture

```
app/
  layout.tsx                 Gabarit global : barre latérale, en-tête, notifications
  page.tsx                   Redirige vers /observations
  observations/page.tsx      Module Observations
  [module]/page.tsx          Modules « à venir » (générés statiquement)
components/
  layout/                    Barre latérale, menu mobile, en-tête, logo provisoire
  observations/              Vue, filtres, tableau, formulaire, fiche détaillée,
                             correction, clôture, envoi de photo, étiquettes de statut, rapport imprimable
  ui/                        Composants de base (Button, Input, Dialog, ConfirmDialog, Badge…)
data/
  config.ts                  Listes de référence (domaines, chantiers, catégories, statuts…)
  navigation.ts              Entrées du menu
  seed.ts                    Les 15 observations fictives de départ
hooks/                       useObservations, useImageUrl, useToday
lib/
  observations-store.ts      Stockage des observations (LocalStorage et useSyncExternalStore)
  image-db.ts                Stockage des photos (IndexedDB) et validation des fichiers
  observation-actions.ts     Opérations métier (création, mise à jour, correction, clôture, suppression)
  observation-form.ts        Valeurs et validation du formulaire
  observation-utils.ts       Filtrage, recherche, export CSV
  dates.ts, utils.ts
types/observation.ts         Types du domaine (union discriminée anomalie / bonne pratique)
public/demo/                 Illustrations SVG des données de démonstration
```

**Adapter la démo** : toutes les listes de valeurs (chantiers, catégories, responsables…) se trouvent dans
`data/config.ts`, et les observations de départ dans `data/seed.ts`.

### Persistance et rendu

- Les observations sont enregistrées en JSON dans LocalStorage, sous la clé `gmc-hse-demo:observations:v1`.
  Au premier chargement, les 15 observations de démonstration y sont écrites.
- Les photos sont enregistrées sous forme de blobs dans IndexedDB (base `gmc-hse-demo`, magasin `images`).
  Une observation ne conserve que l'identifiant de sa photo. Les illustrations de démonstration utilisent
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

*Version de démonstration : les noms, entreprises et situations sont fictifs. Le logo GMC est un
logo typographique provisoire.*
