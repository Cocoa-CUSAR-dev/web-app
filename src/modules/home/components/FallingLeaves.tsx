"use client";

import { useContext, useEffect, useRef } from "react";

import { AmbientMotionContext, startLoop } from "../hooks/ambientMotion";
import { palette } from "../papercut/palette";
import { rng } from "../papercut/primitives";

// A few cut-paper cocoa leaves drifting down over the scenes.
//
// Each leaf is a tiny static SVG moved by one Web Animation of its
// transform, which the compositor runs without the main thread (see
// hooks/ambientMotion.ts). This used to be a canvas redrawn from
// requestAnimationFrame, which woke the main thread every frame while the
// page sat still. The motion is the same: a steady fall, a side-to-side
// sway, a slow spin with a wobble, and a flip on one axis (the tumble).

const colors = [
  palette.leaf[1],
  palette.leaf[2],
  palette.young,
  palette.mtn[3],
];

// Same blade outline as the SVG cocoa leaf, normalized to a 100-unit length.
const LEAF_D =
  "M0,0 C14,-17 44,-23 72,-13 C86,-7 96,-1 108,3 C96,9 85,14 72,17 C44,24 14,16 0,0 Z";
const MIDRIB_D = "M2,0 C36,1 72,2 106,3";
// The leaf plus its shadow (a dark copy 18 units lower) in leaf units.
const VIEW = { x: -2, y: -25, width: 112, height: 70 };
// The leaf turns about its stem end (0,0).
const ORIGIN = `${((-VIEW.x / VIEW.width) * 100).toFixed(1)}% ${((-VIEW.y / VIEW.height) * 100).toFixed(1)}%`;
// Keyframes per fall; linear in between.
const STEPS = 120;
const TAU = Math.PI * 2;

// Fixed, seeded leaves: the server and the browser render the same markup.
// Narrow screens show the first few only (global.css), as before: about one
// leaf per 90px of width.
const COUNT = 14;
const r = rng(907);
const leaves = Array.from({ length: COUNT }, (_, i) => ({
  // Spread across the width, jittered so they don't fall in columns.
  left: ((i + 0.15 + r() * 0.7) / COUNT) * 100,
  size: 14 + r() * 16,
  // px per second (0.35-0.9px per 60fps frame).
  speed: (0.35 + r() * 0.55) * 60,
  // Sway amplitude in px.
  sway: (0.6 + r() * 1.2) * 84,
  // Spin in turns per second, either way.
  spin: ((r() - 0.5) * 0.02 * 60) / TAU,
  phase: r(),
  color: colors[Math.floor(r() * colors.length)],
}));

// One fall from above the top edge to below the bottom, `height` px tall.
// Every periodic part makes whole cycles per fall, so the loop is seamless.
function fallKeyframes(leaf: (typeof leaves)[number], height: number) {
  const distance = height + 80;
  const duration = distance / leaf.speed;
  const cycles = (period: number) => Math.max(1, Math.round(duration / period));
  const sways = cycles(8.8);
  const wobbles = cycles(10);
  const tumbles = cycles(5.65);
  const turns = Math.round(leaf.spin * duration);
  const p = leaf.phase * TAU;
  const keyframes: Keyframe[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const u = i / STEPS;
    const x = leaf.sway * Math.cos(TAU * sways * u + p);
    const y = -40 + u * distance;
    const angle = 360 * turns * u + 22 * Math.sin(TAU * wobbles * u + p);
    const flip = Math.cos(TAU * tumbles * u + p);
    keyframes.push({
      transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${angle.toFixed(1)}deg) scaleY(${flip.toFixed(3)})`,
    });
  }
  return { keyframes, duration };
}

function FallingLeaves() {
  const containerRef = useRef<HTMLDivElement>(null);
  const enabled = useContext(AmbientMotionContext);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !enabled) return;
    let stops: (() => void)[] = [];
    const start = () => {
      stops.forEach((stop) => stop());
      const height = container.clientHeight;
      stops = Array.from(container.children)
        .map((element, i) => {
          // Leaves hidden on narrow screens don't animate at all.
          if (getComputedStyle(element).display === "none") return null;
          const { keyframes, duration } = fallKeyframes(leaves[i], height);
          return startLoop(element, keyframes, {
            duration,
            delay: leaves[i].phase * duration,
          });
        })
        .filter((stop) => stop !== null);
    };
    start();
    window.addEventListener("resize", start);
    return () => {
      window.removeEventListener("resize", start);
      stops.forEach((stop) => stop());
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div ref={containerRef} className={"falling-leaves"} aria-hidden={true}>
      {leaves.map((leaf, i) => (
        <div
          key={i}
          className={"falling-leaf"}
          style={{ left: `${leaf.left.toFixed(2)}%`, transformOrigin: ORIGIN }}
        >
          <svg
            viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}
            width={((leaf.size * VIEW.width) / 100).toFixed(1)}
            height={((leaf.size * VIEW.height) / 100).toFixed(1)}
            style={{ display: "block", overflow: "visible" }}
          >
            <path
              d={LEAF_D}
              transform={"translate(0,18)"}
              fill={"rgba(43, 26, 14, 0.14)"}
            />
            <path d={LEAF_D} fill={leaf.color} />
            <path
              d={MIDRIB_D}
              fill={"none"}
              stroke={"rgba(255,255,255,0.4)"}
              strokeWidth={2.5}
            />
          </svg>
        </div>
      ))}
    </div>
  );
}

export default FallingLeaves;
