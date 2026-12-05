import { useCallback, useEffect, useRef, type RefObject } from "react";
import { OUTRO_SPAN } from "./engine/world";

interface WalkScrollOptions {
  count: number;
  /** While true the page does not snap (a sheet is being read). */
  locked: boolean;
  reduced: boolean;
  onTarget: (value: number) => void;
}

const SNAP_AFTER_MS = 180;

/**
 * Turns the page's scroll position inside a tall track into a sheet index
 * that may sit between two sheets, and settles on the nearest sheet shortly
 * after scrolling stops. Index 'count', one past the last sheet, is the end
 * of the chapter.
 */
export const useWalkScroll = (
  track: RefObject<HTMLElement | null>,
  { count, locked, reduced, onTarget }: WalkScrollOptions,
) => {
  const lockedRef = useRef(locked);
  const reducedRef = useRef(reduced);
  const onTargetRef = useRef(onTarget);
  useEffect(() => {
    lockedRef.current = locked;
    reducedRef.current = reduced;
    onTargetRef.current = onTarget;
  }, [locked, reduced, onTarget]);

  const end = count - 1 + OUTRO_SPAN;

  const measure = useCallback(() => {
    const element = track.current;
    if (!element) return null;
    const top = element.getBoundingClientRect().top + window.scrollY;
    return {
      top,
      span: Math.max(1, element.offsetHeight - window.innerHeight),
    };
  }, [track]);

  const scrollToIndex = useCallback(
    (index: number, instant = false) => {
      const range = measure();
      if (!range) return;
      const clamped = Math.min(end, Math.max(0, index));
      window.scrollTo({
        top: range.top + (clamped / end) * range.span,
        behavior: instant || reducedRef.current ? "auto" : "smooth",
      });
    },
    [end, measure],
  );

  useEffect(() => {
    let timer = 0;
    const read = (): number => {
      const range = measure();
      if (!range) return 0;
      const fraction = Math.min(
        1,
        Math.max(0, (window.scrollY - range.top) / range.span),
      );
      return fraction * end;
    };
    const onScroll = (): void => {
      onTargetRef.current(read());
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (lockedRef.current) return;
        const value = read();
        const nearest = Math.round(value);
        if (Math.abs(value - nearest) > 0.004) scrollToIndex(nearest);
      }, SNAP_AFTER_MS);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [end, measure, scrollToIndex]);

  return { scrollToIndex };
};
