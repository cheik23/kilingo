import type { KeyboardEvent } from "react";
import { Heart } from "lucide-react";
import {
  KIND_META,
  ageLabel,
  dateOf,
  fmtDuration,
  isWide,
  type Content,
} from "@/openverse/model";
import { tx } from "@/lib/i18n.screen";

/* ═══════════════════════════════════════════════════════════════════════
   Carte média — une carte n'apparaît que si son contenu se lit dans
   KILINGO. Statuts et disponibilités restent internes : ils ne sont
   montrés que dans l'espace d'administration.
   ═══════════════════════════════════════════════════════════════════════ */

export function KindPill({ kind, subtype }: { kind: Content["kind"]; subtype?: string }) {
  const meta = KIND_META[kind];
  // Un épisode, une station ou un article se distinguent d'une œuvre :
  // l'information vient de la source, jamais inventée côté interface.
  const extra =
    subtype && subtype !== "show" && subtype !== "catalog"
      ? ` · ${subtype.replace(/_/g, " ")}`
      : "";
  return (
    <span className="rounded-full border border-white/10 bg-black/60 px-2 py-0.5 font-mono text-[0.625rem] tracking-wide text-ink-2 backdrop-blur">
      {meta.icon} {meta.label}
      {extra}
    </span>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   Carte média
   ═══════════════════════════════════════════════════════════════════════ */

export function MediaCard({
  content,
  index = 0,
  favorite = false,
  onOpen,
  onToggleFavorite,
}: {
  content: Content;
  index?: number;
  favorite?: boolean;
  onOpen: (content: Content) => void;
  onToggleFavorite?: (content: Content) => void;
}) {
  const wide = isWide(content);
  const date = dateOf(content);
  const age = ageLabel(date);

  return (
    <article
      className="ln-card ln-stagger-item group relative cursor-pointer overflow-hidden focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:outline-none"
      style={{ ["--ln-i" as string]: index }}
      role="button"
      tabIndex={0}
      aria-label={content.title}
      onClick={() => onOpen(content)}
      onKeyDown={(e: KeyboardEvent<HTMLElement>) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        onOpen(content);
      }}
    >
      <div className={`relative ${wide ? "aspect-square" : "aspect-[2/3]"} overflow-hidden`}>
        {content.thumbnail ? (
          <img
            src={content.thumbnail}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center bg-gradient-to-br from-white/5 to-transparent text-4xl opacity-40">
            {KIND_META[content.kind].icon}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

        <div className="absolute left-2 top-2 flex items-center gap-1">
          {/* Une émission de podcast n'a pas d'audio à elle : ses épisodes,
              eux, se lisent ici. */}
          {content.rssUrl && content.kind === "podcast" ? (
            <span className="rounded-full border border-gold/30 bg-black/60 px-2 py-0.5 font-mono text-[0.5625rem] text-gold backdrop-blur">
              {" "}{tx("▶ épisodes ici")}{" "}</span>
          ) : null}
        </div>

        <div className="absolute right-2 top-2 flex items-center gap-1">
          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(content);
              }}
              aria-label={favorite ? tx("Retirer des favoris") : tx("Ajouter aux favoris")}
              className={`flex size-6 items-center justify-center rounded-full border border-white/15 bg-black/60 backdrop-blur transition-colors ${
                favorite ? "text-red-400" : "text-ink-2 hover:text-gold"
              }`}
            >
              <Heart className={`size-3.5 ${favorite ? "fill-current" : ""}`} />
            </button>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <KindPill kind={content.kind} subtype={content.subtype} />
            {content.year ? (
              <span className="font-mono text-[0.625rem] text-ink-3">{content.year}</span>
            ) : null}
          </div>
          <h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-ink">{content.title}</h3>
          {content.creator && <p className="mt-0.5 line-clamp-1 text-[0.6875rem] text-ink-2">{content.creator}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[0.625rem] text-ink-3">
            {content.duration ? <span>{fmtDuration(content.duration)}</span> : null}
            {age ? <span>· {age}</span> : null}
          </div>
        </div>
      </div>
    </article>
  );
}
