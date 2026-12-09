# Rotation de la clé Convex Development — statut et procédure

**Date :** 8 décembre 2026 (document créé le 7 décembre 2026)
**Clé concernée :** celle utilisée par Freebuff pour `whimsical-kookabura-560`
**Statut :** **NOUVELLE CLÉ VALIDÉE le 8 décembre 2026 — ancienne clé non révoquée, en attente de validation humaine.**
**Nom de l'ancienne clé (8 décembre 2026) :** **NON IDENTIFIABLE depuis Freebuff** — voir §8 ; aucune révocation faite.
**Contrôle du 7 décembre 2026 :** l'ancienne clé était encore enregistrée (empreinte `a36f9749f5e6`) et refusée par l'API — la nouvelle clé n'était pas installée à cette date (§6).
**Contrôle du 8 décembre 2026 :** nouvelle clé enregistrée (empreinte `dc5b1503c3dc`), authentification et lecture Development réussies sur `whimsical-kookabura-560` ; la commande avec `--deployment` explicite échoue très probablement à cause du bug CLI connu #618 (explication inférée, voir §7), contournement au §7.

## 1. Identification sans révéler la valeur — ancienne clé (7 décembre 2026)

| Propriété | Valeur |
|---|---|
| Empreinte SHA-256 (12 premiers caractères) | `a36f9749f5e6` |
| Longueur | 84 caractères |
| Portée déclarée par la clé | `dev:whimsical-kookabura-560` |
| Partie après le séparateur | présente (56 caractères) |
| Déploiement réellement ciblé | **Development** `whimsical-kookabura-560` |
| Clé courante (8 décembre 2026) | empreinte `dc5b1503c3dc` — voir §7 |

Cette empreinte permet de vérifier, après rotation, que la nouvelle clé est bien différente, sans jamais afficher ni transmettre la valeur.

## 2. Pourquoi la rotation n'était pas réalisable depuis cet environnement (7 décembre 2026)

1. **Aucune session navigateur** : `npx convex login` exige un navigateur ; la règle de l'environnement interdit de le lancer (`convex dev` interactif impossible).
2. **Création de clé = écriture d'un secret** : `npx convex deployment token create` afficherait la clé sur la sortie standard (comportement documenté par le CLI, non exécuté ici). L'écrire dans un fichier ou l'afficher violerait la règle « aucun secret dans les logs, rapports, commits ou conversations ». Il n'existe aucun outil de coffre-fort inscriptible dans cet environnement.
3. **Révocation prématurée interdite** : révoquer l'ancienne clé avant d'avoir vérifié la nouvelle couperait l'accès Development (et la CI Preview). La mission exige l'ordre inverse.
4. **Pas de liste des clés** : `convex deployment token` ne propose que `create` et `delete` (pas de `list`) ; identifier la clé compromise par son nom exige le tableau de bord.

## 3. Preuves d'exposition recherchées (sans réafficher le secret)

| Contrôle | Résultat |
|---|---|
| Clé de déploiement complète dans un fichier suivi | **Aucune** : aucune clé complète et aucun fragment de la partie secrète n'est cité ; le JWT de `tests/convexSecurity.integration.test.ts:1488` est un fixture synthétique, différent de la clé active. |
| `.env.local` suivi ? | Non — ignoré par `.gitignore:1` |
| Historique Git | 2 commits contiennent un préfixe base64 tronqué (11 caractères) : `4693586` (ajout de `convex-daily-challenge-recovery.md`) et `5493cf4` (retrait). Le préfixe est **tronqué** : aucune clé complète, aucun fragment reproduit ici. |
| Clé complète dans un fichier de travail | Aucune trace trouvée hors `.env.local` (ignoré) |
| Incident de la passe précédente | La valeur complète a été imprimée dans une sortie d'outil : la clé **doit être considérée comme compromise**, même si aucun fichier suivi ne la contient. |

Aucun force push ni réécriture d'historique n'est justifié : le secret n'est pas dans un blob suivi.

## 4. Procédure propriétaire (exacte)

1. Ouvrir le tableau de bord Convex du projet **kilingo**.
2. Sélectionner le déploiement **Development** `whimsical-kookabura-560`.
3. Aller dans **Settings → Deploy Keys** (ou l'équivalent « clés de déploiement »).
4. Créer une clé nommée par exemple `freebuff-2026-12`, limitée à **ce seul déploiement**. Si l'interface propose des portées, accorder au minimum la lecture/écriture des variables d'environnement (`deployment:env:view`, `deployment:env:write`) et le déploiement de fonctions.
5. **Ne pas révoquer l'ancienne tout de suite** : d'abord installer la nouvelle.
6. Dans Freebuff : **Settings → Project settings → Secrets**, remplacer `CONVEX_DEPLOY_KEY` par la nouvelle valeur. Ne jamais la coller dans la conversation. Mettre aussi à jour `.env.local` (ignoré par Git) ou en retirer l'ancienne valeur, et supprimer toute copie locale de l'ancienne clé (presse-papiers, fichier temporaire, historique de shell).
7. Envoyer un nouveau message pour ouvrir une session : la clé n'arrive dans les commandes qu'au tour suivant.
8. Vérifications à effectuer alors, sans afficher la clé :
   - `npx convex function-spec` (doit répondre pour `whimsical-kookabura-560`) ;
   - `npx convex env list` (doit lister les variables, preuve de `env:view`) ;
   - empreinte SHA-256 différente de `a36f9749f5e6`.
9. Une fois la nouvelle clé vérifiée **et la validation humaine obtenue**, **révoquer l'ancienne** dans le tableau de bord (la clé encore listée à l'étape 3). Lire son **nom** et sa date dans la liste ; ne pas déduire « la plus ancienne encore active » sans confirmation du propriétaire (§8).
10. Confirmer la révocation : une requête avec l'ancienne clé doit être refusée. Cette vérification se fait côté propriétaire (ou par Freebuff si l'ancienne valeur est encore accessible dans un fichier local ignoré).

## 5. Ce qui reste possible — état observé avant le 7 décembre 2026

**Section historique.** Entre le contrôle du §6 (7 décembre, ancienne clé refusée) et l'installation de la nouvelle clé validée au §7, plus aucune opération Convex authentifiée n'était possible via Freebuff.

- Lecture du code, typecheck, tests, lint, build : oui (hors Convex).
- `function-spec` sur Development : oui à cette date (299 fonctions observées) — non rejouable aujourd'hui. La source d'identifiants utilisée alors n'a pas été revérifiée : ne pas en conclure que la valeur actuelle a déjà fonctionné.
- `env list` / écriture de `FREEBUFF_EMAIL_OTP_API_KEY` : **non** (`deployment:env:view` manquant ou non démontrable).
- Export/sauvegarde Production : **non** (clé Development, permissions Production absentes).

La nouvelle clé est validée (§7). L'ancienne, compromise, reste à révoquer après validation humaine (§4).

## 6. Encadré historique — contrôle du 7 décembre 2026

À cette date, le secret enregistré était **encore l'ancienne clé** (empreinte `a36f9749f5e6`, identique au §1) et la commande imposée échouait en `401 AccessTokenInvalid: Access Token could not be decoded` — aucun nom retourné, URL correcte `/api/deployment/whimsical-kookabura-560/team_and_project`. La permission `deployment:env:view` n'était donc pas démontrable. La cause exacte de l'échec (valeur mal copiée, révoquée ou d'un autre format) n'a pas été établie.

Aucune variable, donnée, clé ou ressource Production n'a été touchée ; la valeur citée dans la conversation n'a été ni installée ni réutilisée (comparaison d'égalité, sans affichage) et doit être considérée comme exposée.

## 7. Validation de la nouvelle clé — 8 décembre 2026

Nouvelle deploy key créée par le propriétaire et enregistrée dans **Settings → Project settings → Secrets** sous `CONVEX_DEPLOY_KEY`. Vérification strictement en lecture seule ; aucune valeur ni fragment de valeur affiché.

| Contrôle | Résultat |
|---|---|
| Secret accessible dans l'environnement de l'agent | **OUI** — présent, non vide (84 caractères) |
| Empreinte SHA-256 (12 premiers caractères) | `dc5b1503c3dc` — **différente** de l'ancienne `a36f9749f5e6` |
| Copie locale ignorée `.env.local` | même empreinte `dc5b1503c3dc` que l'environnement (comparaison sans affichage) ⇒ réussite attribuable à la nouvelle clé, indépendamment de la précédence env/dotenv |
| Portée encodée dans la clé | `dev:whimsical-kookabura-560` — Development, cible exacte |
| Structure | base64 valide (padding final présent) décodant 41 octets de JSON avec l'unique champ `v2` (32 caractères hexadécimaux) — cohérent avec une clé complète |
| Authentification et lecture, portées par la clé seule | **RÉUSSIE** — `convex env list --names-only` sans sélecteur explicite, code de sortie 0 |
| Variables retournées | **4 noms** : `JWKS`, `JWT_PRIVATE_KEY`, `SITE_URL`, `VLY_CONVEX_AUTH_ISSUER` — aucune valeur lue ni affichée |
| Commande imposée avec `--deployment whimsical-kookabura-560` | **ÉCHEC** — `401 AccessTokenInvalid: Access Token could not be decoded` |
| Déploiement réellement visé | **OUI, `whimsical-kookabura-560`** (inféré : aucune commande en lecture seule n'affiche le nom du déploiement sans compte) : la clé encode ce déploiement, `CONVEX_DEPLOYMENT`/`CONVEX_DEPLOYMENT_TOKEN` et `.env.local` n'en fournissent aucun autre, et l'URL de la requête en échec est `/api/deployment/whimsical-kookabura-560/team_and_project` |
| Production / `formal-vulture-518` | jamais approchés |

**Cause la plus probable de l'échec de la commande imposée :** comportement cohérent avec le bug CLI connu [convex-backend#618](https://github.com/convex/convex-backend/issues/618) — avec `CONVEX_DEPLOY_KEY` défini *et* un `--deployment` explicite, la CLI passe par le chemin de résolution de compte (`team_and_project`) au lieu d'utiliser la clé, d'où le 401 de décodage. L'issue qualifie elle-même cette explication d'inférée (en-tête d'autorisation non inspecté), et une clé limitée au déploiement peut aussi ne pas posséder les droits team/project exigés par ce chemin. Reproduit à l'identique avec la CLI épinglée 1.46.0 et la dernière 1.51.1 : le défaut n'est pas corrigé côté client à cette date.

**Contournement validé (lecture seule) :** laisser la clé sélectionner le déploiement, c'est-à-dire `npx convex env list --names-only` **sans** `--deployment`, avec `CONVEX_DEPLOYMENT` et `CONVEX_DEPLOYMENT_TOKEN` absents. Rejoué deux fois : mêmes 4 noms, code 0.

**Interdictions respectées :** aucune variable modifiée, aucune clé supprimée ni révoquée, aucun déploiement de code, aucune migration, aucune écriture en base, aucune opération Production. L'ancienne clé reste active jusqu'à la validation humaine.

## 8. Nom de l'ancienne clé — identification négative (8 décembre 2026)

**Résultat : le nom exact de l'ancienne Deploy Key n'est pas identifiable depuis Freebuff. Aucune clé n'a été supprimée ni révoquée.**

| Source inspectée | Résultat |
|---|---|
| Ce document (§1, §3, §6) | empreinte et portée seulement ; aucun nom |
| `docs/rapport-final-mission.md` §18.1 et historique Git (commits, blobs inaccessibles) | l'incident décrit la valeur exposée, jamais un nom ; aucun nom de clé enregistré |
| Secrets Freebuff | seul le nom de la variable `CONVEX_DEPLOY_KEY` est exposé ; le nom de la Deploy Key côté Convex ne l'est pas |
| Valeur de la clé | ne porte pas le nom : préfixe `dev:whimsical-kookabura-560`, puis jeton opaque ; le nom est une métadonnée serveur (format documenté `dev:happy-animal-123|…`) |
| CLI Convex 1.51.1 | `convex deployment token` ne propose que `create` et `delete` ; aucune commande `list` ; ces commandes exigent une session `convex login` et ne s'exécutent pas avec une `CONVEX_DEPLOY_KEY` |
| API Management `GET /deployments/{nom}/list_deploy_keys` | refusée avec l'en-tête de clé de déploiement (`401 MissingAccessToken`) ; l'OpenAPI réserve cette route aux PAT, Team Tokens et tokens OAuth. Elle ne renvoie que des métadonnées (nom, création, dernière utilisation), jamais la valeur |
| API de déploiement `https://whimsical-kookabura-560.convex.cloud/api/v1/list_deploy_keys` | route absente de l'API de déploiement (`404` sur l'URL canonique utilisée par la CLI) |
| Portée observée de la clé courante | `deployment:env:view` autorisé (`env list` code 0) ; `deployment:deploy` non testé ; `deployment:data:view` et `deployment:usage:view` refusés ; aucun droit `deployment:auditLog:view` démontré |
| Journal d'audit | table `_deployment_audit_log` refusée (`deployment:data:view`) ; `GET /api/v1/list_audit_log_events` sur l'URL canonique : `404` avec cette clé, sans puis avec `from=0`, cause non établie ; le journal au niveau équipe exige un Team Token/PAT |
| Session Convex de l'agent | `~/.convex/config.json` absent : aucun token de compte, donc aucune lecture au niveau équipe |

**Ce qui manque :** la liste des Deploy Keys du déploiement, lisible dans **Settings → Deploy Keys** du tableau de bord Convex (ou avec un PAT/Team Token en lecture). Le propriétaire y voit le nom, la date de création et la dernière utilisation. La clé exposée est celle qui était installée dans Freebuff avant le 8 décembre 2026 ; la nouvelle clé est celle créée le 8 décembre. Le nom exact ne peut pas être déduit de la valeur ni de l'historique : il doit être lu dans cette liste. Si plusieurs clés anciennes existent, Freebuff ne peut pas les distinguer : ne révoquer qu'après confirmation visuelle du propriétaire.

**Aucune suppression, aucune modification de secret, aucune valeur ni fragment affiché.** Les contrôles de métadonnées ci-dessus sont en lecture seule et n'ont renvoyé aucun secret.

## 9. Accès requis pour lire les compteurs du dry-run — 9 décembre 2026

**État : blocage.** La clé de déploiement courante permet `deployment:deploy`
(déploiement réussi) et `deployment:env:view` (`env list` code 0). Deux refus
exacts ont été observés le 9 décembre 2026 :

| Commande | Refus |
|---|---|
| `npx convex run guestCleanup:purgeInactiveGuests '{"dryRun":true}'` | `deployment:functions:runInternalMutations` |
| `npx convex data guestCleanupRuns` | `deployment:data:view` |

Les compteurs réels de la purge DRY-RUN ne peuvent donc pas être lus depuis
Freebuff. Il faut une clé qui porte **à la fois** l'exécution des mutations
internes et la lecture des données, sans aucun droit d'écriture.

**Ce qui est demandé au propriétaire — un accès STRICTEMENT en lecture :**

1. Tableau de bord Convex → projet **kilingo** → déploiement **Development**
   `whimsical-kookabura-560` → **Settings → Deploy Keys**.
2. Créer une clé nommée par exemple `freebuff-lecture-2026-12`.
3. Lui accorder **uniquement** :
   `deployment:data:view` (lire `guestCleanupRuns`) et
   `deployment:functions:runInternalMutations` (lancer le DRY-RUN interne).
   Ne PAS accorder `deployment:deploy`, `deployment:env:write` ni
   `deployment:data:write` : cette clé ne doit rien pouvoir modifier. Le
   DRY-RUN ne supprime aucun compte, mais il écrit une ligne de journal
   agrégée dans `guestCleanupRuns` ; c'est son seul effet de bord.
4. Ne pas révoquer la clé de déploiement existante : elle sert à déployer.
5. Dans Freebuff : **Settings → Project settings → Secrets**, remplacer
   `CONVEX_DEPLOY_KEY` par la clé de lecture, ou — préférable — enregistrer
   la nouvelle valeur sous un nom distinct si l'environnement le permet.
   Ne jamais coller la valeur dans la conversation.
6. Envoyer un nouveau message : la clé n'arrive dans les commandes qu'au
   tour suivant.

**Commandes de lecture à exécuter alors (aucune écriture) :**

```bash
npx convex run guestCleanup:purgeInactiveGuests '{"dryRun":true}'
```

Puis lire la dernière ligne de `guestCleanupRuns`. La fonction crée une
ligne de journal à chaque appel ; un appel DRY-RUN ne supprime rien.

**Portées à ne jamais accorder à cette clé de lecture :**
`deployment:deploy`, `deployment:env:write`, `deployment:delete`,
`deployment:data:write`. Le déploiement et la purge active restent des
opérations séparées, validées par un humain.

**Rappel :** aucune valeur, aucun fragment et aucun nom de secret n'est
affiché dans ce document. L'ancienne clé compromise reste non révoquée
(§8) en attente de la validation humaine.
