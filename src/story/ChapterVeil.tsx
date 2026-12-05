import type { Chapter } from "./chapters";
import { LABEL, SANS } from "./styles";

export type VeilPhase = "covering" | "titled" | "revealing" | "idle";

interface ChapterVeilProps {
  chapter: Chapter;
  phase: VeilPhase;
  /** Show the chapter's name, or colour only. */
  card: boolean;
  reduced: boolean;
}

/**
 * One full-screen layer that is both the transition between chapters and
 * the title card shown while a scene loads. It is the first paint of a
 * chapter, so a visitor never sees an empty canvas.
 */
export const ChapterVeil = ({
  chapter,
  phase,
  card,
  reduced,
}: ChapterVeilProps) => {
  const covering = phase === "covering" || phase === "titled";
  const fade = reduced ? "" : "transition-opacity duration-500 ease-out";
  return (
    <div
      aria-hidden="true"
      className={`${SANS} ${chapter.veil} ${fade} fixed inset-0 z-50 flex items-center justify-center p-8 ${
        covering ? "opacity-100" : "pointer-events-none opacity-0"
      } ${phase === "idle" ? "invisible" : ""}`}
    >
      <div
        className={`text-center ${fade} ${
          card && phase === "titled" ? "opacity-100" : "opacity-0"
        }`}
      >
        {chapter.kicker && (
          <p className={`${LABEL} opacity-65`}>{chapter.kicker}</p>
        )}
        <p className="mt-3 text-6xl font-bold leading-none tracking-tight md:text-8xl">
          {chapter.title}
        </p>
      </div>
    </div>
  );
};
