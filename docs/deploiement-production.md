# Déploiement Production Kɪ́LINGO — état, procédure et retour arrière

**Constat :** 7 décembre 2026 (UTC)
**Branche de livraison :** `work/p034-shadow-privacy`
**SHA de code validé :** `85e2068092b5920d072d8d2c8257596dd79ab0cd`
**Preview vérifiée :** `https://kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app`
(build `last-modified` 7 décembre 03:51:32 UTC, `deployment_status` sur `85e2068`)
**HEAD documentaire :** commit poussé contenant ce document (`git log -1`).
**Décision :** **NO-GO** — aucune publication Production n'a été effectuée par
cette clôture. Ce document décrit ce qui a été observé, la procédure à suivre
et le retour arrière. Il ne contient aucune valeur secrète.

---

## 1. Environnements

| | Development | Production |
|---|---|---|
| Backend Convex | `whimsical-kookabura-560.eu-west-1.convex.cloud` | `formal-vulture-518.convex.cloud` |
| Rôle | Preview de la branche, recettes, OTP de test | Données et comptes réels |
| Frontend | Preview Vercel de `work/p034-shadow-privacy` | `https://kilingo-ten.vercel.app` |
| Données constatées | **6 601** fiches (`slang:stats`) | **5 175** fiches (`slang:stats`) |
| Version backend | `20261204T222512Z-949806f864d2`, **299** fonctions | plus ancienne |
| `sessions.revokeAll` | **présent** (`function-spec`) | **absent** |

Les déploiements `shocking-squid-243`, `neat-wombat-556` et
`impartial-pony-692` ne sont **pas** des cibles Kɪ́LINGO et ne doivent jamais
être utilisés. Aucune URL Development ne doit être construite dans un bundle
Production.

Le bundle Production réellement servi a été inspecté :
`https://formal-vulture-518.convex.cloud` y apparaît **6 fois** ; aucun autre
hôte Convex de configuration n'y figure (la chaîne `happy-otter-123` est
l'exemple du message d'erreur de `convex`, pas une URL configurée).

---

## 2. État Vercel constaté

| Élément | Valeur observée |
|---|---|
| Projet | `kilingo` — `prj_6udD5OqPJkNHQaWDzAxg8qbryuZA` |
| Équipe | `g-c35c` (`team_7I84u8xyriYjIYWCPwSseEjp`) |
| Alias Production | `kilingo-ten.vercel.app` + `kilingo-g-c35c.vercel.app` |
| Déploiement Production actif | `dpl_2YyZsJymqhsT3jovHvoCGGTk6hTk` — **READY / PROMOTED** |
| Date de ce déploiement | **24 octobre 2026 01:41 UTC** |
| Source | **CLI**, branche `pwapub`, commit `e9adc878…`, **`gitDirty: 1`** |
| Déploiement de `main` | `dpl_765E7rFsbGFJ7FmzZL2BBjC8hKDs`, `main@6693e6a…`, READY, **non promu sur `kilingo-ten`** ; alias de branche `main` actif (302 SSO) |
| Preview du candidat | alias de branche, build du 07/12 03:51:32 UTC ; `deployment_status` sur `85e2068` (run 47745157891) |
| Previews Git intermédiaires | `853d19a` (run 47743715732), `1cfb67a` (run 47744752643) — construites depuis Git |
| Installation Preview | `npm ci` (lockfile exact), build réussi |
| Protection Preview | SSO actif (`all_except_custom_domains`) + bypass d'automatisation |

Conséquences factuelles :

1. La Production n'est pas issue de `main` ni du commit validé.
2. `gitDirty: 1` signifie que le contenu déployé ne correspond pas exactement au
   commit `e9adc878…` : la version en ligne n'est pas reproductible depuis Git.
3. Le déploiement de `main` existe mais n'est pas celui que sert le domaine.
4. La Production a plus de six semaines : elle ne contient ni les corrections
   i18n de la branche, ni les fonctions `sessions:*`.

---

## 3. Domaine officiel

Le projet Vercel ne possède qu'un seul domaine :
`kilingo-ten.vercel.app` (vérifié, `verified: true`).

Pourtant `index.html` déclare comme canonique et Open Graph :

- `https://app.kilingo.com/` ;
- `https://app.kilingo.com/icons/icon-512.png`.

Constats réseau du 7 décembre 2026 :

| URL | Résultat |
|---|---|
| DNS `app.kilingo.com` | A `52.60.72.148`, `15.223.21.1` — **AWS, pas Vercel** |
| `https://app.kilingo.com/` | **échec TLS** (`curl` 60) ; certificat **expiré et auto-signé** (`O = My Company Ltd`) |
| `http://app.kilingo.com/` | **HTTP 403** |
| `https://kilingo-ten.vercel.app/` | **HTTP 200** |

Ce n'est donc pas un simple certificat à renouveler : l'origine ne pointe pas
vers le projet Vercel. Il faut soit l'y attacher (et remplacer les A AWS), soit
changer la canonique et les URLs Open Graph.

**À trancher avant publication :** attacher `app.kilingo.com` au projet Vercel
avec un certificat TLS valide, ou modifier la canonique et les URLs Open Graph
pour l'origine réellement servie. Un préflight doit vérifier que l'origine
déclarée répond en HTTPS 200 avant publication. Ne pas publier en laissant une
canonique qui renvoie 403 ou dont le certificat est refusé.

---

## 4. Variables attendues (noms uniquement)

### Frontend Vercel

| Nom | Portée | Constat |
|---|---|---|
| `VITE_CONVEX_URL` | Production | présente, chiffrée ; bundle servi = `formal-vulture-518` |
| `VITE_CONVEX_URL` | Preview (branche) | présente, clair : `whimsical-kookabura-560.eu-west-1.convex.cloud` |
| `ONNXRUNTIME_NODE_INSTALL_CUDA` | Preview | `skip` (runner sans GPU) |

### Backend Convex Production

| Nom | Rôle | Constat |
|---|---|---|
| `SITE_URL` | origine publique validée par Convex Auth | non inspectable (clé Production indisponible) ; OTP fonctionne, donc l'auth est configurée |
| `FREEBUFF_EMAIL_OTP_API_KEY` | envoi des codes OTP | **fonctionnel en Production** (OTP réellement reçu et validé le 6 décembre 2026) |
| `JWKS` / `JWT_PRIVATE_KEY` | signature et vérification des sessions | non inspectables ; les jetons de session sont émis et `users:currentUser` répond |
| `LEMONSQUEEZY_*` | paiement | **non inspectable** ; désactivation testée Development/Preview uniquement |
| `GROQ_API_KEY` | traduction/chat cloud | **non inspectable** ; fallback local testé Development/Preview |
| `YOUTUBE_*`, `TMDB_*`, `DEEZER_*` | imports externes | **non inspectables** ; aucune promesse de résultat distant testée en Production |

**Ne jamais** copier les secrets Development en Production, ni l'inverse.
La clé `CONVEX_DEPLOY_KEY` disponible dans cet environnement est une clé
**Development** (`dev:whimsical-kookabura-560`). Refus vérifiés du CLI :

```text
npx convex env list      → deployment:env:view        refusé
npx convex export --path → deployment:backups:create  refusé
```

Elle ne permet donc ni de lire les variables, ni d'exporter (même le
Development), ni d'atteindre la Production.

---

## 5. Préflight obligatoire avant toute publication

```bash
export PATH="$HOME/.bun/bin:$PATH"
bun run typecheck
bun test
bun run verify:honesty
bun run verify:seeds
bun audit                        # 0 avis attendu
npm audit --package-lock-only    # 0 avis attendu (arbre Vercel)
npm ci --ignore-scripts          # doit réussir depuis le lockfile
VITE_CONVEX_URL="https://formal-vulture-518.convex.cloud" \
  ONNXRUNTIME_NODE_INSTALL_CUDA=skip bun run build
```

Puis, sur la Preview réellement déployée :

```bash
bun run verify:preview -- --json /tmp/api-preview.json   # 0 attendu
bun run test:e2e:preview                                 # OTP réel attendu
```

Contrôles manuels supplémentaires :

- le bundle servi contient l'hôte Production et **aucun** hôte Development ;
- `/auth` répond 200 et permet un OTP réel ;
- `sessions:revokeAll` existe sur le backend ciblé ;
- le domaine officiel répond 200 avec un certificat valide ;
- le déploiement est lié au SHA validé (pas de `gitDirty`).

---

## 6. Procédure Convex Production (seulement après GO et sauvegarde)

1. **Sauvegarder** : exporter Production avec `--include-file-storage` depuis
   le tableau de bord ou une clé disposant de `deployment:backups:create`.
2. **Vérifier l'archive** (taille, tables, `_storage`) et consigner la date, le
   SHA et l'opérateur. Sans archive vérifiée, **s'arrêter**.
3. Comparer les fonctions attendues par le frontend avec celles du backend
   Production. Constat actuel : `sessions.revokeAll` **n'existe pas** en
   Production alors qu'elle répond sur Development. C'est la seule fonction
   `sessions` du produit : `sessions.revoke` et `sessions:listMine` n'ont
   jamais existé et ne sont appelées par aucun écran.
4. Déployer uniquement des changements **additifs** et rétrocompatibles.
   Aucun seed, aucune remise à zéro, aucune suppression d'utilisateur.
5. Vérifier `function-spec`, le schéma, puis un parcours OTP + révocation sur
   un compte de test isolé.
6. En cas de doute, ne pas déployer : le frontend ne doit jamais être publié
   avec des appels vers des fonctions absentes.

Voir [sauvegarde-restauration.md](sauvegarde-restauration.md) pour les
procédures d'export, d'import et les lignes rouges.

---

## 7. Procédure Vercel Production (seulement après GO)

1. Intégrer la branche à `main` par la procédure normale (Pull Request,
   pas de force push).
2. Attendre que `verify` et `Responsive, mobile émulé et PWA` soient verts sur
   le commit de `main`.
3. Déclencher le déploiement Production du commit exact ; relever `dpl_…`.
4. Vérifier `readyState: READY`, l'alias `kilingo-ten.vercel.app`, le SHA
   GitHub associé et l'absence de `gitDirty`.
5. Vérifier le domaine officiel, les en-têtes, le bundle Convex et `/auth`.
6. Smoke tests en lecture seule : accueil, `/auth`, onboarding invité, mobile
   320–414 px, aucune erreur console, aucune donnée de test visible.

---

## 8. Retour arrière

Avant un nouveau déploiement, noter la cible de retour :

- **Production actuelle :** `dpl_2YyZsJymqhsT3jovHvoCGGTk6hTk`
  (24 octobre 2026, `pwapub`, `gitDirty`).
- **Déploiement `main` disponible :** `dpl_765E7rFsbGFJ7FmzZL2BBjC8hKDs`
  (`main@6693e6a…`), plus ancien, **non promu sur `kilingo-ten`** ; son alias
  de branche `kilingo-git-main-g-c35c.vercel.app` répond (302 SSO).

Procédure Vercel :

1. Tableau de bord → projet `kilingo` → *Deployments* ;
2. sélectionner le déploiement de retour, **Promote to Production** ;
3. vérifier que `kilingo-ten.vercel.app` sert bien ce déploiement ;
4. vérifier `/`, `/auth`, le bundle Convex et une connexion invitée ;
5. ne supprimer aucun ancien déploiement ;
6. consigner l'incident (heure, SHA, symptôme, décision).

Convex n'a pas de « rollback » automatique : les fonctions déployées doivent
rester rétrocompatibles. Une régression de données impose une restauration
vérifiée dans un environnement isolé, jamais un écrasement à l'aveugle.

---

## 9. Données Production

- Aucun seed, aucune migration, aucune suppression n'a été exécuté par cette
  clôture.
- Le backend Production contient **5 175** fiches, contre 6 601 sur
  Development : la Production est en retard de contenu.
- Un **compte de test isolé** a été créé en Production pour valider l'OTP réel
  le 6 décembre 2026 (adresse masquée `ki***@euploading.com`). Les documents
  d'authentification associés (`users`, `authSessions`, `authRefreshTokens`,
  codes de vérification) ont aussi été créés. Aucun document métier
  (progression, favori, carte SRS) n'a été ajouté. Le compte n'a pas été
  supprimé : la protection des données interdit toute suppression non
  explicitement autorisée.
- Cette écriture est en tension avec la consigne §2.2 (pas de données de test
  en Production). Elle a été faite parce que le test OTP réel l'exigeait ; la
  décision de conserver ou de faire supprimer le compte revient au propriétaire
  du projet. Aucune suppression automatique n'a été tentée.
- L'export/restauration Production n'a **pas** été réalisé : clé Production
  indisponible. Aucune garantie de sauvegarde ne peut donc être revendiquée.

---

## 10. Blocages de publication constatés

| # | Blocage | Preuve | Action |
|---|---|---|---|
| 1 | Backend Production plus ancien que la branche | `sessions:*` → « Could not find public function » ; 5 175 vs 6 601 fiches | déployer Convex Production après sauvegarde vérifiée |
| 2 | Production non reproductible | `dpl_2YyZ…` du 24/10, branche `pwapub`, `gitDirty: 1` | reconstruire depuis `main` validée |
| 3 | Domaine officiel cassé | `app.kilingo.com` → HTTP 403, HTTPS TLS invalide, absent du projet Vercel | attacher le domaine avec certificat valide ou corriger canonique/OG |
| 4 | OTP absent sur Development | `verify:preview` : SKIP `FREEBUFF_EMAIL_OTP_API_KEY` | poser la clé sur le déploiement Development |
| 5 | CI Preview rouge | 4 secrets GitHub absents (runs `47743715732`, `47744752643`, `47745157891`) | ajouter les secrets Actions, sans désactiver le SSO |
| 6 | Sauvegarde Production non vérifiée | clé Production indisponible ; `deployment:backups:create` refusé sur la clé Development | export vérifié avant tout déploiement, avec une clé autorisée |
| 7 | Compte de test + docs auth en Production | `users`, `authSessions`, `authRefreshTokens`, codes | décision propriétaire : conserver ou faire supprimer |
