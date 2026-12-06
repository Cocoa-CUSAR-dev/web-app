"use client";

import { Box, Typography, useTheme } from "@mui/material";

// The cup is drawn in a 120x120 box; the loader shows it at 96px.
const SIZE = 96;
const pct = (units: number) => `${((units / 120) * 100).toFixed(2)}%`;
// Inside of the cup, where the cocoa may show.
const CUP_INSIDE = `polygon(${pct(35.5)} ${pct(54)}, ${pct(84.5)} ${pct(54)}, ${pct(79)} ${pct(94)}, ${pct(41)} ${pct(94)})`;

function CocoaCupLoader({
  caption,
  accessibleLabel = "Loading",
}: {
  /** Visible text under the animation. Omit for icon-only (the default). */
  caption?: string;
  /** Screen-reader-only label; never rendered as visible text. */
  accessibleLabel?: string;
}) {
  const theme = useTheme();
  const { dark, light } = theme.palette.primary;
  // The liquid represents actual cocoa, so it stays this brown regardless
  // of the app's brand color -- not derived from the theme on purpose.
  const cocoaBrown = "#6F4426";

  return (
    <Box
      display={"flex"}
      flexDirection={"column"}
      alignItems={"center"}
      gap={1.5}
      py={4}
    >
      {/* Only the liquid and the steam move, and both are plain boxes
          animated by transform/opacity (global.css), which the compositor
          runs off the main thread. The liquid used to be an SVG <rect> whose
          y/height were animated: the page re-ran style, layout and paint for
          it every frame, on the screen shown while a page is still loading. */}
      <Box
        position={"relative"}
        width={SIZE}
        height={SIZE}
        role={"img"}
        aria-label={accessibleLabel}
        sx={{ "& > *": { position: "absolute", inset: 0 } }}
      >
        <Box sx={{ clipPath: CUP_INSIDE }}>
          {/* Full cup: x 30-90, y 54-98; the bottom edge stays put. */}
          <Box
            className={"cocoa-cup-loader-liquid"}
            position={"absolute"}
            left={pct(30)}
            top={pct(54)}
            width={pct(60)}
            height={pct(44)}
            bgcolor={cocoaBrown}
          />
        </Box>
        <svg width={SIZE} height={SIZE} viewBox={"0 0 120 120"}>
          <path
            d={"M34,52 L86,52 L80,96 L40,96 Z"}
            fill={"none"}
            stroke={dark}
            strokeWidth={2}
          />
          <path
            d={"M86,58 C100,58 100,80 86,80"}
            fill={"none"}
            stroke={dark}
            strokeWidth={2}
          />
        </svg>
        <svg
          className={"cocoa-cup-loader-steam"}
          width={SIZE}
          height={SIZE}
          viewBox={"0 0 120 120"}
        >
          <g
            stroke={light}
            strokeWidth={1.5}
            fill={"none"}
            strokeLinecap={"round"}
          >
            <path d={"M48,44 C44,36 52,32 48,24"} />
            <path d={"M60,44 C56,36 64,32 60,24"} />
            <path d={"M72,44 C68,36 76,32 72,24"} />
          </g>
        </svg>
      </Box>
      {caption && (
        <Typography variant={"body2"} color={"text.secondary"}>
          {caption}
        </Typography>
      )}
    </Box>
  );
}

export default CocoaCupLoader;
