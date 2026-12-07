# Inventaire du backend — candidat et Development

**Candidat de code :** `531b599884aedcd1522adc1d2fd4e22c5c8a769d`
**Déploiement Development :** `whimsical-kookabura-560`
**Production :** `formal-vulture-518` — **inventaire impossible sans clé Production** (§6).

## 1. Méthode

| Source | Commande | Portée |
|---|---|---|
| Déploiement Development | `npx convex function-spec` | Inventaire réel, 299 entrées |
| Code candidat | analyse statique de `src/convex/**/*.ts` | Exports et schéma |
| Schéma | `src/convex/schema.ts`, comparé à `origin/main` | Tables et index |

`function-spec --prod` **est ignoré** : le CLI répond « Ignoring `--prod` … using deployment from CONVEX_DEPLOY_KEY ». La clé active cible `dev:whimsical-kookabura-560`. Aucune conclusion Production ne peut donc être tirée de cette commande.

## 2. Inventaire réel du Development (`function-spec`)

**299 entrées :**

| Type | Nombre |
|---|---:|
| Query | 101 |
| Mutation | 124 |
| Action | 69 |
| Route HTTP (`HttpAction`) | 5 |
| **Total** | **299** |

**Visibilité :** 239 publiques, 55 internes, 5 routes HTTP (les routes n'ont pas d'identifiant de fonction ; elles exposent `/.well-known/jwks.json`, `/.well-known/openid-configuration`, etc.).

**Modules (63) — principaux :**

| Module | Fonctions |
|---|---:|
| `gamification` | 19 |
| `ovLibrary` | 19 |
| `ovSearch` | 16 |
| `learning` | 14 |
| `media` | 13 |
| `slang` | 12 |
| `subscriptions` | 11 |
| `analytics` | 10 |
| `mediaHub3`, `stats` | 8 |
| `aiConversation`, `mediaJobOps`, `ovAdmin`, `ovStudio` | 7 |
| `sessions` | 1 (`revokeAll`) |

`auth` expose 4 fonctions enregistrées par `@convex-dev/auth` : `signIn`, `signOut`, `store`, `isAuthenticated`. Elles n'apparaissent pas comme `export const` dans le code : c'est le montage `convexAuth(...)` qui les publie.

## 3. Inventaire du code candidat

- 292 instructions d'export dans 63 modules : **289 fonctions** (sept noms sont réutilisés dans des modules différents : `list` ×3, `trending`, `itunesAlbumTracks`, `translate`, `create`, `seed` ×2) et **3 routes HTTP** (`ovProxy:proxy`, `ovProxy:proxyOptions`, `lemonsqueezyWebhook:webhook`).
- Répartition : **235 publiques** (89 queries, 82 mutations, 64 actions), **54 internes** (41 mutations, 10 queries, 3 actions), 3 routes.
- Le déploiement en compte **299** : 289 fonctions du code + **4 `auth:*`** enregistrées par `@convex-dev/auth` + **`achievements:getMyAchievements`** générée par un helper = **294 identifiants**, plus **5 routes** (3 du code + 2 ajoutées par `auth.addHttpRoutes()`). **Aucune fonction du code n'est absente du Development** : le déploiement a bien reçu le candidat, y compris `sessions:revokeAll`.

## 4. Schéma et index

| Élément | `main` (`6693e6a`) | Candidat (`531b599`) | Delta |
|---|---:|---:|---|
| Tables | 54 | 54 | **0** |
| Index | 95 | 97 | **+2** |

Index ajoutés : `users.role`, `learningSessions.by_user_session_key`. Aucun index supprimé, aucune table ajoutée ou retirée, aucun champ retiré (3 lignes retirées dans le diff de `schema.ts` sont des reformatages, aucun `defineTable` ni `.index(` supprimé).

Les tables d'authentification (`authSessions`, `authRefreshTokens`, `authAccounts`…) viennent du composant `@convex-dev/auth`, pas du schéma applicatif ; elles existent déjà sur tout déploiement qui exécute `convexAuth`.

**Caractère additif :** ajouter un index est une opération en ligne supportée par Convex ; aucune donnée n'est déplacée ni supprimée. Le nouveau champ éventuel est optionnel (aucune validation `v.required` ajoutée).

## 5. Surface authentification et sessions

- `src/convex/auth/emailOtp.ts` : provider `Email` avec code à 6 chiffres, validité 15 min, envoi vers `https://auth.freebuff.app/send_otp` avec `x-api-key: FREEBUFF_EMAIL_OTP_API_KEY`, timeout 10 s. Sans clé : refus explicite, aucune simulation.
- `src/convex/auth.ts` + `auth.config.ts` : provider Convex Auth local (domaine `CONVEX_SITE_URL`) et `customJwt` Freebuff (`https://freebuff.com`).
- `src/convex/sessions.ts` (nouveau) : `sessions.revokeAll` supprime les sessions du compte authentifié et leurs jetons de rafraîchissement. Le jeton d'accès déjà émis reste valide jusqu'à son `exp` (60 min) — propriété du JWT, pas de la session serveur.
- `src/convex/users.ts` : `currentUser`, `setDailyGoal`, `setInterfaceLanguage`, `updateDisplayName`.

## 6. Production : ce qui manque pour comparer

Aucune clé Production n'est disponible. Les commandes qui produiraient l'inventaire réel, une fois la clé fournie :

```bash
# avec une clé limitée à formal-vulture-518
CONVEX_DEPLOY_KEY='prod:formal-vulture-518|<clé>' npx convex function-spec > /tmp/spec-prod.json
CONVEX_DEPLOY_KEY='prod:formal-vulture-518|<clé>' npx convex data            # tables + compteurs
CONVEX_DEPLOY_KEY='prod:formal-vulture-518|<clé>' npx convex env list        # noms seuls
CONVEX_DEPLOY_KEY='prod:formal-vulture-518|<clé>' npx convex export --prod --path /tmp/backup.zip
```

Ne jamais écrire la clé dans un fichier suivi, un rapport ou la conversation. La valeur `<clé>` ci-dessus est un emplacement, pas un secret.

**Permissions nécessaires :** `deployment:backups:create`, `deployment:data:view`, `deployment:env:view`, et la permission officielle de déploiement Production.

## 7. Protocole de comparaison (à exécuter dès la clé obtenue)

1. Exporter les deux inventaires : Development (déjà fait) et Production.
2. Comparer par identifiant : fonctions présentes seulement en Production (à conserver), seulement dans le candidat (additives), et de type différent (risque).
3. Comparer les arguments des fonctions publiques : un argument requis ajouté casse un client ancien ; un argument rendu optionnel est sûr.
4. Comparer le schéma : tables, index, validateurs. Toute suppression de champ ou d'index est bloquante.
5. Compter les lignes par table (`convex data`) pour vérifier qu'aucune migration ne détruit de données.
6. Vérifier la présence de `sessions:revokeAll` et des 4 fonctions `auth:*` en Production.
7. Sauvegarde vérifiée **avant** tout déploiement ; restauration d'essai sur un déploiement isolé si autorisé.
8. Ordre : déployer les fonctions additives → laisser Convex construire les index → vérifier les compteurs → smoke tests en lecture seule.

## 8. Rollback backend

Convex ne propose pas de « rollback de fonctions » en un clic depuis le CLI. Le rollback praticable est :

1. redéployer le commit précédent connu bon (`git checkout <sha>` puis `npx convex deploy`) ;
2. si des données ont été modifiées, restaurer la sauvegarde exportée (`npx convex import`) — opération destructive, donc **uniquement** avec autorisation et après vérification de la sauvegarde.

Tant que la sauvegarde Production n'est pas créée et vérifiée, aucun déploiement Production n'est autorisé : le rollback backend n'est pas praticable.
