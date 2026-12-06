/* Détection volontairement conservatrice : un mot français technique isolé
   dans une valeur lingala/wolof est signalé comme emprunt à relire. Cette
   liste est versionnée pour que le chiffre du rapport soit reproductible ;
   elle ne remplace pas une relecture par un locuteur natif. */
import { COMPLETION } from "../src/lib/i18n.completion";
import { SCREEN_COPY } from "../src/lib/i18n.screen";
import { SCREEN_EXTRA } from "../src/lib/i18n.screen.extra";
import { SCREEN_FIXES } from "../src/lib/i18n.screen.fixes";

const WORDS = [
  "fichier", "serveur", "sous-titre", "classement", "compte", "connexion",
  "déconnexion", "paramètre", "réglage", "écran", "bouton", "message",
  "erreur", "version", "langue", "traduction", "recherche", "résultat",
  "profil", "utilisateur", "données", "sauvegarde", "chargement",
  "téléchargement", "vidéo", "audio", "image", "source", "destination",
  "application", "page", "tableau", "session", "notification", "abonnement",
  "paiement", "crédit", "premium", "badge", "niveau", "points", "score",
  "question", "réponse", "exemple", "expression", "mémoire", "fiche",
  "épisode", "série", "saison", "film", "musique", "artiste", "titre",
  "description", "date", "heure", "minute", "seconde", "volume", "lecture",
  "pause", "suivant", "précédent", "fermer", "ouvrir", "enregistrer",
  "supprimer", "modifier", "ajouter", "choisir", "sélectionner", "confirmer",
  "annuler", "continuer", "terminer", "commencer", "créer", "partager",
  "inviter", "rejoindre", "quitter", "attendre", "essayer", "réessayer",
  "indice", "indices", "défi", "leçon", "exercice", "progrès", "objectif",
  "récompense", "classement", "niveau", "compte", "mot de passe",
];
const RE = new RegExp(`\\b(${WORDS.map((w) => w.replace(/ /g, "\\s+")).join("|")})\\b`, "i");

const values: Record<string, Set<string>> = { ln: new Set(), wo: new Set() };
for (const lang of ["ln", "wo"] as const) {
  for (const [key, value] of Object.entries(COMPLETION[lang] ?? {})) {
    if (RE.test(value)) values[lang].add(`completion:${key}`);
  }
  for (const [name, map] of [
    ["copy", SCREEN_COPY],
    ["extra", SCREEN_EXTRA],
    ["fixes", SCREEN_FIXES],
  ] as const) {
    for (const [key, value] of Object.entries(map[lang] ?? {})) {
      if (RE.test(value)) values[lang].add(`screen:${name}:${key}`);
    }
  }
}
for (const lang of ["ln", "wo"] as const) {
  console.log(`${lang}: ${values[lang].size}`);
  for (const key of [...values[lang]].sort().slice(0, 15)) console.log(`  ${key}`);
}
