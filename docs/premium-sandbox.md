# Premium & paiement — recette Sandbox Lemon Squeezy

> **Aucun paiement réel n'est autorisé dans cette recette.** Le mode test
> Lemon Squeezy encaisse des cartes de test, jamais de l'argent réel. Aucune
> clé, aucun secret et aucune valeur de carte ne doit être écrit dans le
> dépôt, un journal, une capture ou ce document.

## 1. Ce qui est déjà vrai sans prestataire (VÉRIFIÉ le 6 décembre 2026)

Sur Development `whimsical-kookabura-560` :

- `subscriptions:getMyPremiumStatus` renvoie `isPremium: false`,
  `hasSubscription: false`, `status: null` pour un invité ;
- `subscriptions:getMySubscriptions` renvoie `[]` ;
- `lemonsqueezy:inspectProvider` renvoie `hasApiKey: false` et
  `hasWebhookSecret: false` ;
- `lemonsqueezy:createCheckoutSession` renvoie
  `{ ok: false, reason: "not_configured" }` — aucune redirection ; une
  origine non configurée est refusée (`invalid_origin`), jamais utilisée
  comme `redirect_url` ;
- `POST https://whimsical-kookabura-560.eu-west-1.convex.site/lemonsqueezy/webhook`
  sans signature renvoie **503 `no_secret`** (ou 401 `missing_signature` si un
  secret existe) et n'écrit rien.

Ces faits sont rejoués par `tests/e2e-local/premium.e2e.ts` et par
`scripts/verify-premium-locks.mjs` (`bun run verify:locks`). La matrice
d'accès (`active`, `trialing`, `cancelled`, `past_due`, `expired`, avec date
future/passée/absente) et l'isolation entre comptes sont figées dans
`tests/subscriptions.integration.test.ts` ; l'allowlist de retour de
paiement est testée dans `tests/paymentOrigin.test.ts`. Politique de date :
un statut `cancelled`/`past_due` **sans date de fin connue refuse l'accès**
(fail-closed) ; `active` et `trialing` restent autorisés car le prestataire
les déclare valides.

Les points d'entrée réels sont exercés dans
`tests/premiumGates.integration.test.ts` : `aiConversation.startConversation`
refuse un personnage verrouillé, `learning.setFocus` refuse deux langues à un
compte gratuit sans écrire, et le quota Shadow s'arrête à cinq analyses. Un
changement de fuseau après usage ne rouvre pas un second quota le même jour
UTC.

## 2. Variables nécessaires (jamais inventées)

| Variable | Rôle | Obligatoire |
|---|---|---|
| `LEMONSQUEEZY_API_KEY` | lecture de l'API (variante, prix, abonnement) | oui |
| `LEMONSQUEEZY_WEBHOOK_SECRET` | vérification HMAC du webhook | oui |
| `LEMONSQUEEZY_VARIANT_ID` | variante Premium vendue | oui pour un checkout |
| `LEMONSQUEEZY_STORE_ID` | boutique Lemon Squeezy | oui pour un checkout |
| `LEMONSQUEEZY_TEST_MODE` | `true` = checkout/abonnement de test | recommandé en Sandbox |
| `APP_URL` | origine de retour après paiement, **allowlistée** avec `SITE_URL` | recommandé |
| `SITE_URL` | origine du frontend (auth) | déjà nécessaire |

À poser dans **Convex → Development → Settings → Environment Variables**
(jamais dans Git). En local, un fichier ignoré peut les contenir pour un
script de diagnostic, mais la recette se fait sur le déploiement.

## 3. Préparer la Sandbox

1. Dans Lemon Squeezy, activer le **mode test** de la boutique.
2. Créer un produit « Kɪ́LINGO Premium » mensuel avec essai de 7 jours et un
   prix **identique** à `PREMIUM.monthlyEur` (`src/lib/pricing.ts`) ; une
   divergence est refusée par `price_mismatch`.
3. Relever la variante et la boutique, puis poser les cinq variables
   ci-dessus (`TEST_MODE=true`).
4. Redéployer les fonctions (`convex dev --once` sur Development) pour que
   l'action Node lise les nouvelles variables.
5. Vérifier `lemonsqueezy:inspectProvider` : `hasApiKey: true`,
   `hasWebhookSecret: true`, `matchesDisplayedPrice: true`, `testMode: true`.

## 4. Webhook

- URL : `https://<deployment>.convex.site/lemonsqueezy/webhook`
- Événements traités : `subscription_created`, `subscription_updated`,
  `subscription_cancelled`, `subscription_expired`,
  `subscription_payment_failed`.
- La signature `X-Signature` est un HMAC SHA-256 **hexadécimal** du corps
  brut. La route transmet le corps intact ; toute la décision est dans
  `lemonsqueezy:processWebhook`.
- Contrôle local sans appel prestataire :

```bash
bun test tests/webhookSignature.test.ts
```

  Il prouve : bonne signature acceptée, corps altéré refusé, autre secret
  refusé, longueur invalide refusée, secret ou signature absents refusés.

## 5. Scénario Sandbox (à exécuter seulement quand les clés existent)

1. **Achat** : compte invité → `/app/space` → offre Premium → checkout
   Sandbox → carte de test officielle Lemon Squeezy.
2. Attendre le webhook `subscription_created` ; vérifier en base
   `subscriptions` (statut `active`, `testMode: true`) et
   `getMyPremiumStatus` (`isPremium: true`).
3. **Accès** : vérifier les trois portes (langues, Shadow, personnages IA)
   avec le compte Premium, puis avec un compte gratuit.
4. **Annulation** : annuler depuis le portail ; le webhook
   `subscription_cancelled` doit laisser `isPremium` vrai jusqu'à
   `currentPeriodEnd`, puis faux après expiration.
5. **Échec de paiement** : `subscription_payment_failed` → `past_due`,
   accès conservé pendant la période de grâce selon la règle
   `src/convex/subscriptions.ts`.
6. **Rejeu** : renvoyer le même webhook → `duplicate`, aucune double
   écriture (idempotence par empreinte SHA-256 du corps).
7. **Signature forgée** : envoyer un corps `active` non signé → 401/503,
   aucun abonnement créé.

## 6. Ce qui ne doit jamais être fait

- Utiliser une carte réelle, ou considérer un paiement Sandbox comme un
  revenu.
- Écrire `LEMONSQUEEZY_*` dans Git, `.env.example` (les valeurs restent
  vides), un rapport ou une capture.
- Activer Premium manuellement en base pour « simuler » un achat : cela
  contourne le webhook et ne prouve rien.
- Déployer ces variables en Production sans autorisation écrite.

## 7. Blocage actuel

Aucune clé Lemon Squeezy n'est disponible dans cet environnement. Les
étapes 3 à 7 restent donc **BLOCKED — dépendance externe**, pas « validées ».
Le code, les refus sans configuration et la vérification de signature sont,
eux, testés.
