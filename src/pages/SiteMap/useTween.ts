import { useEffect, useMemo, useRef, type RefObject } from "react";

const MORPH_MS = 1400;

const easeInOut = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

interface Channel {
  value: number;
  from: number;
  to: number;
  start: number;
  moving: boolean;
}

const channel = (value: number): Channel => ({
  value,
  from: value,
  to: value,
  start: 0,
  moving: false,
});

export interface SceneMotion {
  /** Ease between the flat plan (false) and the tilted model (true). */
  setTilted: (tilted: boolean) => void;
  /** Turn the model at once, as a drag does. */
  setSpin: (degrees: number) => void;
  spin: () => number;
}

interface DevHandle {
  set: (tilt: number, spin: number) => void;
}

declare global {
  interface Window {
    __map?: DevHandle;
  }
}

/**
 * Owns the two numbers the whole scene hangs on and writes them to the root
 * element as `--k` (0 flat, 1 tilted) and `--spin`. Styles read them through
 * `calc()`, so no component re-renders while they move.
 */
export const useSceneMotion = (
  root: RefObject<HTMLElement | null>,
  reduced: boolean,
): SceneMotion => {
  const tilt = useRef<Channel>(channel(0));
  const turn = useRef<Channel>(channel(0));
  const frame = useRef(0);
  const reducedRef = useRef(reduced);

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  const motion = useMemo<SceneMotion>(() => {
    const write = (): void => {
      const element = root.current;
      if (!element) return;
      element.style.setProperty("--k", tilt.current.value.toFixed(4));
      element.style.setProperty(
        "--spin",
        `${turn.current.value.toFixed(2)}deg`,
      );
    };

    const advance = (item: Channel, now: number): void => {
      if (!item.moving) return;
      const t = Math.min(1, (now - item.start) / MORPH_MS);
      item.value = item.from + (item.to - item.from) * easeInOut(t);
      if (t >= 1) item.moving = false;
    };

    const tick = (now: number): void => {
      advance(tilt.current, now);
      advance(turn.current, now);
      write();
      frame.current =
        tilt.current.moving || turn.current.moving
          ? requestAnimationFrame(tick)
          : 0;
    };

    const send = (item: Channel, to: number): void => {
      if (reducedRef.current) {
        item.value = to;
        item.to = to;
        item.moving = false;
        write();
        return;
      }
      item.from = item.value;
      item.to = to;
      item.start = performance.now();
      item.moving = true;
      if (!frame.current) frame.current = requestAnimationFrame(tick);
    };

    return {
      setTilted: (tilted) => {
        send(tilt.current, tilted ? 1 : 0);
        // Going flat, unwind the turn the short way round.
        if (!tilted) {
          send(turn.current, Math.round(turn.current.value / 360) * 360);
        }
      },
      setSpin: (degrees) => {
        turn.current.value = degrees;
        turn.current.to = degrees;
        turn.current.moving = false;
        write();
      },
      spin: () => turn.current.value,
    };
  }, [root]);

  useEffect(() => {
    if (import.meta.env.DEV) {
      // The preview pane runs at about one frame a second, so poses are set
      // directly when checking the scene.
      window.__map = {
        set: (k, spin) => {
          tilt.current = channel(k);
          turn.current = channel(spin);
          const element = root.current;
          if (!element) return;
          element.style.setProperty("--k", String(k));
          element.style.setProperty("--spin", `${spin}deg`);
        },
      };
    }
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      if (import.meta.env.DEV) delete window.__map;
    };
  }, [root]);

  return motion;
};
