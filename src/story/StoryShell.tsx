import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChapterVeil, type VeilPhase } from "./ChapterVeil";
import { CHAPTERS, chapterForPath, type ChapterId } from "./chapters";
import { prefetch } from "./loaders";
import { hasSeen, markSeen } from "./seen";
import { StoryContext, type Story } from "./StoryContext";

/** The shortest time a chapter's title stays up. */
const DWELL_MS = 900;
/** The longest wait for a scene before showing it anyway. */
const TIMEOUT_MS = 4000;
const FADE_MS = 500;

const prefersReducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const BASE_TITLE = "Tawanda Kanyangarara";

/**
 * The layout around the three chapters. It owns the veil between them, so
 * the scenes stay ordinary routes that only report when they are ready.
 */
export const StoryShell = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const here = chapterForPath(location.pathname) ?? CHAPTERS.mind;

  const [chapterId, setChapterId] = useState<ChapterId>(here.id);
  const [phase, setPhase] = useState<VeilPhase>("titled");
  const [card, setCard] = useState(() => !hasSeen(here.id));
  const [viaStory, setViaStory] = useState(false);
  const [readyCount, setReadyCount] = useState(0);
  const [announce, setAnnounce] = useState("");
  const [reduced] = useState(prefersReducedMotion);

  const ready = useRef(new Set<ChapterId>());
  /** When the current title went up. */
  const since = useRef(performance.now());
  /** Set while a move made by go() is under way, so the route change is expected. */
  const moving = useRef<ChapterId | null>(null);
  /** Set once the visitor has moved between chapters inside the shell. */
  const moved = useRef(false);

  const chapter = CHAPTERS[chapterId];

  // A chapter reached by Back, Forward or an ordinary link: cover it at
  // once, before it paints.
  const path = useRef(location.pathname);
  useLayoutEffect(() => {
    if (path.current === location.pathname) return;
    path.current = location.pathname;
    const next = chapterForPath(location.pathname);
    if (!next) return;
    if (moving.current === next.id) {
      moving.current = null;
      return;
    }
    if (next.id === chapterId) return;
    moved.current = true;
    ready.current.delete(next.id);
    since.current = performance.now();
    setChapterId(next.id);
    setCard(!hasSeen(next.id));
    setViaStory(false);
    setPhase("titled");
  }, [chapterId, location.pathname]);

  const markReady = useCallback((id: ChapterId) => {
    if (ready.current.has(id)) return;
    ready.current.add(id);
    setReadyCount((value) => value + 1);
  }, []);

  const go = useCallback(
    (id: ChapterId) => {
      if (phase !== "idle" && phase !== "revealing") return;
      const target = CHAPTERS[id];
      moving.current = id;
      moved.current = true;
      ready.current.delete(id);
      prefetch(id);
      setChapterId(id);
      setCard(true);
      setViaStory(true);
      setPhase("covering");
      window.setTimeout(
        () => {
          since.current = performance.now();
          setPhase("titled");
          navigate(target.path);
        },
        reduced ? 0 : FADE_MS,
      );
    },
    [navigate, phase, reduced],
  );

  // Lift the veil once the scene is ready and the title has had its moment.
  useEffect(() => {
    if (phase !== "titled") return;
    const dwell = card ? DWELL_MS : 0;
    const elapsed = performance.now() - since.current;
    const isReady = ready.current.has(chapterId);
    const wait = isReady
      ? Math.max(0, dwell - elapsed)
      : Math.max(0, TIMEOUT_MS - elapsed);
    const timer = window.setTimeout(() => {
      markSeen(chapterId);
      setPhase("revealing");
    }, wait);
    return () => window.clearTimeout(timer);
  }, [card, chapterId, phase, readyCount]);

  useEffect(() => {
    if (phase !== "revealing") return;
    const current = CHAPTERS[chapterId];
    setAnnounce(
      current.kicker ? `${current.kicker}: ${current.title}` : current.title,
    );
    // After a move, focus goes to the new chapter's heading.
    if (moved.current) {
      const heading =
        document.querySelector<HTMLElement>("[data-chapter-heading]") ??
        document.querySelector<HTMLElement>("main h1");
      if (heading) {
        if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
    const timer = window.setTimeout(
      () => setPhase("idle"),
      reduced ? 0 : FADE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [chapterId, phase, reduced]);

  // Fetch the next chapter while the visitor is busy with this one.
  useEffect(() => {
    if (phase !== "idle" || !chapter.next) return;
    const next = chapter.next;
    const idle = window.requestIdleCallback;
    if (idle) {
      const handle = idle(() => prefetch(next), { timeout: 4000 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = window.setTimeout(() => prefetch(next), 1500);
    return () => window.clearTimeout(timer);
  }, [chapter.next, phase]);

  useEffect(() => {
    document.title = `${chapter.tab} · ${BASE_TITLE}`;
  }, [chapter.tab]);
  useEffect(
    () => () => {
      document.title = BASE_TITLE;
    },
    [],
  );

  // Nothing moves while the veil is up.
  const locked = phase === "covering" || phase === "titled";
  useEffect(() => {
    if (!locked) return;
    const stopKey = (event: KeyboardEvent): void => {
      event.stopImmediatePropagation();
      if (event.key !== "Tab") event.preventDefault();
    };
    const stopScroll = (event: Event): void => event.preventDefault();
    window.addEventListener("keydown", stopKey, true);
    window.addEventListener("wheel", stopScroll, { passive: false });
    window.addEventListener("touchmove", stopScroll, { passive: false });
    return () => {
      window.removeEventListener("keydown", stopKey, true);
      window.removeEventListener("wheel", stopScroll);
      window.removeEventListener("touchmove", stopScroll);
    };
  }, [locked]);

  const story = useMemo<Story>(
    () => ({
      chapter,
      revealed: !locked,
      viaStory,
      go,
      markReady,
    }),
    [chapter, go, locked, markReady, viaStory],
  );

  return (
    <StoryContext.Provider value={story}>
      <div inert={locked}>
        <Outlet />
      </div>
      <ChapterVeil
        chapter={chapter}
        phase={phase}
        card={card}
        reduced={reduced}
      />
      <p role="status" className="sr-only">
        {announce}
      </p>
    </StoryContext.Provider>
  );
};
