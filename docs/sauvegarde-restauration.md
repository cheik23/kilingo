# Sauvegarde, intégrité et restauration — Kɪ́LINGO

> **Périmètre de ce document** : backend **Development** `whimsical-kookabura-560`
> (`https://whimsical-kookabura-560.eu-west-1.convex.cloud`), frontend Preview de la
> branche `work/p034-shadow-privacy`.
> **La Production (`formal-vulture-518`) est hors périmètre et interdite** dans toute
> procédure décrite ici (voir §11).
>
> Dernière vérification : **6 décembre 2026**, HEAD final de la branche
> `work/p034-shadow-privacy`, Convex CLI `1.46.0`.
> La paire `JWT_PRIVATE_KEY` / `JWKS` a depuis été installée sur Development et
> vérifiée (signature + relecture du JWKS) ; l'export et la lecture des variables
> restent refusés à la clé, tandis que la lecture des données est accordée.

Ce document distingue systématiquement :

- **VÉRIFIÉ** : constaté par une commande exécutée dans ce dépôt, sortie citée ;
- **PROCÉDURAL** : commande officielle du CLI, non exécutée ici faute de permission ;
- **NON TESTÉ** : aucune preuve d'exécution — ne doit jamais être présenté comme acquis.

---

## 1. Ce qui doit être sauvegardé (cinq couches distinctes)

| # | Couche | Contenu réel | Où vit la référence | Couvert par un export Convex ? |
|---|--------|--------------|---------------------|-------------------------------|
| 1 | **Code + seeds** | Application Vite/React, 144 fichiers Convex, **6 601 fiches d'argot** dans `src/convex/*Seed*.ts` | Git `cheik23/kilingo`, branche `work/p034-shadow-privacy` | Non (mais reconstructible) |
| 2 | **Base Convex** | Documents des **54 tables** déclarées dans `src/convex/schema.ts` (**97 index**), comptes, sessions, profils, progression, SRS, favoris, invitations… | Déploiement Development | **Oui**, avec `convex export` |
| 3 | **Fichiers `_storage`** | Médias réellement téléversés : `src/convex/media.ts` appelle `ctx.storage.generateUploadUrl()` et stocke un `storageId` (`v.id("_storage")`) | Stockage de fichiers du déploiement | **Seulement** avec `--include-file-storage` |
| 4 | **Secrets / variables du backend** | `SITE_URL`, `FREEBUFF_EMAIL_OTP_API_KEY`, `JWKS`, `JWT_PRIVATE_KEY` (voir §8) | Variables d'environnement du déploiement Convex | **Non** — jamais exportés |
| 5 | **Configuration d'hébergement** | `VITE_CONVEX_URL`, `ONNXRUNTIME_NODE_INSTALL_CUDA`, bypass de protection Vercel, domaine, réécritures | Projet Vercel `kilingo` (`prj_6udD5OqPJkNHQaWDzAxg8qbryuZA`) + dépôt (`vercel.json`) | Non |

**Conséquence directe** : un export Convex ne sauvegarde que les couches 2 et 3. Les
couches 1, 4 et 5 ont leurs propres mécanismes (§4, §8, §9).

---

## 2. État réel des sauvegardes au 6 décembre 2026

### 2.1 VÉRIFIÉ — lecture possible, export snapshot toujours refusé

Au 6 décembre 2026, `convex data` répond : la permission `deployment:data:view`
est accordée à la clé courante (elle ne l'était pas au rapport précédent).
L'export, lui, reste bloqué :

```console
$ ./node_modules/.bin/convex data --limit 1
achievementCounters
achievements
… (liste des tables)
# code de sortie 0
```

```console
$ ./node_modules/.bin/convex export --path /tmp/kilingo-dev-export.zip
- Creating snapshot export
✖ Creating snapshot export
✖ You do not have permission to perform this operation (deployment:backups:create).
This is determined by the permissions granted to CONVEX_DEPLOY_KEY.
# code de sortie 1 — aucun fichier produit (/tmp/kilingo-dev-export.zip absent)
```

Portée de la clé, lue sans afficher sa valeur : préfixe **`dev`** (jamais `prod`).

### 2.2 VÉRIFIÉ — cibler un déploiement explicitement exige une session utilisateur

```console
$ ./node_modules/.bin/convex export --deployment whimsical-kookabura-560 --path /tmp/kilingo-dev-export.zip
✖ Error fetching GET https://api.convex.dev/api/deployment/whimsical-kookabura-560/team_and_project
  401 Unauthorized: AccessTokenInvalid: Access Token could not be decoded
Authenticate with `npx convex dev`
```

`--deployment` n'utilise pas la clé de déploiement : il exige un jeton de compte
(`npx convex login`), indisponible dans cet environnement (pas de navigateur interactif).

### 2.3 VÉRIFIÉ — aucun mécanisme de sauvegarde automatisé dans le dépôt

- `.github/workflows/` : aucune tâche `backup` / `export` / `snapshot`.
- Aucun script de sauvegarde dans `scripts/`.
- Le seul conseil existant est manuel, dans `CONTESTE-APP.md` §10 :
  « `kilingo-main.zip` dans Downloads **et** une copie hors du disque ». Il ne couvre
  **ni la base**, **ni `_storage`**, **ni les secrets**.
- `RESTAURER.cmd` + `scripts/brancher-backend.mjs` restaurent un backend **local Docker**
  (self-hosted), pas le déploiement Cloud Development : ce n'est pas une restauration
  de sauvegarde.

### 2.4 VÉRIFIÉ — compteurs de lecture (sans donnée personnelle)

Le 6 décembre 2026, les tables témoins ont été comptées en lecture seule
(`convex data <table> --format jsonl --limit 9000 | wc -l`) :

| Table | Documents |
|---|---:|
| `users` | 155 |
| `slangExpressions` | 6601 |
| `srsCards` | 6 |
| `slangFavorites` | 4 |
| `authSessions` | 118 |

Cela confirme que le catalogue n'a pas été réinitialisé (6601 fiches) et que
les données utilisateur existent. Aucun document n'a été affiché ni copié.

### 2.5 NON VÉRIFIÉ — rétention et sauvegardes côté plateforme

L'existence, la fréquence et la rétention des sauvegardes automatiques Convex **n'ont pas
pu être inspectées** : elles vivent dans le tableau de bord, inaccessible avec les
permissions actuelles. **Ne pas supposer qu'une sauvegarde automatique existe.**

> **Conclusion honnête** : à ce jour, **aucune sauvegarde restaurable de la base
> Development n'a été produite ni vérifiée**. Le RPO (perte de données maximale) et le
> RTO (temps de reprise) sont **inconnus**. Ce document fournit la procédure ; il ne
> remplace pas une sauvegarde.

---

## 3. Prérequis pour sauvegarder ou restaurer

| Opération | Permission / accès requis | Disponible aujourd'hui ? |
|-----------|---------------------------|--------------------------|
| `convex export` (dev par défaut) | `deployment:backups:create` sur la clé | **Non** (refusé, §2.1) |
| `convex data` (lecture) | `deployment:data:view` | **Oui** depuis le 06/12/2026 (§2.1) |
| `convex import` | `deployment:data:write` + cible dev | **Non disponible** : la clé n'a aucun droit d'écriture de données ; non exécuté (aucune archive à importer) |
| `convex deployment create` | session compte Convex (`convex login`) | **Non** : pas de session interactive ; non tenté (inutile sans droit d'import) |
| Export depuis le tableau de bord | compte Convex propriétaire du projet | **Non** depuis cet environnement |
| `convex env set` / `env list` | `deployment:env:write` / `:view` | **Lecture refusée** : `You do not have permission … deployment:env:view` ; l'écriture `env:write` n'a pas été testée dans cette mission |

Deux voies autorisées, au choix, pour débloquer la sauvegarde :

1. **Tableau de bord Convex** → projet Kɪ́LINGO → déploiement Development →
   *Data* → **Export snapshot** (coche « Include file storage »). Aucun secret à
   communiquer.
2. **Clé de déploiement** disposant de `deployment:backups:create` (et
   `deployment:data:view` pour les contrôles), utilisée localement, jamais affichée.

---

## 4. Exporter la base Development

### 4.1 Procédure CLI (PROCÉDURAL)

```bash
mkdir -p "$HOME/kilingo-backups"       # HORS du dépôt : backups/ n'est PAS ignoré par Git (voir §10)
npx convex export \
  --include-file-storage \
  --path "$HOME/kilingo-backups/kilingo-dev-$(date +%Y%m%d-%H%M).zip"
```

- Sans `--deployment`, la commande vise **le déploiement dev** résolu par la clé.
- **`--prod` est interdit** dans cette mission ; ne jamais l'ajouter « pour vérifier ».
- `--include-file-storage` est **obligatoire** pour les médias : sans lui, les documents
  `_storage` sont exportés mais **pas les fichiers**, et les références deviennent mortes.
- L'archive contient **un dossier par table** avec `<table>/documents.jsonl`, plus un
  dossier `_storage/` quand l'option est utilisée (format documenté par
  `convex import --help`).

### 4.2 Procédure tableau de bord (PROCÉDURAL)

Déploiement Development → *Data* → *Export snapshot* → télécharger l'archive, puis la
stocker **hors du dépôt** (le dépôt est public) et hors du disque de travail.

### 4.3 Traçabilité à conserver

Pour chaque sauvegarde, noter : date UTC, déploiement source, commit Git, taille,
nombre de tables, présence de `_storage`, opérateur. Aucun secret dans ce journal.

---

## 5. Vérifier l'intégrité d'un export

### 5.1 Contrôles rapides (VÉRIFIABLE sur toute archive produite)

```bash
unzip -l "$HOME/kilingo-backups/kilingo-dev-AAAAMMJJ.zip" | tail -1                 # taille + nb entrées
unzip -l "$HOME/kilingo-backups/kilingo-dev-AAAAMMJJ.zip" | grep -c '/documents.jsonl$'   # nb tables
unzip -l "$HOME/kilingo-backups/kilingo-dev-AAAAMMJJ.zip" | grep -c '_storage/'           # fichiers médias
```

Le nombre de `documents.jsonl` doit être **≥ au nombre de tables peuplées** attendu
(54 tables déclarées dans `src/convex/schema.ts` ; certaines peuvent être vides et
absentes de l'archive — c'est normal, l'important est qu'aucune table peuplée ne manque).

### 5.2 Contrôle du JSON ligne à ligne (détecte une archive tronquée)

```bash
rm -rf /tmp/kilingo-check && unzip -q "$HOME/kilingo-backups/kilingo-dev-AAAAMMJJ.zip" -d /tmp/kilingo-check
node -e '
const fs=require("fs"),path=require("path");
const root="/tmp/kilingo-check";let tables=0,docs=0,bad=0;
for(const d of fs.readdirSync(root)){
  const f=path.join(root,d,"documents.jsonl"); if(!fs.existsSync(f)) continue;
  tables++;
  for(const line of fs.readFileSync(f,"utf8").split("\n")){
    if(!line.trim()) continue;
    try{JSON.parse(line);docs++}catch{bad++}
  }
}
console.log(`tables=${tables} documents=${docs} lignes_invalides=${bad}`);
process.exit(bad?1:0)'
```

Attendu : `lignes_invalides=0`. Conserver la sortie comme preuve (elle ne contient
aucune donnée personnelle, seulement des compteurs).

### 5.3 Comparaison avec l'état restauré

Comparer, pour 3 tables témoins (par exemple `users`, `slangExpressions`,
`srsCards`), le nombre de documents de l'export et celui du déploiement restauré
(§7). Un écart doit être expliqué (rétention, purge, écriture postérieure à
l'export).

Tables sensibles à contrôler explicitement après restauration : `users`,
`authSessions`, `authRefreshTokens`, `authAccounts` (les sessions restaurées
peuvent rester valides ; les invalider est une décision de sécurité à prendre),
`srsCards`, `learningSessions`, `slangFavorites`, `ovFavorites`, `referrals`
et `subscriptions` (aucune valeur de paiement, seulement un statut).

---

## 6. Restaurer dans un environnement Development isolé

> **Jamais** sur le déploiement Development actif, **jamais** sur Production.
> La restauration se fait dans un déploiement neuf, puis on compare.

### 6.1 Créer l'environnement isolé (PROCÉDURAL, nécessite une session compte)

```bash
npx convex deployment create dev/restore-AAAAMMJJ --type dev
```

- `--type dev` : jamais `--type prod` pour un test de restauration.
- L'environnement neuf ne contient **aucune** donnée utilisateur : il est sûr d'y importer.
- Si la création échoue faute de permission, **ne pas** réutiliser le déploiement actif :
  s'arrêter et documenter le blocage.

### 6.2 Importer l'archive (PROCÉDURAL)

```bash
npx convex import --deployment dev/restore-AAAAMMJJ \
  "$HOME/kilingo-backups/kilingo-dev-AAAAMMJJ.zip"
```

- Import dans un environnement **vide** : `--replace-all` est inutile et dangereux.
- Ne jamais passer `--prod` ni viser `formal-vulture-518`.

### 6.3 Redéployer les fonctions sur l'environnement isolé (PROCÉDURAL)

Dans un **clone séparé** du dépôt (pour ne pas modifier le `.env.local` du poste) :

```bash
npx convex deployment select dev/restore-AAAAMMJJ
npx convex dev --once --tail-logs disable
```

`convex dev --once` pousse schéma + fonctions. **Ne pas utiliser `convex deploy`**
(réservé à la Production dans ce projet).

---

## 7. Vérifier après restauration

À exécuter sur l'environnement **isolé** :

1. **Tables** : `npx convex data` liste les tables attendues ; aucune table du schéma ne
   doit manquer.
2. **Documents** : `npx convex data users --limit 1`, puis deux ou trois tables métier
   (`slang`, `learningCards`, `favorites`) — lecture réelle, pas seulement l'existence.
3. **Index** : le schéma poussé (§6.3) recrée les 97 index déclarés ; une requête qui
   utilise un index (ex. deck de découverte) doit répondre sans erreur.
4. **Fonctions** : `npx convex function-spec` (ou l'onglet *Functions*) doit montrer les
   modules attendus, dont `auth:*` et `learning:*`.
5. **Références** : une lecture jointe (favori → expression, carte SRS → expression) doit
   résoudre ses identifiants ; un `storageId` doit produire une URL via
   `ctx.storage.getUrl`.
6. **Médias** : comparer le nombre d'entrées `_storage/` de l'archive au nombre de
   fichiers listés dans le déploiement restauré.
7. **Auth** : une connexion de test doit fonctionner **si** `SITE_URL`, `JWKS`,
   `JWT_PRIVATE_KEY` et `FREEBUFF_EMAIL_OTP_API_KEY` sont posés sur l'environnement
   isolé (§8) — sinon l'échec est attendu et ne prouve rien sur la restauration.
8. **Compteurs** : consigner `tables / documents` exportés vs restaurés (§5.2, §5.3).

Les compteurs de lecture (§2.4) sont disponibles ; en revanche **aucun de ces
contrôles n'a été exécuté sur un environnement restauré** : l'export lui-même
est refusé (§2.1), donc il n'existe rien à restaurer. Ils sont **NON TESTÉS**,
pas « conformes ».

---

## 8. Secrets et variables à rétablir

| Variable | Rôle | Où la rétablir | Remarque |
|----------|------|----------------|----------|
| `SITE_URL` | origine publique du frontend, validée par Convex Auth | Variables du déploiement Convex (dashboard) | Doit être **exactement** l'origine Preview/Production servie |
| `FREEBUFF_EMAIL_OTP_API_KEY` | clé du fournisseur OTP (`src/convex/auth/emailOtp.ts`) | Variables du déploiement Convex | Absente ⇒ l'envoi OTP échoue explicitement |
| `JWKS` | clé **publique** servie sur `/.well-known/jwks.json` | Variables du déploiement Convex | Doit correspondre à la clé privée |
| `JWT_PRIVATE_KEY` | signature RS256 des jetons de session | Variables du déploiement Convex | **Installée et vérifiée au 06/12/2026** (jeton signé puis vérifié contre le JWKS publié) ; à rétablir avec `JWKS` lors d'une restauration |
| `CONVEX_SITE_URL` | fourni par Convex (routes HTTP) | — | Ne **jamais** le confondre avec `SITE_URL` |

Règles :

- Ne jamais écrire un secret dans le dépôt, un rapport, une capture ou un log.
- Voie CLI sans exposition : `npx convex env set NOM --from-file chemin.txt` (le fichier
  est supprimé après usage ; la valeur n'apparaît pas dans l'historique shell).
- Voie recommandée : tableau de bord Convex → déploiement → *Settings* →
  *Environment Variables*.
- `JWKS` et `JWT_PRIVATE_KEY` forment **une paire** : les régénérer ensemble, sinon toutes
  les sessions existantes sont invalidées et la connexion échoue.
- Un export Convex **ne contient aucun secret** : les rétablir est une étape manuelle
  distincte, à ne pas oublier lors d'une reprise.

---

## 9. Récupérer les médias

1. Les fichiers vivent dans le **stockage de fichiers Convex**, pas dans Git.
2. Ils ne sont sauvegardés que si l'export utilise `--include-file-storage` (§4.1) ou
   l'option équivalente du tableau de bord.
3. À la restauration, les documents `_storage` sont recréés avec leurs identifiants ; les
   URL d'accès sont **regénérées** à la demande (`ctx.storage.getUrl`) : ne pas sauvegarder
   d'URL signée, elle expire.
4. Vérifier après restauration que chaque `storageId` référencé par un document existe
   bien dans `_storage` (une référence orpheline casse silencieusement l'affichage).
5. Les vidéos YouTube/TMDb ne sont **pas** des médias Kɪ́LINGO : ce sont des liens
   externes, rien à sauvegarder côté stockage.

---

## 10. Risques, limites et hygiène

- **Aucune sauvegarde automatique vérifiée** : la perte du déploiement Development
  entraînerait la perte des comptes, progressions, favoris et médias téléversés.
- **Données non couvertes par un export de base** : secrets/variables (couche 4),
  configuration Vercel (couche 5), et tout ce qui vit uniquement chez un
  prestataire (abonnements Lemon Squeezy, OTP). Un export ne remplace ni les
  secrets ni la configuration d'hébergement.
- **Sessions restaurées** : un export contient `authSessions` et
  `authRefreshTokens`. Après une restauration, décider explicitement de les
  conserver (continuité) ou de les purger (invalidation de toutes les sessions) ;
  ne jamais laisser ce choix implicite.
- **Médias volumineux** : `--include-file-storage` est obligatoire, et la taille
  d'un export complet n'a jamais été mesurée (aucun export réussi).
- Les **seeds ne reconstruisent que le catalogue** (6 601 fiches vérifiées par
  `bun run verify:seeds`) : ils ne remplacent **jamais** une sauvegarde de données
  utilisateur.
- Un dépôt Git **ne sauvegarde pas** la base ni `_storage`.
- Rétention côté plateforme : **inconnue** (§2.5) — à confirmer dans le tableau de bord.
- Taille des archives et durée d'export : inconnues (aucun export réussi).
- **Ne jamais committer** une archive de sauvegarde : elle contient des données
  personnelles. Vérifié : `git check-ignore backups/test.zip` ne renvoie rien — un
  dossier `backups/` à la racine **serait versionné**. Stocker les archives hors du
  dépôt (`$HOME/kilingo-backups`), jamais dans le projet.
- Une restauration sur un environnement **actif** écrase des données : toujours passer par
  un environnement neuf, puis basculer après vérification.

---

## 11. Lignes rouges Production

Sur `formal-vulture-518` (et tout déploiement Production), **ne jamais** exécuter sans
autorisation écrite et explicite :

- `convex deploy`, `convex import --prod`, `convex export --prod` ;
- `convex env set` / `env remove` ;
- un seed, une migration, un script de déduplication (`scripts/dedup-daily-challenges.mjs`
  exige déjà `--prod` **et** `ALLOW_PRODUCTION_WRITES=1`) ;
- une restauration de sauvegarde, même « pour vérifier » ;
- une promotion Preview → Production ou un merge dans `main`.

Une sauvegarde Production, si elle est un jour autorisée, se fait **en lecture** et se
vérifie sur un environnement isolé, jamais en écrasant la Production.

---

## 12. Retour à la normale

1. L'environnement isolé a été vérifié (§7) et les compteurs concordent.
2. Les secrets sont rétablis sur l'environnement cible (§8) et une connexion de test
   aboutit réellement.
3. Les médias sont présents et affichables (§9).
4. Le frontend pointe sur le bon backend (`VITE_CONVEX_URL`) et la recette
   `bun run verify:preview` passe ses étapes non bloquées.
5. L'environnement isolé temporaire est supprimé **uniquement** s'il a été créé pour ce
   test et ne contient aucune donnée à conserver — jamais l'environnement Development actif.
6. Le journal de l'opération (date, source, taille, résultat) est consigné hors dépôt.

---

## 13. Ce qui reste bloqué (au 6 décembre 2026)

| Élément | Blocage | Action minimale attendue |
|---------|---------|--------------------------|
| Export de sauvegarde | `deployment:backups:create` absent de la clé | Export via tableau de bord, ou clé disposant de cette permission |
| Contrôle des données | `deployment:data:view` **accordé** depuis le 06/12/2026 | Aucune action : la lecture est possible |
| Restauration réelle isolée | création d'environnement + `deployment:data:write` indisponibles | Session compte Convex (`convex login`) ou clé écriture, sur un déploiement **dev** neuf |
| Rétention / sauvegardes plateforme | tableau de bord inaccessible | Relever la politique de rétention affichée dans le projet Convex |
| Lecture des variables | `deployment:env:view` absent de la clé | Accord requis pour inventorier les secrets avant une reprise |
| `FREEBUFF_EMAIL_OTP_API_KEY` | absente du déploiement Development | La poser dans *Settings → Environment Variables* (aucune valeur inventée) |
| `JWT_PRIVATE_KEY` / `JWKS` | installées le 06/12/2026 | Rien à faire sur Development ; les rétablir sur tout environnement restauré |
