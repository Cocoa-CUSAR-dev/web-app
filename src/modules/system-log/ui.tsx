"use client";

import type { SxProps, Theme } from "@mui/material";
import { Box, Stack, Typography } from "@mui/material";
import type { ReactNode } from "react";

import { FLOW_LABELS, type FlowName } from "./systemLogTypes";

// The look of the behaviour pages: a calm grey page, white rounded cards
// with a hairline border, big numbers, and colour only where it means
// something (a status, a channel).

export const C = {
  page: "#F5F6F3",
  card: "#FFFFFF",
  line: "#E6E8E2",
  text: "#1D2420",
  muted: "#6B736D",
  faint: "#9AA19B",
  brand: "#518D29",
  brandSoft: "#EEF5E8",
};

export type Tone = "red" | "orange" | "green" | "blue" | "grey" | "purple";

export const TONE: Record<Tone, { fg: string; bg: string; dot: string }> = {
  red: { fg: "#B42318", bg: "#FEF3F2", dot: "#F04438" },
  orange: { fg: "#B54708", bg: "#FFFAEB", dot: "#F79009" },
  green: { fg: "#2B6A14", bg: "#EEF5E8", dot: "#4CA02A" },
  blue: { fg: "#175CD3", bg: "#EFF8FF", dot: "#2E90FA" },
  grey: { fg: "#475467", bg: "#F2F4F7", dot: "#98A2B3" },
  purple: { fg: "#5925DC", bg: "#F4F3FF", dot: "#7A5AF8" },
};

export function Card({
  children,
  sx,
  padding = 2.5,
}: {
  children: ReactNode;
  sx?: SxProps<Theme>;
  padding?: number;
}) {
  return (
    <Box
      sx={{
        bgcolor: C.card,
        border: `1px solid ${C.line}`,
        borderRadius: "16px",
        padding,
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

export function CardTitle({
  title,
  hint,
  right,
}: {
  title: string;
  hint?: string;
  right?: ReactNode;
}) {
  return (
    <Stack
      direction={"row"}
      justifyContent={"space-between"}
      alignItems={"flex-start"}
      marginBottom={2}
      spacing={2}
    >
      <Box>
        <Typography fontWeight={650} fontSize={"1rem"} color={C.text}>
          {title}
        </Typography>
        {hint && (
          <Typography fontSize={"0.8125rem"} color={C.muted}>
            {hint}
          </Typography>
        )}
      </Box>
      {right}
    </Stack>
  );
}

/** A small rounded label: a status, a group, an outcome. */
export function Pill({
  tone = "grey",
  children,
  dot = false,
}: {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
}) {
  const t = TONE[tone];
  return (
    <Box
      component={"span"}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        paddingX: "10px",
        height: "24px",
        borderRadius: "999px",
        bgcolor: t.bg,
        color: t.fg,
        fontSize: "0.75rem",
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {dot && (
        <Box
          component={"span"}
          sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: t.dot }}
        />
      )}
      {children}
    </Box>
  );
}

const CHANNEL: Record<string, { label: string; tone: Tone }> = {
  line: { label: "LINE", tone: "green" },
  mobile: { label: "Farmer app", tone: "blue" },
  web: { label: "Researcher web", tone: "purple" },
};

export function ChannelBadge({ channel }: { channel: string }) {
  const c = CHANNEL[channel] ?? { label: channel, tone: "grey" as Tone };
  return <Pill tone={c.tone}>{c.label}</Pill>;
}

/** A round badge with the last two digits of a phone number or initials. */
export function Avatar({ name }: { name: string }) {
  const digits = name.replace(/\D/g, "");
  const text =
    digits.length >= 2
      ? digits.slice(-2)
      : name
          .replace(/[^\p{L}\p{N}]/gu, "")
          .slice(0, 2)
          .toUpperCase();
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  return (
    <Box
      sx={{
        width: 32,
        height: 32,
        flexShrink: 0,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        fontSize: "0.75rem",
        fontWeight: 700,
        color: `hsl(${hash} 45% 30%)`,
        bgcolor: `hsl(${hash} 55% 92%)`,
      }}
    >
      {text}
    </Box>
  );
}

export function flowLabel(flow: string | null): string {
  return flow ? (FLOW_LABELS[flow as FlowName] ?? flow) : "–";
}

/** "question:weight_kg" -> "weight kg"; other steps as written. */
export function stepLabel(step: string | null): string {
  if (!step) return "–";
  const [, rest] = step.split(":");
  return (rest ?? step).replace(/^lt_/, "").replace(/_/g, " ");
}

const EVENT_TEXT: Record<string, string> = {
  flow_started: "Started",
  step_entered: "Opened",
  step_completed: "Answered",
  field_changed: "Typed in",
  validation_failed: "Answer not accepted",
  back_pressed: "Went back",
  app_paused: "Left the app",
  app_resumed: "Came back",
  flow_completed: "Finished",
  flow_abandoned: "Gave up",
  error_shown: "Saw an error",
  heartbeat: "Still on screen",
  login_failed: "Login failed",
  message_before_linking: "Wrote to the bot, not linked yet",
  line_linked: "Linked their LINE account",
  role_added: "Got a role",
  account_created: "Account made",
};

/** Who this is: the username, or the LINE name of someone with no account. */
export function personName(p: {
  username: string | null;
  line_name: string | null;
  user_id: string | null;
}) {
  if (p.username) return p.username;
  if (p.line_name) return p.line_name;
  return p.user_id ? `New on LINE · ${p.user_id.slice(0, 4)}` : "someone";
}

export function eventText(event: string): string {
  return EVENT_TEXT[event] ?? event.replace(/_/g, " ");
}

export function eventTone(event: string, severity: string): Tone {
  if (event === "flow_completed") return "green";
  if (event === "flow_abandoned" || severity === "error") return "red";
  if (severity === "warn" || event === "back_pressed") return "orange";
  if (event === "app_paused" || event === "heartbeat") return "grey";
  return "blue";
}

export function duration(seconds: number | null): string {
  if (seconds === null) return "–";
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function ago(seconds: number): string {
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}

/** Shared table look: quiet header, roomy rows, hover on clickable rows. */
export const tableSx: SxProps<Theme> = {
  "& th": {
    color: C.muted,
    fontSize: "0.75rem",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    whiteSpace: "nowrap",
    borderBottom: `1px solid ${C.line}`,
    bgcolor: "#FAFBF9",
    paddingY: 1.25,
  },
  "& td": {
    borderBottom: `1px solid ${C.line}`,
    color: C.text,
    fontSize: "0.875rem",
    paddingY: 1.25,
  },
  "& tbody tr:last-of-type td": { borderBottom: 0 },
  "& tbody tr.clickable": { cursor: "pointer" },
  "& tbody tr.clickable:hover td": { bgcolor: "#F7F9F5" },
};

export function Empty({ children }: { children: ReactNode }) {
  return (
    <Typography color={C.faint} fontSize={"0.875rem"} paddingY={3}>
      {children}
    </Typography>
  );
}
