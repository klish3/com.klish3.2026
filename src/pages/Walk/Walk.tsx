import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useNavigate, useParams } from "react-router-dom";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import "@fontsource/bebas-neue";
import { ChapterHandOff } from "../../story/ChapterHandOff";
import { focusHandOff } from "../../story/focusHandOff";
import { PlainChapter } from "../../story/PlainChapter";
import { StoryHeader } from "../../story/StoryHeader";
import { useStory } from "../../story/StoryContext";
import { StoryLink } from "../../story/StoryLink";
import { COPY } from "../../story/copy";
import { Engine } from "./engine/Engine";
import { SHEETS } from "./sheets";
import { useWalkScroll } from "./useWalkScroll";

const SANS = "font-['Space_Grotesk_Variable',system-ui,sans-serif]";
const MONO = "font-['JetBrains_Mono_Variable',ui-monospace,monospace]";
const LABEL = `${MONO} text-[11px] uppercase tracking-[0.18em]`;
const OUTLINE = `${LABEL} rounded-full border border-white/40 px-4 py-2 hover:bg-white hover:text-black`;
const SOLID = `${LABEL} rounded-full bg-white px-4 py-2 text-black hover:bg-white/80`;
const TONE = { soft: "text-white/75", solid: SOLID, outline: OUTLINE };

const pad = (value: number): string => String(value).padStart(2, "0");

const isUi = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest("[data-ui]") !== null;

const prefersReducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const isNight = (): boolean =>
  document.documentElement.classList.contains("dark");

const resolveWalkStage = (
  stage: string | undefined,
  count: number,
): number | null => {
  if (!stage) return null;
  if (stage === "end") return count;
  const byId = SHEETS.findIndex((sheet) => sheet.id === stage);
  if (byId >= 0) return byId;
  if (/^\d+$/.test(stage)) {
    const index = Number(stage) - 1;
    if (index >= 0 && index < count) return index;
  }
  return null;
};

const walkStagePath = (
  active: number,
  intro: boolean,
  count: number,
): string => {
  if (intro && active === 0) return "/walk";
  if (active >= count) return "/walk/end";
  const sheet = SHEETS[active];
  return sheet ? `/walk/${sheet.id}` : "/walk";
};

/** Shown instead of the scene when WebGL is unavailable. */
const PlainList = () => (
  <PlainChapter
    chapter="journey"
    className="bg-neutral-950 text-white"
    tone={{ ...TONE, rule: "border-white/15" }}
    kicker={COPY.journey.kicker(SHEETS.length)}
    title={COPY.journey.title}
    body={COPY.journey.plainBody(SHEETS.length)}
    end={COPY.journeyEnd}
  >
    {SHEETS.map((sheet, index) => (
      <li key={sheet.id} className="border-t border-white/15 py-8">
        <p className={`${LABEL} text-white/60`}>
          <span style={{ color: sheet.swatch }}>{pad(index + 1)}</span> ·{" "}
          {sheet.kicker}
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight">
          {sheet.title}
        </h2>
        <p className="mt-1 text-white/70">{sheet.context}</p>
        <p className="mt-4 leading-relaxed text-white/85">{sheet.text}</p>
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
          {sheet.facts.map(([label, value], row) => (
            <div key={`${label}-${row}`}>
              <dt className={`${LABEL} text-white/50`}>{label}</dt>
              <dd className="mt-1 text-sm font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </li>
    ))}
  </PlainChapter>
);

/**
 * A walk along a pavement where each sheet of paper is one piece of work.
 * Page scroll moves the camera; clicking a sheet picks it up.
 */
export const Walk = () => {
  const { stage } = useParams<{ stage?: string }>();
  const navigate = useNavigate();
  const count = SHEETS.length;
  const initialIndex = resolveWalkStage(stage, count);

  const trackRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLSpanElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const targetRef = useRef(initialIndex ?? 0);
  const hoverRef = useRef(-1);
  const drag = useRef({ active: false, y: 0, moved: 0 });
  const syncedStageRef = useRef<string | undefined>(stage);
  const mountedRef = useRef(false);

  const [active, setActive] = useState(initialIndex ?? 0);
  const [hover, setHover] = useState(-1);
  const [open, setOpen] = useState<number | null>(null);
  const [shown, setShown] = useState(
    initialIndex !== null && initialIndex < count ? initialIndex : 0,
  );
  const [listOpen, setListOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reduced, setReduced] = useState(prefersReducedMotion);
  /** The chapter's title card, shown over the opening until the walk starts. */
  const [intro, setIntro] = useState(initialIndex === null);
  const introRef = useRef(initialIndex === null);
  const { go, markReady, revealed } = useStory();
  const revealedRef = useRef(revealed);

  // The engine lives for as long as the page does.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let engine: Engine;
    try {
      engine = new Engine(host, {
        sheets: SHEETS,
        night: isNight(),
        reduced: prefersReducedMotion(),
        onActive: setActive,
      });
    } catch {
      setFailed(true);
      return;
    }
    engineRef.current = engine;
    engine.holdOpening(!revealedRef.current);
    engine.setTarget(targetRef.current);
    // Development only: lets the scene be stepped from the console (window.__walk.step(120)).
    if (import.meta.env.DEV)
      (window as unknown as { __walk?: Engine }).__walk = engine;
    const themeObserver = new MutationObserver(() =>
      engine.setNight(isNight()),
    );
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = (): void => {
      setReduced(motion.matches);
      engine.setReduced(motion.matches);
    };
    motion.addEventListener("change", onMotion);
    return () => {
      themeObserver.disconnect();
      motion.removeEventListener("change", onMotion);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // The sheets fall once the story's veil has lifted.
  useEffect(() => {
    revealedRef.current = revealed;
    engineRef.current?.holdOpening(!revealed);
  }, [revealed]);

  useEffect(() => {
    if (!failed) markReady("journey");
  }, [failed, markReady]);

  const endIntro = useCallback(() => {
    if (!introRef.current) return;
    introRef.current = false;
    setIntro(false);
  }, []);

  // A sheet being read is put down if the page is scrolled away from it.
  const reading = useRef({ index: null as number | null, distance: 0 });
  const onTarget = useCallback(
    (value: number) => {
      targetRef.current = value;
      engineRef.current?.setTarget(value);
      if (value > 0.05) endIntro();
      const held = reading.current;
      if (held.index === null) return;
      const distance = Math.abs(value - held.index);
      if (distance > 0.6 && distance > held.distance) setOpen(null);
      held.distance = distance;
    },
    [endIntro],
  );
  const { scrollToIndex } = useWalkScroll(trackRef, {
    count,
    locked: open !== null,
    reduced,
    onTarget,
  });

  // Jump straight to a deep-linked stage after ScrollRestoration settles.
  const initialIndexRef = useRef(initialIndex);
  useEffect(() => {
    if (initialIndexRef.current !== null) {
      scrollToIndex(initialIndexRef.current, true);
    }
  }, [scrollToIndex]);

  // Respond when the route stage changes externally (e.g. direct link or Back/Forward).
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (stage === syncedStageRef.current) return;
    syncedStageRef.current = stage;
    const next = resolveWalkStage(stage, count);
    setOpen(null);
    if (next === null) {
      scrollToIndex(0);
    } else {
      endIntro();
      scrollToIndex(next);
    }
  }, [count, endIntro, scrollToIndex, stage]);

  // Keep the URL in sync with the active stage so any point can be shared directly.
  useEffect(() => {
    const nextPath = walkStagePath(active, intro, count);
    const nextStage =
      nextPath === "/walk" ? undefined : nextPath.slice("/walk/".length);
    if (nextStage === syncedStageRef.current) return;
    syncedStageRef.current = nextStage;
    navigate(nextPath, { replace: true });
  }, [active, count, intro, navigate]);

  // Tell the engine which part of the page a picked-up sheet should cover.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const slot = slotRef.current;
    if (!stage || !slot) return;
    const measure = (): void => {
      const outer = stage.getBoundingClientRect();
      const inner = slot.getBoundingClientRect();
      engineRef.current?.setSlot({
        x: inner.left - outer.left,
        y: inner.top - outer.top,
        width: inner.width,
        height: inner.height,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [failed]);

  useEffect(() => {
    engineRef.current?.open(open);
    reading.current = {
      index: open,
      distance: open === null ? 0 : Math.abs(targetRef.current - open),
    };
    if (open === null) return;
    setShown(open);
    hoverRef.current = -1;
    setHover(-1);
    engineRef.current?.setHover(-1);
    // Reading a sheet: the page stays where it is.
    const hold = (event: Event): void => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-scroll]")) return;
      event.preventDefault();
    };
    window.addEventListener("wheel", hold, { passive: false });
    window.addEventListener("touchmove", hold, { passive: false });
    return () => {
      window.removeEventListener("wheel", hold);
      window.removeEventListener("touchmove", hold);
    };
  }, [open]);

  /** Pick up a sheet, bringing the walk to rest on it first. */
  const pickUp = useCallback(
    (index: number) => {
      setOpen(index);
      scrollToIndex(index);
    },
    [scrollToIndex],
  );

  /** Walk to a sheet; one past the last is the end of the chapter. */
  const goTo = useCallback(
    (index: number) => {
      const next = Math.min(count, Math.max(0, index));
      setOpen((current) => (current === null || next >= count ? null : next));
      scrollToIndex(next);
    },
    [count, scrollToIndex],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      const here = Math.round(targetRef.current);
      switch (event.key) {
        case "Escape":
          if (listOpen) setListOpen(false);
          else setOpen(null);
          break;
        case "ArrowDown":
        case "ArrowRight":
        case "PageDown":
          event.preventDefault();
          goTo(here + 1);
          break;
        case "ArrowUp":
        case "ArrowLeft":
        case "PageUp":
          event.preventDefault();
          goTo(here - 1);
          break;
        case "Home":
          event.preventDefault();
          goTo(0);
          break;
        case "End":
          event.preventDefault();
          goTo(count);
          break;
        case "Enter":
        case " ":
          if (target?.closest("button, a")) return;
          event.preventDefault();
          if (open !== null) setOpen(null);
          else if (here >= count) focusHandOff();
          else pickUp(here);
          break;
        default:
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, goTo, listOpen, open, pickUp]);

  const clearHover = (): void => {
    if (hoverRef.current === -1) return;
    hoverRef.current = -1;
    setHover(-1);
    engineRef.current?.setHover(-1);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const engine = engineRef.current;
    if (!engine) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    engine.setPointer((x / rect.width) * 2 - 1, (y / rect.height) * 2 - 1);
    if (pillRef.current)
      pillRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    if (drag.current.active) {
      const dy = event.clientY - drag.current.y;
      drag.current.y = event.clientY;
      drag.current.moved += Math.abs(dy);
      window.scrollBy(0, -dy * 2.4);
      return;
    }
    if (
      event.pointerType !== "mouse" ||
      open !== null ||
      listOpen ||
      isUi(event.target)
    ) {
      clearHover();
      return;
    }
    const index = engine.pick(event.clientX, event.clientY);
    if (index !== hoverRef.current) {
      hoverRef.current = index;
      setHover(index);
      engine.setHover(index);
    }
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    drag.current.moved = 0;
    if (
      event.pointerType !== "mouse" ||
      event.button !== 0 ||
      open !== null ||
      listOpen ||
      isUi(event.target)
    )
      return;
    drag.current.active = true;
    drag.current.y = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!drag.current.active) return;
    drag.current.active = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onPointerLeave = (): void => {
    engineRef.current?.setPointer(0, 0);
    clearHover();
  };

  const onClick = (event: ReactMouseEvent<HTMLDivElement>): void => {
    if (
      isUi(event.target) ||
      drag.current.moved > 6 ||
      open !== null ||
      listOpen
    )
      return;
    const index = engineRef.current?.pick(event.clientX, event.clientY) ?? -1;
    if (index < 0) return;
    if (index === Math.round(targetRef.current)) pickUp(index);
    else scrollToIndex(index);
  };

  if (failed) return <PlainList />;

  const current = active < count ? SHEETS[active] : null;
  const atEnd = active === count;
  const story = SHEETS[shown];
  const isOpen = open !== null;
  const pillVisible = hover >= 0 && !isOpen;

  return (
    <main
      ref={trackRef}
      className={`${SANS} relative bg-neutral-950 text-white`}
      // One screen and a bit per sheet after the first, and one more for the end.
      style={{ height: `calc(100svh + ${count * 110}svh)` }}
    >
      <div
        ref={stageRef}
        role="group"
        aria-roledescription="carousel"
        aria-label={`Career walk: ${count} pieces of work, one per sheet`}
        className={`sticky top-0 h-svh touch-pan-y select-none overflow-clip ${
          hover >= 0 && !isOpen ? "cursor-pointer" : "cursor-grab"
        }`}
        onPointerMove={onPointerMove}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onPointerLeave}
        onClick={onClick}
      >
        <div ref={hostRef} aria-hidden="true" className="absolute inset-0" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/55 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

        <StoryHeader
          chapter="journey"
          tone="dark"
          navLabel="Walk"
          onIndex={() => setListOpen(true)}
        />

        <div
          aria-live="polite"
          className={`absolute bottom-0 left-0 max-w-[min(92vw,46rem)] p-5 transition-opacity duration-300 md:p-8 ${
            isOpen ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          {intro && active === 0 ? (
            <div
              key="intro"
              className="animate-walk-in motion-reduce:animate-none"
            >
              <p className={`${LABEL} text-white/70`}>
                {COPY.journey.kicker(count)}
              </p>
              <h1
                data-chapter-heading
                tabIndex={-1}
                className="mt-3 text-4xl font-bold leading-[0.95] tracking-tight outline-none sm:text-5xl md:text-6xl [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:text-3xl"
              >
                {COPY.journey.title}
              </h1>
              <p className="mt-3 max-w-xl text-base text-white/80 md:text-lg [@media(max-height:520px)]:hidden">
                {COPY.journey.body(count)}
              </p>
              <button
                type="button"
                data-ui
                onClick={endIntro}
                className={`${OUTLINE} mt-5 inline-flex items-center gap-2`}
              >
                {COPY.journey.start}
                <span aria-hidden="true">↓</span>
              </button>
            </div>
          ) : atEnd || !current ? (
            <div
              key="end"
              className="animate-walk-in motion-reduce:animate-none"
            >
              <ChapterHandOff
                from="journey"
                tone={TONE}
                {...COPY.journeyEnd}
                back={{
                  label: COPY.journeyEnd.back,
                  onClick: () => goTo(0),
                }}
              />
            </div>
          ) : (
            <div
              key={current.id}
              className="animate-walk-in motion-reduce:animate-none"
            >
              <p className={`${LABEL} text-white/70`}>
                <span style={{ color: current.swatch }}>
                  {pad(active + 1)} / {pad(count)}
                </span>
                <span className="mx-2 text-white/30">·</span>
                {current.kicker}
                <span className="mx-2 text-white/30">·</span>
                {current.format}
              </p>
              <h1 className="mt-3 text-4xl font-bold leading-[0.95] tracking-tight sm:text-5xl md:text-6xl [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:text-3xl">
                {current.title}
              </h1>
              <p className="mt-3 max-w-xl text-base text-white/80 md:text-lg [@media(max-height:520px)]:hidden">
                {current.context}
              </p>
              <button
                type="button"
                data-ui
                onClick={() => pickUp(active)}
                className={`${LABEL} mt-5 inline-flex items-center gap-2 rounded-full border border-white/40 px-4 py-2 hover:bg-white hover:text-black`}
              >
                Pick it up
                <span aria-hidden="true">↗</span>
              </button>
            </div>
          )}
        </div>

        <ol
          data-ui
          aria-label="Sheets"
          className={`absolute right-3 top-1/2 flex -translate-y-1/2 flex-col items-end transition-opacity duration-300 md:right-6 ${
            isOpen ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          {SHEETS.map((sheet, index) => (
            <li key={sheet.id}>
              <button
                type="button"
                aria-label={`Go to ${sheet.title}`}
                aria-current={index === active ? "true" : undefined}
                onClick={() => scrollToIndex(index)}
                className="group flex h-6 w-10 items-center justify-end"
              >
                <span
                  className={`block h-0.5 rounded-full transition-all duration-300 group-hover:w-7 ${
                    index === active ? "w-8" : "w-3 bg-white/45"
                  }`}
                  style={
                    index === active
                      ? { backgroundColor: sheet.swatch }
                      : undefined
                  }
                />
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              aria-label={COPY.journeyEnd.kicker}
              aria-current={atEnd ? "true" : undefined}
              onClick={() => scrollToIndex(count)}
              className="group flex h-6 w-10 items-center justify-end"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 group-hover:w-3 ${
                  atEnd ? "w-3 bg-white" : "w-1.5 bg-white/45"
                }`}
              />
            </button>
          </li>
        </ol>

        <p
          className={`${LABEL} pointer-events-none absolute bottom-5 right-5 hidden text-white/60 transition-opacity duration-500 md:bottom-8 md:right-8 md:block ${
            active === 0 && !isOpen ? "opacity-100" : "opacity-0"
          }`}
        >
          Scroll to walk <span aria-hidden="true">↓</span>
        </p>

        <div
          ref={pillRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 will-change-transform"
        >
          <div
            className={`${LABEL} ml-4 mt-4 rounded-full bg-white px-3 py-1.5 text-black transition-all duration-200 ${
              pillVisible ? "scale-100 opacity-100" : "scale-75 opacity-0"
            }`}
          >
            {hover === active ? "Pick up" : "Walk here"}
          </div>
        </div>

        <section
          aria-label={story.title}
          aria-hidden={!isOpen}
          inert={!isOpen}
          className={`absolute inset-0 grid grid-rows-[46%_1fr] transition-opacity duration-500 md:grid-cols-[52%_1fr] md:grid-rows-1 ${
            isOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <button
            type="button"
            data-ui
            tabIndex={isOpen ? 0 : -1}
            aria-label="Put the sheet down"
            onClick={() => setOpen(null)}
            className="relative cursor-zoom-out"
          >
            <span
              ref={slotRef}
              className="absolute inset-x-6 bottom-4 top-20 block md:inset-12 md:top-24"
            />
          </button>
          <div
            data-ui
            data-scroll
            className="flex flex-col overflow-y-auto bg-gradient-to-t from-black/80 to-black/30 px-5 md:bg-gradient-to-l md:from-black/70 md:to-transparent md:px-10 md:pr-16"
          >
            <div className="my-auto pb-8 pt-5 md:pt-24">
              <p className={`${LABEL} text-white/70`}>
                <span style={{ color: story.swatch }}>
                  {pad(shown + 1)} / {pad(count)}
                </span>
                <span className="mx-2 text-white/30">·</span>
                {story.kicker}
              </p>
              <h2 className="mt-3 text-3xl font-bold leading-none tracking-tight md:text-5xl">
                {story.title}
              </h2>
              <p className="mt-4 max-w-xl leading-relaxed text-white/85 md:text-lg">
                {story.text}
              </p>
              <dl className="mt-6 grid max-w-xl grid-cols-2 gap-x-6 gap-y-4 border-t border-white/20 pt-5">
                {story.facts.map(([label, value], row) => (
                  <div key={`${label}-${row}`}>
                    <dt className={`${LABEL} text-white/50`}>{label}</dt>
                    <dd className="mt-1 text-sm font-bold md:text-base">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() => setOpen(null)}
                  className={`${LABEL} rounded-full border border-white/40 px-4 py-2 hover:bg-white hover:text-black`}
                >
                  Put it down
                </button>
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() =>
                    shown < count - 1 ? goTo(shown + 1) : go("map")
                  }
                  className={SOLID}
                >
                  {shown < count - 1 ? "Next sheet" : COPY.nextChapter}{" "}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {listOpen && (
          <div
            data-ui
            data-scroll
            role="dialog"
            aria-modal="true"
            aria-label="Index of sheets"
            className="absolute inset-0 z-40 overflow-y-auto bg-black/85 p-5 backdrop-blur-sm md:p-8"
          >
            <div className="mx-auto max-w-3xl">
              <div className="flex items-center justify-between">
                <p className={`${LABEL} text-white/60`}>Index</p>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setListOpen(false)}
                  className={`${LABEL} rounded-full border border-white/40 px-4 py-2 hover:bg-white hover:text-black`}
                >
                  Close
                </button>
              </div>
              <ol className="mt-6">
                {SHEETS.map((sheet, index) => (
                  <li key={sheet.id} className="border-t border-white/15">
                    <button
                      type="button"
                      onClick={() => {
                        setListOpen(false);
                        scrollToIndex(index);
                      }}
                      className="group flex w-full items-baseline gap-4 py-4 text-left"
                    >
                      <span
                        className={`${LABEL} w-8 shrink-0`}
                        style={{ color: sheet.swatch }}
                      >
                        {pad(index + 1)}
                      </span>
                      <span className="flex-1 text-2xl font-bold tracking-tight group-hover:underline md:text-3xl">
                        {sheet.title}
                      </span>
                      <span
                        className={`${LABEL} hidden text-white/50 sm:inline`}
                      >
                        {sheet.kicker}
                      </span>
                    </button>
                  </li>
                ))}
                <li className="border-t border-white/15">
                  <button
                    type="button"
                    onClick={() => {
                      setListOpen(false);
                      goTo(count);
                    }}
                    className="group flex w-full items-baseline gap-4 py-4 text-left"
                  >
                    <span className={`${LABEL} w-8 shrink-0 text-white/60`}>
                      <span aria-hidden="true">→</span>
                    </span>
                    <span className="flex-1 text-2xl font-bold tracking-tight group-hover:underline md:text-3xl">
                      {COPY.journeyEnd.kicker}
                    </span>
                  </button>
                </li>
              </ol>
            </div>
          </div>
        )}
      </div>

      <div className="sr-only">
        <h2>All sheets</h2>
        <ol>
          {SHEETS.map((sheet) => (
            <li key={sheet.id}>
              <h3>{sheet.title}</h3>
              <p>{sheet.text}</p>
            </li>
          ))}
        </ol>
        <StoryLink to="map">{COPY.journeyEnd.next}</StoryLink>
      </div>
    </main>
  );
};
