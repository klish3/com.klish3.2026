import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import { StoryHeader } from "../../story/StoryHeader";
import { useStory } from "../../story/StoryContext";
import { StoryLink } from "../../story/StoryLink";
import { CHAPTERS } from "../../story/chapters";
import { COPY } from "../../story/copy";
import { hasFinished } from "../../story/seen";
import { Scene } from "./Scene";
import {
  FIRST_HOUR,
  LAST_HOUR,
  formatHour,
  partShadow,
  sunAt,
  toPoints,
} from "./geometry";
import { SECTIONS, SHEET, STRETCH, TREES } from "./site";
import { css, lightVars, paletteVars } from "./style";
import { useSceneMotion } from "./useTween";

const SANS = "font-['Space_Grotesk_Variable',system-ui,sans-serif]";
const MONO = "font-['JetBrains_Mono_Variable',ui-monospace,monospace]";
const LABEL = `${MONO} text-[11px] uppercase tracking-[0.16em]`;

/** Degrees the model turns per pixel dragged. */
const SPIN_PER_PIXEL = 0.3;
const DRAG_THRESHOLD = 4;
const INTRO_MS = 1500;
/** A little longer when arriving through the story, so the card can be read. */
const STORY_INTRO_MS = 2100;

const prefersReducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const isDark = (): boolean =>
  document.documentElement.classList.contains("dark");

const resolveMapSection = (sectionId: string | undefined): number => {
  if (!sectionId) return -1;
  const byId = SECTIONS.findIndex((item) => item.id === sectionId);
  if (byId >= 0) return byId;
  if (/^\d+$/.test(sectionId)) {
    const index = Number(sectionId) - 1;
    if (index >= 0 && index < SECTIONS.length) return index;
  }
  return -1;
};

interface Drag {
  pointer: number;
  x: number;
  spin: number;
  moved: boolean;
}

export const SiteMap = () => {
  const { section: sectionParam } = useParams<{ section?: string }>();
  const navigate = useNavigate();
  const initialSelected = resolveMapSection(sectionParam);

  const root = useRef<HTMLElement>(null);
  const [tilted, setTilted] = useState(initialSelected >= 0);
  const [hour, setHour] = useState(16.5);
  const [hovered, setHovered] = useState(-1);
  const [selected, setSelected] = useState(initialSelected);
  const [shown, setShown] = useState(
    initialSelected >= 0 ? initialSelected : 0,
  );
  const [dark, setDark] = useState(isDark);
  const [reduced, setReduced] = useState(prefersReducedMotion);
  const [turning, setTurning] = useState(false);

  const motion = useSceneMotion(root, reduced);
  const drag = useRef<Drag | null>(null);
  const swallowClick = useRef(false);
  const introDone = useRef(initialSelected >= 0);
  const syncedSectionRef = useRef<string | undefined>(sectionParam);
  const mountedRef = useRef(false);
  const { markReady, revealed, viaStory } = useStory();
  // Which chapters were read through, for the marks beside their sections.
  const [finished] = useState(() =>
    SECTIONS.map((item) =>
      item.chapter ? hasFinished(item.chapter.id) : false,
    ),
  );

  useEffect(() => markReady("map"), [markReady]);

  useEffect(() => {
    const observer = new MutationObserver(() => setDark(isDark()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    // The theme toggle may have set the class before this effect ran.
    setDark(isDark());

    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = (): void => setReduced(query.matches);
    query.addEventListener("change", onMotion);
    return () => {
      observer.disconnect();
      query.removeEventListener("change", onMotion);
    };
  }, []);

  // The page opens as a flat drawing, then stands up by itself once, timed
  // from when the story's veil lifts.
  useEffect(() => {
    if (introDone.current || reduced || !revealed) return;
    const timer = window.setTimeout(
      () => {
        introDone.current = true;
        setTilted(true);
      },
      viaStory ? STORY_INTRO_MS : INTRO_MS,
    );
    return () => window.clearTimeout(timer);
  }, [reduced, revealed, viaStory]);

  useEffect(() => {
    motion.setTilted(tilted);
  }, [motion, tilted]);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (sectionParam === syncedSectionRef.current) return;
    syncedSectionRef.current = sectionParam;
    const next = resolveMapSection(sectionParam);
    setSelected(next);
    if (next >= 0) {
      setShown(next);
      introDone.current = true;
      setTilted(true);
    }
  }, [sectionParam]);

  useEffect(() => {
    const nextSection = selected >= 0 ? SECTIONS[selected]?.id : undefined;
    if (nextSection === syncedSectionRef.current) return;
    syncedSectionRef.current = nextSection;
    navigate(nextSection ? `/map/${nextSection}` : "/map", { replace: true });
  }, [navigate, selected]);

  const pick = useCallback((index: number): void => {
    if (swallowClick.current) {
      swallowClick.current = false;
      return;
    }
    setSelected((current) => (current === index ? -1 : index));
    if (index >= 0) setShown(index);
  }, []);

  const step = useCallback((by: number): void => {
    setSelected((current) => {
      if (current < 0) return current;
      const next = (current + by + SECTIONS.length) % SECTIONS.length;
      setShown(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (selected < 0) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setSelected(-1);
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, step]);

  const sun = useMemo(() => sunAt(hour, dark), [hour, dark]);
  const lit = selected >= 0 ? selected : hovered;

  const shadows = useMemo(
    () =>
      SECTIONS.flatMap((section, index) =>
        section.parts.map((part, at) => ({
          key: `${section.id}-${at}`,
          points: toPoints(partShadow(part, sun)),
          lit: index === lit,
        })),
      ),
    [sun, lit],
  );

  const treeShadows = useMemo(
    () =>
      TREES.map(([x, y, r]) => ({
        key: `${x}-${y}`,
        cx: x + sun.reach.x * r * 1.6,
        cy: y + sun.reach.y * r * 1.6,
        r: r * 0.95,
      })),
    [sun],
  );

  const pan = useMemo<readonly [number, number]>(() => {
    if (selected < 0) return [0, 0];
    const [x, y] = SECTIONS[selected].tag;
    return [SHEET.w / 2 - x, SHEET.d / 2 - y];
  }, [selected]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    swallowClick.current = false;
    if (!tilted || event.button !== 0) return;
    drag.current = {
      pointer: event.pointerId,
      x: event.clientX,
      spin: motion.spin(),
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    const dx = event.clientX - current.x;
    if (!current.moved && Math.abs(dx) > DRAG_THRESHOLD) {
      current.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setTurning(true);
      setHovered(-1);
    }
    if (current.moved) motion.setSpin(current.spin + dx * SPIN_PER_PIXEL);
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    // A drag that ends over a building must not also open it.
    swallowClick.current = current.moved;
    drag.current = null;
    setTurning(false);
  };

  const section = SECTIONS[shown];
  const open = selected >= 0;

  return (
    <main
      ref={root}
      className={`relative h-svh min-h-[560px] overflow-hidden bg-[var(--paper)] text-[var(--ink)] transition-colors duration-500 [--S:min(84vw,calc((100svh_-_250px)_/_0.6667),640px)] lg:[--S:min(58vw,calc((100svh_-_230px)_/_0.6667),980px)] ${SANS}`}
      style={css({
        ...paletteVars(dark),
        ...lightVars(sun.light),
        // The scene's two moving numbers; the motion hook writes them after
        // this first value.
        "--k": 0,
        "--spin": "0deg",
        "--turn": "calc(var(--k) * -38deg + var(--spin))",
        "--m": `calc(var(--S) / ${SHEET.w})`,
        "--u1": `calc(var(--m) * ${STRETCH})`,
        "--u": "calc(var(--u1) * var(--k))",
      })}
    >
      <StoryHeader chapter="map" tone="map" navLabel="Site map" />

      <section
        aria-labelledby="epilogue-title"
        inert={open}
        className={`absolute inset-x-3 top-20 z-20 border border-[var(--line)] bg-[var(--sheet)] p-5 shadow-xl transition-opacity duration-500 lg:inset-x-auto lg:right-8 lg:top-24 lg:w-80 lg:p-6 ${
          open ? "pointer-events-none !opacity-0" : ""
        }`}
        // Recedes as the plan stands up into a model.
        style={{ opacity: "calc(1 - var(--k) * 0.35)" }}
      >
        <p className={`${LABEL} text-[var(--accent)]`}>
          {COPY.epilogue.kicker}
        </p>
        <h1
          id="epilogue-title"
          data-chapter-heading
          tabIndex={-1}
          className="mt-3 text-2xl font-medium leading-tight tracking-tight outline-none lg:text-3xl"
        >
          {COPY.epilogue.title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--mute)] lg:text-base">
          {viaStory ? COPY.epilogue.viaStory : COPY.epilogue.direct}
        </p>
        <StoryLink
          to="mind"
          className={`${LABEL} mt-4 inline-block border-b border-[var(--ink)] pb-0.5 hover:opacity-75`}
        >
          {COPY.startAgain}
        </StoryLink>
      </section>

      <div
        aria-hidden="true"
        className={`absolute inset-x-0 bottom-0 top-16 touch-pan-y select-none [perspective:4200px] motion-reduce:animate-none ${
          revealed
            ? "animate-map-arrive"
            : "opacity-0 motion-reduce:opacity-100"
        } ${tilted ? (turning ? "cursor-grabbing" : "cursor-grab") : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClick={() => pick(-1)}
      >
        <Scene
          hovered={hovered}
          selected={selected}
          aside={open}
          shadows={shadows}
          treeShadows={treeShadows}
          pan={pan}
          onHover={(index) => {
            if (!drag.current?.moved) setHovered(index);
          }}
          onPick={pick}
        />
      </div>

      <nav
        aria-label="Sections"
        className="absolute inset-x-0 bottom-3 z-20 flex gap-2 overflow-x-auto px-4 lg:inset-x-auto lg:bottom-auto lg:left-8 lg:top-24 lg:block lg:w-56 lg:overflow-visible lg:px-0"
      >
        <p className={`${LABEL} mb-3 hidden text-[var(--mute)] lg:block`}>
          Sections
        </p>
        {SECTIONS.map((item, index) => {
          const active = index === lit;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected === index}
              onClick={() => pick(index)}
              onPointerEnter={() => setHovered(index)}
              onPointerLeave={() => setHovered(-1)}
              onFocus={() => setHovered(index)}
              onBlur={() => setHovered(-1)}
              className={`flex shrink-0 items-baseline gap-3 rounded-full border px-3 py-2 text-left transition-colors lg:w-full lg:rounded-none lg:border-x-0 lg:border-b-0 lg:px-0 lg:py-2.5 ${
                active
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-[var(--line)] bg-[var(--paper)] lg:bg-transparent"
              }`}
            >
              <span className={`${LABEL} opacity-70`}>{item.number}</span>
              <span className="text-sm font-medium">{item.title}</span>
              {item.chapter && finished[index] && (
                <span className={`${LABEL} text-[var(--accent)]`}>
                  {item.chapter.mark}
                </span>
              )}
              <span
                className={`${LABEL} ml-auto hidden text-[var(--mute)] lg:inline`}
              >
                {item.kind}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="pointer-events-none absolute bottom-6 left-8 z-10 hidden items-end gap-6 lg:flex">
        <div className="flex flex-col items-center gap-1">
          <span className={LABEL}>N</span>
          <span
            className="block h-9 w-px bg-[var(--ink)]"
            style={{ transform: "rotate(var(--turn))" }}
          >
            <span className="absolute -left-[3px] -top-px block h-0 w-0 border-x-[3.5px] border-b-[7px] border-x-transparent border-b-[var(--ink)]" />
          </span>
        </div>
        <div>
          <span
            className="block h-1.5 border-x border-b border-[var(--ink)]"
            style={{ width: "calc(30 * var(--m))" }}
          />
          <span className={`${LABEL} mt-1 block text-[var(--mute)]`}>30 m</span>
        </div>
        <p className={`${LABEL} text-[var(--mute)]`}>
          {tilted ? "Drag to turn. Pick a building." : "Pick a building."}
        </p>
      </div>

      <div
        data-ui
        className={`absolute bottom-16 right-4 z-20 flex items-center gap-4 transition-opacity duration-300 lg:bottom-6 lg:right-8 ${
          open
            ? "pointer-events-none opacity-0 lg:pointer-events-auto lg:opacity-100"
            : "opacity-100"
        }`}
      >
        <div
          role="radiogroup"
          aria-label="View"
          className="bg-[var(--paper)]/85 flex rounded-full border border-[var(--line)] p-0.5 backdrop-blur-sm"
        >
          {[
            { label: "Plan", value: false },
            { label: "Model", value: true },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              role="radio"
              aria-checked={tilted === option.value}
              onClick={() => {
                introDone.current = true;
                setTilted(option.value);
              }}
              className={`${LABEL} rounded-full px-3 py-1.5 transition-colors ${
                tilted === option.value
                  ? "bg-[var(--ink)] text-[var(--paper)]"
                  : "text-[var(--mute)] hover:text-[var(--ink)]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <label className="bg-[var(--paper)]/85 hidden items-center gap-3 rounded-full border border-[var(--line)] px-3.5 py-1.5 backdrop-blur-sm sm:flex">
          <span className={`${LABEL} text-[var(--mute)]`}>Sun</span>
          <input
            type="range"
            min={FIRST_HOUR}
            max={LAST_HOUR}
            step={0.25}
            value={hour}
            onChange={(event) => setHour(Number(event.target.value))}
            aria-label={`Time of day, ${formatHour(hour)}`}
            className="h-1 w-24 cursor-pointer accent-[var(--accent)] md:w-32"
          />
          <output className={`${LABEL} w-11 tabular-nums`}>
            {formatHour(hour)}
          </output>
        </label>
      </div>

      <aside
        aria-label="Section details"
        inert={!open}
        className={`absolute inset-x-3 bottom-3 z-30 border border-[var(--line)] bg-[var(--sheet)] p-5 shadow-xl transition-transform duration-700 ease-out lg:inset-x-auto lg:bottom-auto lg:right-8 lg:top-24 lg:w-80 lg:p-6 ${
          open
            ? "translate-y-0 lg:translate-x-0"
            : "translate-y-[120%] lg:translate-x-[125%] lg:translate-y-0"
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <p className={`${LABEL} text-[var(--accent)]`}>
            {section.number} / {section.kind}
          </p>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setSelected(-1)}
            className="-mr-2 -mt-2 rounded-full p-2 text-[var(--mute)] hover:bg-[var(--line)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <h2 className="mt-3 text-3xl font-medium tracking-tight lg:text-4xl">
          {section.title}
        </h2>
        <p
          aria-live="polite"
          className="mt-3 text-sm leading-relaxed text-[var(--mute)] lg:text-base"
        >
          {section.blurb}
        </p>
        <p className={`${LABEL} mt-4 text-[var(--mute)]`}>{section.route}</p>
        {section.chapter &&
          CHAPTERS[section.chapter.id].path !== section.route && (
            <StoryLink
              to={section.chapter.id}
              className={`${LABEL} mt-3 inline-block border-b border-[var(--ink)] pb-0.5 hover:opacity-75`}
            >
              {section.chapter.again}
            </StoryLink>
          )}
        <div className="mt-5 flex items-center gap-2">
          {section.chapter &&
          CHAPTERS[section.chapter.id].path === section.route ? (
            <StoryLink
              to={section.chapter.id}
              className={`${LABEL} mr-auto rounded-full bg-[var(--ink)] px-4 py-2.5 text-[var(--paper)] transition-opacity hover:opacity-85`}
            >
              {section.chapter.again}
            </StoryLink>
          ) : (
            <Link
              to={section.route}
              className={`${LABEL} mr-auto rounded-full bg-[var(--ink)] px-4 py-2.5 text-[var(--paper)] transition-opacity hover:opacity-85`}
            >
              Open {section.title}
            </Link>
          )}
          <button
            type="button"
            aria-label="Previous section"
            onClick={() => step(-1)}
            className="rounded-full border border-[var(--line)] p-2.5 hover:bg-[var(--line)]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next section"
            onClick={() => step(1)}
            className="rounded-full border border-[var(--line)] p-2.5 hover:bg-[var(--line)]"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </aside>
    </main>
  );
};
