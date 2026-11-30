"use client";

import { createContext, type RefObject, useContext, useEffect } from "react";

// The landing page's endless ambient motion (swaying trees, drifting clouds,
// flapping birds, falling leaves, the scroll hint), run as Web Animations
// instead of CSS animations.
//
// Why not CSS: React listens for `animationiteration` at the root of every
// page, so each time any CSS animation finished a loop, the browser stopped
// to fire that event on the main thread and ran a full frame -- with the
// short loops here (a 0.55s wing flap, leaves tumbling) that was ~20 times a
// second, and each of those frames re-ran style for every animated layer.
// An idle landing page kept a slow CPU busy (see the PR for numbers).
// Web Animations fire no per-loop events; animating only transform, they
// run entirely on the compositor.
//
// They are also paused while the page scrolls (setAmbientPaused, from
// HomeModule): every scroll frame runs on the main thread anyway, and each
// running animation adds to its style work.

type LoopName =
  | "sway"
  | "leaf"
  | "drift"
  | "spin"
  | "fly"
  | "flap"
  | "scrollLine";

interface Loop {
  keyframes: Keyframe[];
  // Seconds.
  duration: number;
  easing: string;
  direction?: PlaybackDirection;
}

const rotate = (from: number, to: number): Keyframe[] => [
  { transform: `rotate(${from}deg)` },
  { transform: `rotate(${to}deg)` },
];

const loops: Record<LoopName, Loop> = {
  sway: {
    keyframes: [
      { transform: "rotate(-0.6deg)" },
      { transform: "rotate(0.8deg)" },
      { transform: "rotate(-0.6deg)" },
    ],
    duration: 7,
    easing: "ease-in-out",
  },
  leaf: {
    keyframes: [
      { transform: "rotate(-1.4deg)" },
      { transform: "rotate(1.8deg)" },
      { transform: "rotate(-1.4deg)" },
    ],
    duration: 5.5,
    easing: "ease-in-out",
  },
  drift: {
    keyframes: [
      { transform: "translateX(-3%)" },
      { transform: "translateX(3%)" },
    ],
    duration: 34,
    easing: "ease-in-out",
    direction: "alternate",
  },
  spin: { keyframes: rotate(0, 360), duration: 160, easing: "linear" },
  fly: {
    keyframes: [
      { transform: "translate(-10%, 2%)" },
      { transform: "translate(55%, -3%)" },
      { transform: "translate(120%, 1%)" },
    ],
    duration: 42,
    easing: "linear",
  },
  flap: {
    keyframes: [{ transform: "scaleY(1)" }, { transform: "scaleY(0.3)" }],
    duration: 0.55,
    easing: "ease-in-out",
    direction: "alternate",
  },
  scrollLine: {
    keyframes: [
      { transform: "translateY(-100%)" },
      { transform: "translateY(200%)" },
    ],
    duration: 1.8,
    easing: "cubic-bezier(0.65, 0, 0.35, 1)",
  },
};

// Whether ambient motion runs at all: off in lite mode and under
// prefers-reduced-motion (HomeModule provides it).
const AmbientMotionContext = createContext(false);

const running = new Set<Animation>();
let paused = false;

// Starts an endless loop on `element`; returns the cleanup. `delay` (seconds)
// starts it part-way through, so neighbours don't move in lockstep.
function startLoop(
  element: Element,
  keyframes: Keyframe[],
  timing: {
    duration: number;
    delay?: number;
    easing?: string;
    direction?: PlaybackDirection;
  },
) {
  // Easing per keyframe segment, as a CSS animation-timing-function does
  // (the `easing` option would stretch one curve over the whole loop).
  const eased = keyframes.map((keyframe) => ({
    easing: timing.easing ?? "linear",
    ...keyframe,
  }));
  const animation = element.animate(eased, {
    duration: timing.duration * 1000,
    delay: -(timing.delay ?? 0) * 1000,
    direction: timing.direction ?? "normal",
    iterations: Infinity,
  });
  if (paused) animation.pause();
  running.add(animation);
  return () => {
    running.delete(animation);
    animation.cancel();
  };
}

function setAmbientPaused(next: boolean) {
  if (next === paused) return;
  paused = next;
  running.forEach((animation) => (next ? animation.pause() : animation.play()));
}

// Runs one of the named loops on the element in `ref` while ambient motion
// is on. No loop name: nothing runs.
function useAmbientLoop(
  ref: RefObject<Element | null>,
  name: LoopName | undefined,
  delay = 0,
) {
  const enabled = useContext(AmbientMotionContext);
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled || !name) return;
    const { keyframes, ...timing } = loops[name];
    return startLoop(element, keyframes, { ...timing, delay });
  }, [ref, enabled, name, delay]);
}

export {
  AmbientMotionContext,
  type LoopName,
  setAmbientPaused,
  startLoop,
  useAmbientLoop,
};
