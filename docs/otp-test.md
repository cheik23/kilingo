# Test OTP réel — procédure et preuves

> **Document historique.** Il décrit l'état d'une passe antérieure (candidat `85e2068` / `a225d8a`). L'état courant, le candidat `531b599` et la décision sont dans `docs/rapport-final-mission.md`.

**Date des preuves :** 6 décembre 2026 (Production), 7 décembre 2026 (candidat)
**Périmètre :** authentification e-mail par code à usage unique
(`src/convex/auth/emailOtp.ts`, Convex Auth `email-otp`).
**Aucun code OTP, jeton de session ou secret n'est écrit dans ce document.**

---

## 1. Ce que le test doit prouver

1. le formulaire d'inscription s'ouvre ;
2. une adresse de test contrôlée est acceptée ;
3. un message est réellement reçu dans la boîte de test ;
4. le message contient un code à six chiffres ;
5. le code saisi dans l'interface est accepté par le backend ;
6. le compte est créé ou récupéré ;
7. une session est créée ;
8. le profil est accessible ;
9. un rechargement du navigateur conserve la session ;
10. la déconnexion invalide la session ;
11. un refresh token révoqué est refusé.

Un test qui s'arrête à « le formulaire s'affiche » ne prouve rien. Un code
simulé ou une fixture ne remplace pas la réception réelle.

---

## 2. Prérequis

| Élément | Détail |
|---|---|
| Fournisseur | `FREEBUFF_EMAIL_OTP_API_KEY` posée **sur le déploiement Convex visé** |
| Boîte de test | compte mail.tm dédié (`MAILTM_ADDRESS` + `MAILTM_PASSWORD`) |
| Adresse de test | `PREVIEW_TEST_EMAIL`, **exactement** l'adresse de la boîte |
| Navigateur | Chromium Playwright (ou navigateur réel) |
| Preview protégée | `VERCEL_AUTOMATION_BYPASS_SECRET` (Protection Bypass for Automation) |

Ces valeurs vivent dans `.env.preview.e2e.local`, **ignoré par Git**, ou dans
les secrets GitHub. Ne jamais les coller dans un ticket, un rapport ou un
message.

Pour Development, la clé est **absente** au 6 décembre 2026 : le test est
déclaré bloqué, jamais réussi.

---

## 3. Procédure manuelle (navigateur)

1. Ouvrir `/auth`.
2. Fermer la porte de langue si elle s'affiche (Échap).
3. Saisir l'adresse de la boîte de test, envoyer le code.
4. Attendre le message ; relever le code **sans le journaliser**.
5. Saisir les six chiffres, valider.
6. Vérifier l'arrivée sur `/app` (ou l'onboarding).
7. Recharger : la session doit rester active.
8. Ouvrir le profil, vérifier les préférences et la langue.
9. Se déconnecter, puis tenter de réutiliser l'ancien refresh token : refus
   attendu.

## 4. Procédure automatisée

```bash
# Recette API + bundle (Development/Preview)
bun run verify:preview -- --json /tmp/api-preview.json

# Recette navigateur hébergée (nécessite les 4 variables locales)
bun run test:e2e:preview
```

La recette API effectue aussi des contrôles négatifs **sans envoyer d'e-mail** :
un code invalide doit être refusé, avec un message identique pour deux adresses
distinctes (pas d'énumération de comptes).

---

## 5. Preuves du 6 décembre 2026

### 5.1 Development / Preview candidat — BLOQUÉ (7 décembre 2026)

Sur le candidat `85e2068`, la recette API a été rejouée : le contrôle OTP
reste un **SKIP explicite**, avec le même motif. La clé Convex disponible
(`dev:whimsical-kookabura-560`) n'autorise pas `deployment:env:view` : la
variable ne peut pas être listée directement, seulement déduite du refus du
backend. Aucun code n'a été émis et aucun compte candidat n'a été créé ; le
navigateur a bien demandé un code, que le backend a refusé.

```console
$ bun run verify:preview
...
SKIP | auth.otp | Backend Development incomplet : variable FREEBUFF_EMAIL_OTP_API_KEY absente (configuration externe)
=== BILAN : 15 PASS · 0 FAIL · 1 SKIP ===
# code de sortie 3 — recette bloquée, pas un succès
```

Côté navigateur, `preview.e2e.ts` échoue au même endroit avec un message
explicite (« Impossible d'envoyer le code ») : 6 tests passent, l'OTP reste
**en échec (cause externe)**. En CI, la même étape est classée « BLOQUÉE »
quand le workflow la court-circuite ; ici elle s'exécute réellement.

### 5.1 bis Development / Preview — constat du 6 décembre 2026

```console
$ bun run verify:preview
...
PASS | auth.code-invalide | code invalide refusé · message identique pour deux adresses distinctes
SKIP | auth.otp | Backend Development incomplet : variable FREEBUFF_EMAIL_OTP_API_KEY absente (configuration externe)
...
=== BILAN : 15 PASS · 0 FAIL · 1 SKIP ===
# code de sortie 3 — recette bloquée, pas un succès
```

Conséquence : le parcours OTP du **candidat** ne peut pas être validé tant que
la clé n'est pas posée sur Development. Le test navigateur
`tests/e2e-preview/preview.e2e.ts` est bien exécuté, mais s'arrête au refus du
backend : il ne valide donc pas l'OTP et n'est pas compté comme réussi.

### 5.2 Production — fournisseur et parcours UI réels (ancien build, 6 décembre 2026)

Sur `https://kilingo-ten.vercel.app` (build Production existant, 24/10/2026) :

| Étape | Résultat observé |
|---|---|
| Formulaire `/auth` | affiché, titre « Entre dans le mouvement » |
| Envoi du code | succès, écran « Vérifie ta boîte mail » |
| Réception e-mail | **oui**, message réel dans la boîte mail.tm dédiée |
| Code à 6 chiffres | **oui** |
| Saisie dans l'interface | **oui** |
| Vérification backend | **succès**, redirection `/app` |
| Session | refresh token présent, session persistante après rechargement |
| Erreurs console / JS | aucune |
| API directe | `auth:signIn` → HTTP 200, jeton émis, `users:currentUser` → succès |

Un **compte de test isolé** a été créé en Production lors de ce test (adresse
masquée `ki***@euploading.com`). Les documents d'authentification associés
(`users`, `authSessions`, `authRefreshTokens`, codes de vérification) ont aussi
été créés ; aucune donnée d'apprentissage (progression, favori, carte SRS) n'a
été ajoutée. Le compte n'a pas été supprimé : toute suppression de données
Production exige une autorisation explicite. Cette écriture est en tension avec
la consigne §2.2 de la mission ; elle est déclarée ici sans être minimisée.

### 5.3 Révocation de session en Production — ÉCHEC

```text
POST /api/mutation  sessions:revokeAll  →  « Could not find public function »
POST /api/query     sessions:listMine   →  « Could not find public function »
POST /api/mutation  sessions:revoke     →  « Could not find public function »
```

Sur Development, `sessions:revokeAll` répond (`revoked: 0` sans session) et la
recette authentifiée vérifie qu'un refresh token révoqué est refusé. Sur
Production, le module `sessions` **n'existe pas** : la révocation de session et
la déconnexion globale ne peuvent pas fonctionner. C'est un critère NO-GO.

**Correction du 7 décembre 2026 :** `sessions:revoke` et `sessions:listMine`
n'ont jamais existé dans le code du candidat et ne sont appelées par aucun
écran. Les sondes Production précédentes interrogeaient donc des fonctions
inexistantes ; seule `sessions:revokeAll` est requise par le frontend et
manque réellement en Production.

---

## 6. Cas négatifs à couvrir avant GO

| Cas | Attendu | État |
|---|---|---|
| Code erroné | refus générique, pas de fuite technique | PASS (Development, recette API) |
| Code expiré | refus, possibilité de redemander | non exécuté séparément |
| Code réutilisé | refus après consommation | non exécuté séparément |
| Demandes répétées | limitation côté Convex Auth, message non distinctif | non testé sous charge |
| Erreur réseau | message compréhensible, pas de blocage | couvert par tests unitaires `authErrorMessage` |
| Fournisseur en échec | message générique, aucune variable interne affichée | couvert par `emailOtp.test.ts` |
| Code dans les logs | jamais | vérifié par test unitaire |

Les cas « expiré », « réutilisé » et « limitation » restent **NOT TESTED** sur
le parcours réel ; ils ne doivent pas être déclarés PASS.

---

## 7. Règles de sécurité

- Ne jamais journaliser le code, le jeton ou le mot de passe de boîte.
- Ne jamais afficher le nom d'une variable serveur dans l'interface : le
  message utilisateur reste générique (`src/lib/authErrorMessage.ts`).
- Ne jamais désactiver le SSO Preview pour tester : utiliser le bypass
  d'automatisation, transmis uniquement à l'origine Preview.
- Ne jamais réutiliser un code après validation.
- Après une restauration de base, décider explicitement du sort des sessions
  (`authSessions`, `authRefreshTokens`).
