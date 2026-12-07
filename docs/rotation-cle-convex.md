# Rotation de la clé Convex Development — statut et procédure

**Date :** 7 décembre 2026
**Clé concernée :** celle utilisée par Freebuff pour `whimsical-kookabura-560`
**Statut :** **NON RÉVOLUTIONNÉE — rotation impossible depuis cet environnement**, procédure propriétaire ci-dessous.

## 1. Identification sans révéler la valeur

| Propriété | Valeur |
|---|---|
| Empreinte SHA-256 (12 premiers caractères) | `a36f9749f5e6` |
| Longueur | 84 caractères |
| Portée déclarée par la clé | `dev:whimsical-kookabura-560` |
| Jeton présent | oui (partie après `\|`) |
| Déploiement réellement ciblé | **Development** `whimsical-kookabura-560` |

Cette empreinte permet de vérifier, après rotation, que la nouvelle clé est bien différente, sans jamais afficher ni transmettre la valeur.

## 2. Pourquoi la rotation n'est pas réalisable ici

1. **Aucune session navigateur** : `npx convex login` exige un navigateur ; la règle de l'environnement interdit de le lancer (`convex dev` interactif impossible).
2. **Création de clé = écriture d'un secret** : `npx convex deployment token create` afficherait la clé sur la sortie standard (comportement documenté par le CLI, non exécuté ici). L'écrire dans un fichier ou l'afficher violerait la règle « aucun secret dans les logs, rapports, commits ou conversations ». Il n'existe aucun outil de coffre-fort inscriptible dans cet environnement.
3. **Révocation prématurée interdite** : révoquer l'ancienne clé avant d'avoir vérifié la nouvelle couperait l'accès Development (et la CI Preview). La mission exige l'ordre inverse.
4. **Pas de liste des clés** : `convex deployment token` ne propose que `create` et `delete` (pas de `list`) ; identifier la clé compromise par son nom exige le tableau de bord.

## 3. Preuves d'exposition recherchées (sans réafficher le secret)

| Contrôle | Résultat |
|---|---|
| Fichiers suivis contenant un JWT | **0** (`git grep eyJ2MiI6` : 0) |
| `.env.local` suivi ? | Non — ignoré par `.gitignore:1` |
| Historique Git | 2 commits contiennent le fragment `eyJ2MiI6` : `4693586` (ajout de `convex-daily-challenge-recovery.md`) et `5493cf4` (retrait). Le fragment est **tronqué** (`eyJ2MiI6…`, 11 caractères) : aucune clé complète. |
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
8. Vérifications effectuées alors, sans afficher la clé :
   - `npx convex function-spec` (doit répondre pour `whimsical-kookabura-560`) ;
   - `npx convex env list` (doit lister les variables, preuve de `env:view`) ;
   - empreinte SHA-256 différente de `a36f9749f5e6`.
9. Une fois la nouvelle clé vérifiée, **révoquer l'ancienne** dans le tableau de bord (la clé encore listée à l'étape 3). Si l'interface permet de la retrouver par date de création ou dernière utilisation, c'est la plus ancienne encore active.
10. Confirmer la révocation : une requête avec l'ancienne clé doit être refusée. Cette vérification se fait côté propriétaire (ou par Freebuff si l'ancienne valeur est encore accessible dans un fichier local ignoré).

## 5. Ce qui reste possible sans rotation

- Lecture du code, typecheck, tests, lint, build : oui.
- `function-spec` sur Development : oui (299 fonctions observées).
- `env list` / écriture de `FREEBUFF_EMAIL_OTP_API_KEY` : **non** (`deployment:env:view` manquant).
- Export/sauvegarde Production : **non** (clé Development, permissions Production absentes).

La clé compromise reste en usage tant que la nouvelle n'est pas installée : c'est le seul compromis acceptable pour ne pas couper l'accès, et il est explicitement documenté ici.
