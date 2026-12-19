import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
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
import { BOOKS } from "./books";
import { Engine } from "./engine/Engine";
import {
  INTRO,
  SPREADS,
  bookAt,
  isOutro,
  outroStop,
  spreadAt,
  stopFor,
} from "./engine/world";
import { useStops } from "./useStops";

const SANS = "font-['Space_Grotesk_Variable',system-ui,sans-serif]";
const MONO = "font-['JetBrains_Mono_Variable',ui-monospace,monospace]";
const SERIF = "font-['Newsreader_Variable',Georgia,serif]";
const LABEL = `${MONO} text-[11px] uppercase tracking-[0.18em]`;
const INK = "text-neutral-900 dark:text-white";
const SOFT = "text-neutral-900/65 dark:text-white/65";
const OUTLINE = `${LABEL} rounded-full border border-neutral-900/40 px-4 py-2 hover:bg-neutral-900 hover:text-white dark:border-white/40 dark:hover:bg-white dark:hover:text-black`;
const SOLID = `${LABEL} rounded-full bg-neutral-900 px-4 py-2 text-white hover:bg-neutral-700 dark:bg-white dark:text-black dark:hover:bg-white/80`;
const TEXT_LINK = `${LABEL} whitespace-nowrap underline underline-offset-4 ${SOFT} hover:text-neutral-900 dark:hover:text-white`;
const ROUND = `${MONO} flex h-10 w-10 items-center justify-center rounded-full border border-neutral-900/40 text-base hover:bg-neutral-900 hover:text-white disabled:pointer-events-none disabled:opacity-30 dark:border-white/40 dark:hover:bg-white dark:hover:text-black`;

/** Pixels of sideways drag that turn one leaf of a held book. */
const DRAG_PER_LEAF = 200;

const pad = (value: number): string => String(value).padStart(2, "0");

const isUi = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest("[data-ui]") !== null;

const prefersReducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const isDark = (): boolean =>
  document.documentElement.classList.contains("dark");

const resolveLibraryStage = (
  stage: string | undefined,
  count: number,
): { active: number; target: number } | null => {
  if (!stage) return null;
  if (stage === "end") return { active: count, target: outroStop(count) };
  const bySlug = BOOKS.findIndex((book) => book.slug === stage);
  if (bySlug >= 0) return { active: bySlug, target: stopFor(bySlug, 0) };
  if (/^\d+$/.test(stage)) {
    const index = Number(stage) - 1;
    if (index >= 0 && index < count) {
      return { active: index, target: stopFor(index, 0) };
    }
  }
  return null;
};

const libraryStagePath = (active: number, count: number): string => {
  if (active < 0) return "/";
  if (active >= count) return "/library/end";
  const book = BOOKS[active];
  return book ? `/library/${book.slug}` : "/";
};

const TONE = { soft: SOFT, solid: SOLID, outline: OUTLINE };

/** Shown instead of the scene when WebGL is unavailable. */
const PlainList = () => (
  <PlainChapter
    chapter="mind"
    className={`bg-[#dde3e8] ${INK} dark:bg-neutral-950`}
    tone={{ ...TONE, rule: "border-neutral-900/15 dark:border-white/15" }}
    kicker={COPY.mind.kicker(BOOKS.length)}
    title={COPY.mind.title}
    body={COPY.mind.plainBody}
    end={COPY.mindEnd}
  >
    {BOOKS.map((book, index) => (
      <li
        key={book.slug}
        className="border-t border-neutral-900/15 py-6 dark:border-white/15"
      >
        <p className={`${LABEL} ${SOFT}`}>
          {pad(index + 1)} · {book.category} · {book.date}
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">
          <Link
            to={`/scribbles/${book.slug}`}
            state={{ from: "story" }}
            className="hover:underline"
          >
            {book.title}
          </Link>
        </h2>
        <p className={`${SERIF} mt-3 text-lg leading-relaxed ${SOFT}`}>
          {book.excerpt}
        </p>
      </li>
    ))}
  </PlainChapter>
);

/**
 * A flight through a room of floating books, one for each Scribbles post.
 * Page scroll moves the camera and turns the pages; clicking a book picks
 * it up.
 */
export const Library = () => {
  const { stage } = useParams<{ stage?: string }>();
  const navigate = useNavigate();
  const count = BOOKS.length;
  const initial = resolveLibraryStage(stage, count);

  const trackRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const targetRef = useRef(initial ? initial.target : INTRO);
  const hoverRef = useRef(-1);
  const heldRef = useRef(0);
  const drag = useRef({ active: false, y: 0, moved: 0 });
  const leaf = useRef({ active: false, x: 0, from: 0, moved: 0 });
  const syncedStageRef = useRef<string | undefined>(stage);
  const mountedRef = useRef(false);

  const [active, setActive] = useState(initial ? initial.active : -1);
  const [spread, setSpread] = useState(0);
  const [hover, setHover] = useState(-1);
  const [open, setOpen] = useState<number | null>(null);
  const [shown, setShown] = useState(
    initial && initial.active >= 0 && initial.active < count
      ? initial.active
      : 0,
  );
  const [held, setHeld] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reduced, setReduced] = useState(prefersReducedMotion);
  const { markReady, revealed } = useStory();
  const revealedRef = useRef(revealed);

  // The engine lives for as long as the page does.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let engine: Engine;
    try {
      engine = new Engine(host, {
        books: BOOKS,
        dark: isDark(),
        reduced: prefersReducedMotion(),
        onActive: (index, at) => {
          setActive(index);
          setSpread(at);
        },
      });
    } catch {
      setFailed(true);
      return;
    }
    engineRef.current = engine;
    engine.holdOpening(!revealedRef.current);
    engine.setTarget(targetRef.current);
    // Development only: lets the scene be stepped from the console (window.__library.step(120)).
    if (import.meta.env.DEV)
      (window as unknown as { __library?: Engine }).__library = engine;
    const themeObserver = new MutationObserver(() => engine.setDark(isDark()));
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

  // The flight pushes in once the story's veil has lifted.
  useEffect(() => {
    revealedRef.current = revealed;
    engineRef.current?.holdOpening(!revealed);
  }, [revealed]);

  useEffect(() => {
    if (failed || count === 0) return;
    markReady("mind");
  }, [count, failed, markReady]);

  const onTarget = useCallback((value: number) => {
    targetRef.current = value;
    engineRef.current?.setTarget(value);
  }, []);
  const { aim, scrollToValue, stops } = useStops(trackRef, {
    count,
    locked: open !== null,
    reduced,
    onTarget,
  });

  // Jump straight to a deep-linked book after ScrollRestoration settles.
  const initialTargetRef = useRef(initial ? initial.target : null);
  useEffect(() => {
    if (initialTargetRef.current !== null) {
      scrollToValue(initialTargetRef.current, true);
    }
  }, [scrollToValue]);

  // Respond when the route stage changes externally (e.g. direct link or Back/Forward).
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (stage === syncedStageRef.current) return;
    syncedStageRef.current = stage;
    const next = resolveLibraryStage(stage, count);
    setOpen(null);
    scrollToValue(next ? next.target : INTRO);
  }, [count, scrollToValue, stage]);

  // Keep the URL in sync with the active book so any point can be shared directly.
  useEffect(() => {
    const nextPath = libraryStagePath(active, count);
    const nextStage =
      nextPath === "/" ? undefined : nextPath.slice("/library/".length);
    if (nextStage === syncedStageRef.current) return;
    syncedStageRef.current = nextStage;
    navigate(nextPath, { replace: true });
  }, [active, count, navigate]);

  // Tell the engine which part of the page a picked-up book should fill.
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
    if (open === null) return;
    setShown(open);
    hoverRef.current = -1;
    setHover(-1);
    engineRef.current?.setHover(-1);
    // Reading a book: the page stays where it is.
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

  // The flight keeps pace with the page being read, so that putting the
  // book back leaves it open where it was.
  useEffect(() => {
    if (open !== null) scrollToValue(stopFor(open, held));
  }, [held, open, scrollToValue]);

  /** Show a spread of the book in hand. */
  const turnTo = useCallback((value: number) => {
    const next = Math.min(SPREADS - 1, Math.max(0, Math.round(value)));
    heldRef.current = next;
    setHeld(next);
    engineRef.current?.setHeldSpread(next);
  }, []);

  /** Pick up a book, bringing the flight to rest on it first. */
  const pickUp = useCallback(
    (index: number) => {
      const here = bookAt(targetRef.current, count) === index;
      // A book already in front stays on its page; another opens at its start.
      turnTo(here ? spreadAt(targetRef.current - index) : 2);
      setOpen(index);
    },
    [count, turnTo],
  );

  const putBack = useCallback(() => setOpen(null), []);

  /** Move the flight by a number of stops. */
  const stepBy = useCallback(
    (delta: number) => {
      // Count from where a move already under way is going, so that quick
      // presses each count.
      const from = aim() ?? targetRef.current;
      let here = 0;
      for (let i = 1; i < stops.length; i++) {
        if (Math.abs(stops[i] - from) < Math.abs(stops[here] - from)) {
          here = i;
        }
      }
      const next = Math.min(stops.length - 1, Math.max(0, here + delta));
      scrollToValue(stops[next]);
    },
    [aim, scrollToValue, stops],
  );

  /** Fly to a book's first spread; past the last book is the chapter's end. */
  const goToBook = useCallback(
    (index: number) => {
      if (index >= count) {
        scrollToValue(outroStop(count));
        return;
      }
      scrollToValue(stopFor(Math.max(0, index), 0));
    },
    [count, scrollToValue],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      const at = aim() ?? targetRef.current;
      const ending = isOutro(at, count);
      const here = ending ? count : bookAt(at, count);
      const reading = open !== null;
      switch (event.key) {
        case "Escape":
          if (listOpen) setListOpen(false);
          else putBack();
          break;
        case "ArrowRight":
        case "ArrowDown":
          event.preventDefault();
          if (reading) turnTo(heldRef.current + 1);
          else stepBy(1);
          break;
        case "ArrowLeft":
        case "ArrowUp":
          event.preventDefault();
          if (reading) turnTo(heldRef.current - 1);
          else stepBy(-1);
          break;
        case "PageDown":
          event.preventDefault();
          if (!reading) goToBook(here + 1);
          break;
        case "PageUp":
          event.preventDefault();
          if (!reading) {
            if (here <= 0) scrollToValue(INTRO);
            else goToBook(here - 1);
          }
          break;
        case "Home":
          event.preventDefault();
          if (reading) turnTo(0);
          else scrollToValue(INTRO);
          break;
        case "End":
          event.preventDefault();
          if (reading) turnTo(SPREADS - 1);
          else scrollToValue(outroStop(count));
          break;
        case "Enter":
        case " ":
          if (target?.closest("button, a")) return;
          event.preventDefault();
          if (reading) putBack();
          else if (ending) focusHandOff();
          else if (here >= 0) pickUp(here);
          else goToBook(0);
          break;
        default:
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    aim,
    count,
    goToBook,
    listOpen,
    open,
    pickUp,
    putBack,
    scrollToValue,
    stepBy,
    turnTo,
  ]);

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
    if (index === bookAt(targetRef.current, count)) pickUp(index);
    else goToBook(index);
  };

  // Turning the pages of the book in hand by dragging across it.
  const onLeafDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (open === null || event.button !== 0) return;
    leaf.current = {
      active: true,
      x: event.clientX,
      from: heldRef.current,
      moved: 0,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onLeafMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const state = leaf.current;
    if (!state.active) return;
    const dx = event.clientX - state.x;
    state.moved = Math.max(state.moved, Math.abs(dx));
    if (state.moved < 5) return;
    // Pulling a page to the left turns it over.
    const value = Math.min(
      SPREADS - 1,
      Math.max(0, state.from - dx / DRAG_PER_LEAF),
    );
    heldRef.current = value;
    engineRef.current?.setHeldSpread(value);
  };

  const onLeafUp = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const state = leaf.current;
    if (!state.active) return;
    state.active = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (state.moved < 5) {
      // A tap turns one leaf: forward on the right-hand page, back on the left.
      const rect = event.currentTarget.getBoundingClientRect();
      const forward = event.clientX > rect.left + rect.width / 2;
      turnTo(state.from + (forward ? 1 : -1));
    } else {
      turnTo(heldRef.current);
    }
  };

  if (failed) return <PlainList />;
  if (count === 0) return <PlainList />;

  const current = active >= 0 && active < count ? BOOKS[active] : null;
  const atEnd = active === count;
  const story = BOOKS[shown];
  const isOpen = open !== null;
  const pillVisible = hover >= 0 && !isOpen;

  return (
    <main
      ref={trackRef}
      className={`${SANS} relative bg-[#b7c0c8] ${INK} dark:bg-[#0a0d11]`}
      // One screen and a bit per book, and one more for the chapter's end.
      style={{ height: `calc(100svh + ${(count + 1) * 140}svh)` }}
    >
      <div
        ref={stageRef}
        role="group"
        aria-roledescription="carousel"
        aria-label={`Library: ${count} posts from Scribbles, one book each`}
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
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-[#dfe4e8]/85 via-[#dfe4e8]/35 to-transparent dark:from-black/75 dark:via-black/30" />

        <StoryHeader
          chapter="mind"
          tone="adaptive"
          navLabel="Library"
          onBrandClick={(event) => {
            // Already here: the name goes back to the start of the chapter.
            event.preventDefault();
            putBack();
            scrollToValue(INTRO);
          }}
          onIndex={() => setListOpen(true)}
        />

        <div
          aria-live="polite"
          inert={isOpen}
          className={`absolute bottom-0 left-0 max-w-[min(92vw,44rem)] p-5 transition-opacity duration-300 md:p-8 ${
            isOpen ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          {atEnd ? (
            <div
              key="end"
              className="animate-walk-in motion-reduce:animate-none"
            >
              <ChapterHandOff
                from="mind"
                tone={TONE}
                {...COPY.mindEnd}
                back={{
                  label: COPY.mindEnd.back,
                  onClick: () => goToBook(0),
                }}
              />
            </div>
          ) : current ? (
            <div
              key={current.slug}
              className="animate-walk-in motion-reduce:animate-none"
            >
              <p className={`${LABEL} ${SOFT}`}>
                <span className={INK}>
                  {pad(active + 1)} / {pad(count)}
                </span>
                <span className="mx-2 opacity-50">·</span>
                {current.category}
                <span className="mx-2 opacity-50">·</span>
                {current.date}
              </p>
              <h1 className="mt-3 text-3xl font-bold leading-[0.98] tracking-tight sm:text-4xl md:text-5xl [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:text-2xl">
                {current.head}
              </h1>
              {current.sub && (
                <p
                  className={`${SERIF} mt-2 max-w-xl text-lg italic ${SOFT} md:text-xl [@media(max-height:520px)]:hidden`}
                >
                  {current.sub}
                </p>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
                <button
                  type="button"
                  data-ui
                  onClick={() => pickUp(active)}
                  className={`${OUTLINE} inline-flex items-center gap-2`}
                >
                  Pick it up
                  <span aria-hidden="true">↗</span>
                </button>
                <Link
                  data-ui
                  to={`/scribbles/${current.slug}`}
                  state={{ from: "story" }}
                  className={TEXT_LINK}
                >
                  Read the post <span aria-hidden="true">→</span>
                </Link>
                <ol
                  aria-label={`Spread ${spread + 1} of ${SPREADS}`}
                  className="flex items-center gap-1.5"
                >
                  {Array.from({ length: SPREADS }, (_, at) => (
                    <li
                      key={at}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        at === spread
                          ? "w-5 bg-neutral-900 dark:bg-white"
                          : "w-1.5 bg-neutral-900/30 dark:bg-white/35"
                      }`}
                    />
                  ))}
                </ol>
              </div>
            </div>
          ) : (
            <div
              key="intro"
              className="animate-walk-in motion-reduce:animate-none"
            >
              <p className={`${LABEL} ${SOFT}`}>{COPY.mind.kicker(count)}</p>
              <h1
                data-chapter-heading
                tabIndex={-1}
                className="mt-3 text-4xl font-bold leading-[0.95] tracking-tight outline-none sm:text-5xl md:text-6xl [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:text-3xl"
              >
                {COPY.mind.title}
              </h1>
              <p
                className={`${SERIF} mt-3 max-w-xl text-lg ${SOFT} md:text-xl [@media(max-height:520px)]:hidden`}
              >
                {COPY.mind.body}
              </p>
              <button
                type="button"
                data-ui
                onClick={() => goToBook(0)}
                className={`${OUTLINE} mt-5 inline-flex items-center gap-2`}
              >
                {COPY.mind.start}
                <span aria-hidden="true">↓</span>
              </button>
            </div>
          )}
        </div>

        <ol
          data-ui
          aria-label="Books"
          inert={isOpen}
          className={`absolute right-3 top-1/2 hidden -translate-y-1/2 flex-col items-end transition-opacity duration-300 sm:flex md:right-6 ${
            isOpen ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          {BOOKS.map((book, index) => (
            <li key={book.slug}>
              <button
                type="button"
                aria-label={`Go to ${book.title}`}
                aria-current={index === active ? "true" : undefined}
                onClick={() => goToBook(index)}
                className="group flex h-6 w-10 items-center justify-end"
              >
                <span
                  className={`block h-0.5 rounded-full transition-all duration-300 group-hover:w-7 ${
                    index === active
                      ? "w-8 bg-neutral-900 dark:bg-white"
                      : "w-3 bg-neutral-900/40 dark:bg-white/45"
                  }`}
                />
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              aria-label={COPY.mindEnd.kicker}
              aria-current={atEnd ? "true" : undefined}
              onClick={() => goToBook(count)}
              className="group flex h-6 w-10 items-center justify-end"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 group-hover:w-3 ${
                  atEnd
                    ? "w-3 bg-neutral-900 dark:bg-white"
                    : "w-1.5 bg-neutral-900/40 dark:bg-white/45"
                }`}
              />
            </button>
          </li>
        </ol>

        <p
          className={`${LABEL} pointer-events-none absolute bottom-5 right-5 hidden ${SOFT} transition-opacity duration-500 md:bottom-8 md:right-8 md:block ${
            active < 0 && !isOpen ? "opacity-100" : "opacity-0"
          }`}
        >
          Scroll to fly <span aria-hidden="true">↓</span>
        </p>

        <div
          ref={pillRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 will-change-transform"
        >
          <div
            className={`${LABEL} ml-4 mt-4 rounded-full bg-neutral-900 px-3 py-1.5 text-white transition-all duration-200 dark:bg-white dark:text-black ${
              pillVisible ? "scale-100 opacity-100" : "scale-75 opacity-0"
            }`}
          >
            {hover === active ? "Pick up" : "Fly here"}
          </div>
        </div>

        <section
          aria-label={story.title}
          aria-hidden={!isOpen}
          inert={!isOpen}
          className={`absolute inset-0 grid grid-rows-[44%_1fr] transition-opacity duration-500 md:grid-cols-[56%_1fr] md:grid-rows-1 ${
            isOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <div
            data-ui
            role="group"
            aria-label="The open book. Drag across it, or use the arrow keys, to turn the pages."
            className="relative cursor-ew-resize touch-none"
            onPointerDown={onLeafDown}
            onPointerMove={onLeafMove}
            onPointerUp={onLeafUp}
            onPointerCancel={onLeafUp}
          >
            <div
              ref={slotRef}
              className="absolute inset-x-4 bottom-2 top-20 md:inset-x-10 md:bottom-16 md:top-24"
            />
          </div>
          <div
            data-ui
            data-scroll
            className="flex flex-col overflow-y-auto bg-gradient-to-t from-[#dfe4e8]/90 to-[#dfe4e8]/40 px-5 dark:from-black/80 dark:to-black/30 md:bg-gradient-to-l md:from-[#dfe4e8]/85 md:to-transparent md:px-10 md:pr-16 dark:md:from-black/70"
          >
            <div className="my-auto pb-8 pt-5 md:pt-24">
              <p className={`${LABEL} ${SOFT}`}>
                <span className={INK}>
                  {pad(shown + 1)} / {pad(count)}
                </span>
                <span className="mx-2 opacity-50">·</span>
                {story.category}
                <span className="mx-2 opacity-50">·</span>
                {story.date}
              </p>
              <h2 className="mt-3 text-2xl font-bold leading-tight tracking-tight md:text-4xl">
                {story.title}
              </h2>
              <p
                className={`${SERIF} mt-4 max-w-xl text-lg leading-relaxed text-neutral-900/85 dark:text-white/85`}
              >
                {story.excerpt}
              </p>
              <div className="mt-6 flex max-w-xl items-center gap-3 border-t border-neutral-900/20 pt-5 dark:border-white/20">
                <button
                  type="button"
                  aria-label="Previous pages"
                  tabIndex={isOpen ? 0 : -1}
                  disabled={held <= 0}
                  onClick={() => turnTo(heldRef.current - 1)}
                  className={ROUND}
                >
                  <span aria-hidden="true">←</span>
                </button>
                <button
                  type="button"
                  aria-label="Next pages"
                  tabIndex={isOpen ? 0 : -1}
                  disabled={held >= SPREADS - 1}
                  onClick={() => turnTo(heldRef.current + 1)}
                  className={ROUND}
                >
                  <span aria-hidden="true">→</span>
                </button>
                <p aria-live="polite" className={`${LABEL} ${SOFT}`}>
                  Spread {held + 1} of {SPREADS}
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to={`/scribbles/${story.slug}`}
                  state={{ from: "story" }}
                  tabIndex={isOpen ? 0 : -1}
                  className={SOLID}
                >
                  Read the post <span aria-hidden="true">→</span>
                </Link>
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={putBack}
                  className={OUTLINE}
                >
                  Put it back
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
            aria-label="Index of books"
            className="absolute inset-0 z-40 overflow-y-auto bg-[#dfe4e8]/95 p-5 backdrop-blur-sm dark:bg-black/85 md:p-8"
          >
            <div className="mx-auto max-w-3xl">
              <div className="flex items-center justify-between">
                <p className={`${LABEL} ${SOFT}`}>Index</p>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setListOpen(false)}
                  className={OUTLINE}
                >
                  Close
                </button>
              </div>
              <ol className="mt-6">
                {BOOKS.map((book, index) => (
                  <li
                    key={book.slug}
                    className="flex items-baseline gap-4 border-t border-neutral-900/15 dark:border-white/15"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setListOpen(false);
                        putBack();
                        goToBook(index);
                      }}
                      className="group flex min-w-0 flex-1 items-baseline gap-4 py-4 text-left"
                    >
                      <span className={`${LABEL} w-8 shrink-0 ${SOFT}`}>
                        {pad(index + 1)}
                      </span>
                      <span className="flex-1 text-xl font-bold tracking-tight group-hover:underline md:text-2xl">
                        {book.head}
                      </span>
                      <span className={`${LABEL} hidden ${SOFT} sm:inline`}>
                        {book.category}
                      </span>
                    </button>
                    <Link
                      to={`/scribbles/${book.slug}`}
                      state={{ from: "story" }}
                      aria-label={`Read ${book.title}`}
                      className={`${TEXT_LINK} shrink-0`}
                    >
                      Read <span aria-hidden="true">→</span>
                    </Link>
                  </li>
                ))}
                <li className="border-t border-neutral-900/15 dark:border-white/15">
                  <button
                    type="button"
                    onClick={() => {
                      setListOpen(false);
                      putBack();
                      goToBook(count);
                    }}
                    className="group flex w-full items-baseline gap-4 py-4 text-left"
                  >
                    <span className={`${LABEL} w-8 shrink-0 ${SOFT}`}>
                      <span aria-hidden="true">→</span>
                    </span>
                    <span className="flex-1 text-xl font-bold tracking-tight group-hover:underline md:text-2xl">
                      {COPY.mindEnd.kicker}
                    </span>
                  </button>
                </li>
              </ol>
            </div>
          </div>
        )}
      </div>

      <div className="sr-only">
        <h2>All books</h2>
        <ol>
          {BOOKS.map((book) => (
            <li key={book.slug}>
              <h3>
                <Link to={`/scribbles/${book.slug}`} state={{ from: "story" }}>
                  {book.title}
                </Link>
              </h3>
              <p>{book.excerpt}</p>
            </li>
          ))}
        </ol>
        <StoryLink to="journey">{COPY.mindEnd.next}</StoryLink>
      </div>
    </main>
  );
};
