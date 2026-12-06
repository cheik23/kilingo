#!/usr/bin/env node
/**
 * GÉNÈRE LE MÉDIA DE TEST DÉTERMINISTE DE SHADOW (3 min 49 = 229 s)
 *
 * Le média fourni par l'utilisateur n'est pas présent dans le workspace.
 * Ce script produit donc un WAV reproductible de 229 s, avec un bip court
 * à chaque début de segment (fréquence différente par segment) : le banc
 * Playwright peut vérifier que le texte affiché correspond au repère
 * sonore, sans prétendre avoir testé le fichier original.
 *
 * Sortie (idempotente, réexécutable) :
 *   tests/fixtures/shadow-229s.wav  — PCM 8 kHz, 8 bits, mono (~1,8 Mo)
 *   tests/fixtures/shadow-229s.srt  — les mêmes repères en sous-titres
 *
 * Aucun réseau, aucune dépendance : Node standard.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(HERE, "../tests/fixtures");
const DURATION = 229; // 3:49
const RATE = 8_000;

/** Repères exigés par la mission + texte numéroté (aucune ambiguïté). */
export const CUES = [
  { id: 0, start: 0, end: 4.2, text: "On commence au début", freq: 440 },
  { id: 1, start: 10, end: 14.5, text: "Dix secondes plus tard", freq: 480 },
  { id: 2, start: 59, end: 63.4, text: "Cinquante-neuf secondes", freq: 520 },
  { id: 3, start: 93, end: 97.2, text: "Une minute trente-trois", freq: 560 },
  { id: 4, start: 129, end: 133.8, text: "Deux minutes neuf", freq: 600 },
  { id: 5, start: 144, end: 148.1, text: "Deux minutes vingt-quatre", freq: 640 },
  { id: 6, start: 225, end: 229, text: "La fin du média", freq: 680 },
];

function srtTime(seconds) {
  const ms = Math.round((seconds % 1) * 1000);
  const total = Math.floor(seconds);
  const h = String(Math.floor(total / 3600)).padStart(2, "0");
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${h}:${m}:${s},${String(ms).padStart(3, "0")}`;
}

const totalSamples = DURATION * RATE;
const data = Buffer.alloc(totalSamples, 128); // 8-bit PCM : silence = 128

for (const cue of CUES) {
  const beepSamples = Math.round(0.32 * RATE);
  const from = Math.round(cue.start * RATE);
  for (let i = 0; i < beepSamples && from + i < totalSamples; i += 1) {
    // Enveloppe douce pour éviter les clics, amplitude modérée.
    const env = Math.sin((Math.PI * i) / beepSamples);
    const value = Math.sin((2 * Math.PI * cue.freq * i) / RATE) * 0.22 * env;
    data[from + i] = Math.max(0, Math.min(255, Math.round(128 + value * 127)));
  }
}

const header = Buffer.alloc(44);
header.write("RIFF", 0);
header.writeUInt32LE(36 + data.length, 4);
header.write("WAVE", 8);
header.write("fmt ", 12);
header.writeUInt32LE(16, 16); // taille du bloc fmt
header.writeUInt16LE(1, 20); // PCM
header.writeUInt16LE(1, 22); // mono
header.writeUInt32LE(RATE, 24);
header.writeUInt32LE(RATE, 28); // octets/s
header.writeUInt16LE(1, 32); // alignement
header.writeUInt16LE(8, 34); // bits/échantillon
header.write("data", 36);
header.writeUInt32LE(data.length, 40);

mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, "shadow-229s.wav"), Buffer.concat([header, data]));

const srt = CUES.map((cue, i) => {
  return `${i + 1}\n${srtTime(cue.start)} --> ${srtTime(cue.end)}\n${cue.text}\n`;
}).join("\n");
writeFileSync(resolve(OUT, "shadow-229s.srt"), srt, "utf8");

console.log(
  `OK  ${OUT}/shadow-229s.wav (${DURATION}s, ${(
    (header.length + data.length) /
    1024 /
    1024
  ).toFixed(2)} Mo) + shadow-229s.srt (${CUES.length} cues)`,
);
