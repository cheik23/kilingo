import { useMemo, useState } from "react";

import { stableRandom } from "@/lib/stableRandom";

/**
 * Cinematic "Noir & Or" ambience, mounted once at the app root:
 *  - 3 drifting radial gold halos (25–35 s keyframes, translate + scale)
 *  - ~20 floating embers (2–4 px gold dots rising with random delays)
 *  - SVG-noise film grain (feTurbulence data-URI, opacity 0.04)
 *  - edge vignette
 * Entirely `pointer-events-none`, hidden on coarse pointers and when the user
 * prefers reduced motion. Only transform/opacity are animated (GPU-only).
 */

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")";

const HALOS = [
  {
    className: "ln-halo ln-halo-a",
    style: {
      top: "-12%",
      left: "55%",
      width: "48rem",
      height: "48rem",
      background:
        "radial-gradient(circle, rgba(212,165,116,0.09) 0%, rgba(212,165,116,0) 62%)",
    } as React.CSSProperties,
  },
  {
    className: "ln-halo ln-halo-b",
    style: {
      top: "38%",
      left: "-18%",
      width: "38rem",
      height: "38rem",
      background:
        "radial-gradient(circle, rgba(212,165,116,0.07) 0%, rgba(212,165,116,0) 60%)",
    } as React.CSSProperties,
  },
  {
    className: "ln-halo ln-halo-c",
    style: {
      bottom: "-22%",
      right: "-14%",
      width: "44rem",
      height: "44rem",
      background:
        "radial-gradient(circle, rgba(232,207,174,0.08) 0%, rgba(232,207,174,0) 62%)",
    } as React.CSSProperties,
  },
];

type Ember = {
  left: string;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  drift: number;
};

function useEmbers(count = 20): Ember[] {
  return useMemo<Ember[]>(() => {
    // Tirage DÉTERMINISTE : même décor à chaque rendu et à chaque montage.
    // Un `Math.random()` ici rendait le rendu non idempotent (braises qui
    // sautent à chaque re-rendu du parent, mémoire de React Compiler perdue).
    const random = stableRandom("noir-ambience:embers");
    return Array.from({ length: count }, () => ({
      left: `${random() * 100}%`,
      size: 2 + random() * 2, // 2–4 px
      opacity: 0.25 + random() * 0.55,
      duration: 14 + random() * 18, // 14–32 s to cross the screen
      delay: -random() * 30, // negative → already mid-flight on mount
      drift: (random() - 0.5) * 120, // horizontal sway in px
    }));
  }, [count]);
}

export function NoirAmbience() {
  // Décision prise une fois, au montage (initialiseur paresseux) : pas de
  // setState synchrone dans un effet, pas de premier rendu inutile.
  const [enabled] = useState(() => {
    if (typeof window === "undefined") return false;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return !coarse && !reduced;
  });
  const embers = useEmbers(20);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="ln-ambient pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* drifting halos */}
      {HALOS.map((h, i) => (
        <div
          key={i}
          className={`absolute rounded-full blur-[80px] ${h.className}`}
          style={h.style}
        />
      ))}

      {/* floating embers */}
      {embers.map((e, i) => (
        <span
          key={i}
          className="ln-ember"
          style={{
            left: e.left,
            width: e.size,
            height: e.size,
            opacity: e.opacity,
            animationDuration: `${e.duration}s`,
            animationDelay: `${e.delay}s`,
            ["--ln-drift" as string]: `${e.drift}px`,
          }}
        />
      ))}

      {/* film grain */}
      <div
        className="absolute inset-0"
        style={{ backgroundImage: GRAIN, opacity: 0.04 }}
      />

      {/* vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.42) 100%)",
        }}
      />
    </div>
  );
}
