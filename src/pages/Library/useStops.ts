import { useCallback, useEffect, useMemo, useRef, type RefObject } from "react";
import { INTRO, allStops, outroStop } from "./engine/world";

interface StopsOptions {
  count: number;
  /** While true the page does not settle on a stop (a book is being held). */
  locked: boolean;
  reduced: boolean;
  onTarget: (value: number) => void;
}

const SETTLE_AFTER_MS = 180;
/** A push this far past a stop carries on to the next one. */
const NUDGE = 0.018;
/** How close counts as having arrived. */
const ARRIVED = 0.004;
/** How often a move that stalled short of its stop is sent on again. */
const RETRIES = 3;

/**
 * Turns the page's scroll position inside a tall track into a place in the
 * flight, measured in books, and brings it to rest on the nearest stop
 * shortly after scrolling ends. There is a stop for every spread of every
 * book, so one gesture turns about one page.
 */
export const useStops = (
  track: RefObject<HTMLElement | null>,
  { count, locked, reduced, onTarget }: StopsOptions,
) => {
  const lockedRef = useRef(locked);
  const reducedRef = useRef(reduced);
  const onTargetRef = useRef(onTarget);
  useEffect(() => {
    lockedRef.current = locked;
    reducedRef.current = reduced;
    onTargetRef.current = onTarget;
  }, [locked, reduced, onTarget]);

  const stops = useMemo(() => allStops(count), [count]);
  const end = outroStop(count);
  /** Where a move made from code is going, until it gets there. */
  const heading = useRef<number | null>(null);
  const tries = useRef(0);

  const measure = useCallback(() => {
    const element = track.current;
    if (!element) return null;
    const top = element.getBoundingClientRect().top + window.scrollY;
    return {
      top,
      span: Math.max(1, element.offsetHeight - window.innerHeight),
    };
  }, [track]);

  const move = useCallback(
    (value: number, instant: boolean) => {
      const range = measure();
      if (!range) return;
      const clamped = Math.min(end, Math.max(INTRO, value));
      heading.current = clamped;
      window.scrollTo({
        top: range.top + ((clamped - INTRO) / (end - INTRO)) * range.span,
        behavior: instant || reducedRef.current ? "auto" : "smooth",
      });
    },
    [end, measure],
  );

  const scrollToValue = useCallback(
    (value: number, instant = false) => {
      tries.current = 0;
      move(value, instant);
    },
    [move],
  );

  /** The place a move in progress is going to, or null when there is none. */
  const aim = useCallback((): number | null => heading.current, []);

  useEffect(() => {
    let timer = 0;
    const read = (): number => {
      const range = measure();
      if (!range) return INTRO;
      const fraction = Math.min(
        1,
        Math.max(0, (window.scrollY - range.top) / range.span),
      );
      return INTRO + fraction * (end - INTRO);
    };
    const nearest = (value: number): number => {
      let best = 0;
      for (let i = 1; i < stops.length; i++) {
        if (Math.abs(stops[i] - value) < Math.abs(stops[best] - value)) {
          best = i;
        }
      }
      return best;
    };
    let rest = nearest(read());
    const onScroll = (): void => {
      onTargetRef.current(read());
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const value = read();
        const going = heading.current;
        heading.current = null;
        // A move that has stopped short of its stop is sent on its way again.
        if (going !== null && Math.abs(value - going) > ARRIVED) {
          if (tries.current < RETRIES) {
            tries.current += 1;
            rest = nearest(going);
            move(going, false);
            return;
          }
        }
        let next = nearest(value);
        if (lockedRef.current) {
          rest = next;
          return;
        }
        // A small push that would fall back to the same stop goes on instead.
        const moved = value - stops[rest];
        if (next === rest && Math.abs(moved) > NUDGE) {
          next = Math.min(
            stops.length - 1,
            Math.max(0, rest + Math.sign(moved)),
          );
        }
        rest = next;
        if (Math.abs(value - stops[next]) > ARRIVED) {
          scrollToValue(stops[next]);
        }
      }, SETTLE_AFTER_MS);
    };
    // Scrolling by hand takes over from a move made from code.
    const byHand = (): void => {
      heading.current = null;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("wheel", byHand, { passive: true });
    window.addEventListener("touchmove", byHand, { passive: true });
    window.addEventListener("pointerdown", byHand, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("wheel", byHand);
      window.removeEventListener("touchmove", byHand);
      window.removeEventListener("pointerdown", byHand);
    };
  }, [end, measure, move, scrollToValue, stops]);

  return { aim, scrollToValue, stops };
};
