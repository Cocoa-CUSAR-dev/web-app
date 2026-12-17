"use client";

import {
  Alert,
  Box,
  Button,
  Drawer,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useState } from "react";

import { systemLogApi } from "./systemLogApi";
import type {
  LiveData,
  LivePerson,
  LiveStatus,
  LogEventRow,
  LogHealth,
} from "./systemLogTypes";
import TestGroupSelect, { ALL_GROUPS, groupParam } from "./TestGroupSelect";
import {
  ago,
  Avatar,
  C,
  Card,
  CardTitle,
  ChannelBadge,
  duration,
  Empty,
  eventText,
  eventTone,
  flowLabel,
  personName,
  Pill,
  stepLabel,
  tableSx,
  TONE,
  type Tone,
} from "./ui";

export { duration } from "./ui";

// Polled, not pushed: Vercel functions can't hold a connection open
// (implementation plan §7.3).
export const LIVE_REFRESH_MS = 3_000;

const STATUS: Record<LiveStatus, { label: string; tone: Tone; hint: string }> =
  {
    stuck: {
      label: "Stuck",
      tone: "red",
      hint: "3+ answers refused, or long on one step",
    },
    lost: {
      label: "Lost contact",
      tone: "orange",
      hint: "Mid-task, nothing heard for a while",
    },
    working: { label: "Working", tone: "green", hint: "Moving through a task" },
    away: { label: "Away", tone: "purple", hint: "Switched to another app" },
    done: { label: "Done", tone: "blue", hint: "Finished their last task" },
    idle: { label: "Idle", tone: "grey", hint: "Signed in, no task open" },
  };
// Mid-task statuses: the step, time on it and refused answers are current.
const ACTIVE: LiveStatus[] = ["stuck", "lost", "working", "away"];

function stepNow(p: LivePerson): string {
  if (p.status === "done") return "Finished";
  if (p.last_event === "flow_abandoned")
    return `Gave up at ${stepLabel(p.step)}`;
  return ACTIVE.includes(p.status) ? stepLabel(p.step) : "–";
}

const ORDER: LiveStatus[] = [
  "stuck",
  "lost",
  "working",
  "away",
  "done",
  "idle",
];

function StatusCard({
  status,
  count,
  selected,
  onClick,
}: {
  status: LiveStatus;
  count: number;
  selected: boolean;
  onClick: () => void;
}) {
  const s = STATUS[status];
  const t = TONE[s.tone];
  return (
    <Box
      component={"button"}
      type={"button"}
      onClick={onClick}
      aria-pressed={selected}
      sx={{
        all: "unset",
        boxSizing: "border-box",
        cursor: "pointer",
        bgcolor: C.card,
        borderRadius: "16px",
        border: `1px solid ${selected ? t.dot : C.line}`,
        boxShadow: selected ? `0 0 0 3px ${t.bg}` : "none",
        padding: 2,
        opacity: count ? 1 : 0.6,
        transition: "all 120ms",
        "&:hover": { borderColor: t.dot },
        "&:focus-visible": { outline: `2px solid ${t.dot}` },
      }}
    >
      <Stack direction={"row"} alignItems={"center"} spacing={1}>
        <Box
          sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: t.dot }}
        />
        <Typography fontSize={"0.8125rem"} fontWeight={600} color={C.muted}>
          {s.label}
        </Typography>
      </Stack>
      <Typography
        fontSize={"2rem"}
        fontWeight={700}
        lineHeight={1.2}
        marginTop={0.5}
        color={count ? t.fg : C.faint}
      >
        {count}
      </Typography>
      <Typography fontSize={"0.75rem"} color={C.faint} marginTop={0.25}>
        {s.hint}
      </Typography>
    </Box>
  );
}

function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <Stack
      direction={"row"}
      alignItems={"flex-end"}
      spacing={"3px"}
      height={36}
      aria-hidden
    >
      {values.map((v, i) => (
        <Box
          key={i}
          sx={{
            flex: 1,
            minHeight: 2,
            height: `${(v / max) * 100}%`,
            borderRadius: "3px",
            bgcolor: v ? C.brand : C.line,
            opacity: v ? 0.35 + 0.65 * (i / values.length) : 1,
          }}
        />
      ))}
    </Stack>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: Tone;
}) {
  return (
    <Stack
      direction={"row"}
      justifyContent={"space-between"}
      alignItems={"center"}
      paddingY={1.25}
      borderTop={`1px solid ${C.line}`}
    >
      <Typography fontSize={"0.875rem"} color={C.muted}>
        {label}
      </Typography>
      {tone ? (
        <Pill tone={tone}>{value}</Pill>
      ) : (
        <Typography fontSize={"0.875rem"} fontWeight={600} color={C.text}>
          {value}
        </Typography>
      )}
    </Stack>
  );
}

function SystemCard({ health }: { health: LogHealth | null }) {
  if (!health) return null;
  const total = health.events_per_minute.reduce((a, b) => a + b, 0);
  return (
    <Card>
      <CardTitle title={"Recording"} hint={"Is the log itself healthy?"} />
      <Typography fontSize={"0.75rem"} color={C.muted} marginBottom={1}>
        {"Collecting now"}
      </Typography>
      <Stack
        direction={"row"}
        flexWrap={"wrap"}
        useFlexGap
        gap={0.75}
        marginBottom={2}
      >
        {health.collecting.length ? (
          health.collecting.map((f) => (
            <Pill key={f} tone={"green"} dot>
              {flowLabel(f)}
            </Pill>
          ))
        ) : (
          <Pill tone={"orange"}>{"Nothing: every flow is off"}</Pill>
        )}
      </Stack>
      <Stack
        direction={"row"}
        justifyContent={"space-between"}
        alignItems={"baseline"}
      >
        <Typography fontSize={"0.75rem"} color={C.muted}>
          {"Events, last 15 min"}
        </Typography>
        <Typography fontWeight={700} color={C.text}>
          {total}
        </Typography>
      </Stack>
      <Box marginTop={1} marginBottom={1.5}>
        <Spark values={health.events_per_minute} />
      </Box>
      <Metric
        label={"Phones still catching up"}
        value={health.devices_waiting}
        tone={health.devices_waiting ? "orange" : undefined}
      />
      <Metric
        label={"Server errors, last hour"}
        value={health.app_errors_last_hour}
        tone={health.app_errors_last_hour ? "red" : undefined}
      />
      <Metric
        label={"Warnings, last hour"}
        value={health.app_warnings_last_hour}
      />
    </Card>
  );
}

// Heartbeats arrive every 30 s while a screen is open: fold a run of them
// into one line so the timeline shows what the person did.
type TimelineItem =
  | { kind: "event"; e: LogEventRow }
  | { kind: "beats"; count: number; from: string; to: string };

export function fold(events: LogEventRow[]): TimelineItem[] {
  const out: TimelineItem[] = [];
  for (const e of events) {
    const last = out[out.length - 1];
    if (e.event === "heartbeat") {
      const t = e.client_ts ?? e.ts;
      if (last?.kind === "beats") {
        last.count += 1;
        last.from = t;
      } else out.push({ kind: "beats", count: 1, from: t, to: t });
    } else out.push({ kind: "event", e });
  }
  return out;
}

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function Timeline({ events }: { events: LogEventRow[] }) {
  return (
    <Box component={"ol"} sx={{ listStyle: "none", margin: 0, padding: 0 }}>
      {fold(events).map((item, i) => {
        const tone =
          item.kind === "beats"
            ? TONE.grey
            : TONE[eventTone(item.e.event, item.e.severity)];
        return (
          <Stack
            component={"li"}
            key={item.kind === "event" ? item.e.event_id : `b${i}`}
            direction={"row"}
            spacing={1.5}
          >
            <Typography
              width={"4.5rem"}
              whiteSpace={"nowrap"}
              flexShrink={0}
              fontSize={"0.75rem"}
              color={C.faint}
              paddingTop={"2px"}
            >
              {time(
                item.kind === "event"
                  ? (item.e.client_ts ?? item.e.ts)
                  : item.to,
              )}
            </Typography>
            <Stack alignItems={"center"}>
              <Box
                sx={{
                  width: 10,
                  height: 10,
                  marginTop: "5px",
                  borderRadius: "50%",
                  bgcolor: tone.dot,
                  boxShadow: `0 0 0 3px ${tone.bg}`,
                }}
              />
              <Box flex={1} width={"2px"} bgcolor={C.line} marginY={"4px"} />
            </Stack>
            <Box paddingBottom={2} minWidth={0}>
              {item.kind === "beats" ? (
                <>
                  <Typography fontSize={"0.875rem"} color={C.muted}>
                    {"Still on screen"}
                  </Typography>
                  <Typography fontSize={"0.75rem"} color={C.faint}>
                    {item.count === 1
                      ? "1 check-in"
                      : `${item.count} check-ins, ${time(item.from)}–${time(item.to)}`}
                  </Typography>
                </>
              ) : (
                <>
                  <Typography
                    fontSize={"0.875rem"}
                    fontWeight={600}
                    color={tone.fg}
                  >
                    {item.e.event === "error_shown" &&
                    item.e.props.kind === "saved_offline"
                      ? "Saved on the phone, waiting for signal"
                      : eventText(item.e.event)}
                    {item.e.step &&
                    [
                      "step_entered",
                      "step_completed",
                      "validation_failed",
                    ].includes(item.e.event)
                      ? ` · ${stepLabel(item.e.step)}`
                      : ""}
                    {item.e.event === "field_changed" &&
                    typeof item.e.props.field === "string"
                      ? ` ${item.e.props.field.replace(/_/g, " ")}`
                      : ""}
                  </Typography>
                  <Typography fontSize={"0.75rem"} color={C.faint}>
                    {flowLabel(item.e.flow)}
                  </Typography>
                </>
              )}
            </Box>
          </Stack>
        );
      })}
    </Box>
  );
}

// The PostHog project's page, e.g. https://us.posthog.com/project/813771.
// Unset: no recording link (recording is off, or not set up for this build).
const POSTHOG_PROJECT_URL = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_URL;

/** This person's recordings in PostHog (recordings are named by user id). */
export function recordingsUrl(userId: string, project = POSTHOG_PROJECT_URL) {
  if (!project) return null;
  return `${project.replace(/\/$/, "")}/person/${encodeURIComponent(userId)}#activeTab=sessionRecordings`;
}

function PersonDrawer({
  person,
  updatedAt,
  onClose,
}: {
  person: LivePerson | null;
  /** When the page last refreshed: the history is read again with it. */
  updatedAt: Date | null;
  onClose: () => void;
}) {
  const [events, setEvents] = useState<LogEventRow[] | null>(null);
  const userId = person?.user_id;
  useEffect(() => setEvents(null), [userId]);
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    systemLogApi
      .personEvents(userId)
      .then((rows) => !cancelled && setEvents(rows))
      // Keep what is shown when one refresh fails.
      .catch(() => !cancelled && setEvents((shown) => shown ?? []));
    return () => {
      cancelled = true;
    };
  }, [userId, updatedAt]);

  const name = person ? personName(person) : "";
  const replayLink = person ? recordingsUrl(person.user_id) : null;
  return (
    <Drawer
      anchor={"right"}
      open={person !== null}
      onClose={onClose}
      slotProps={{ paper: { sx: { bgcolor: C.page } } }}
    >
      <Box width={{ xs: "100vw", sm: "26rem" }} padding={3}>
        {person && (
          <>
            <Stack direction={"row"} spacing={1.5} alignItems={"center"}>
              <Avatar name={name} />
              <Box flex={1}>
                <Typography fontWeight={700} color={C.text}>
                  {name}
                </Typography>
                <Stack direction={"row"} spacing={0.75} marginTop={0.5}>
                  <Pill tone={STATUS[person.status].tone} dot>
                    {STATUS[person.status].label}
                  </Pill>
                  <ChannelBadge channel={person.channel} />
                  {person.test_group && (
                    <Pill>{`Group ${person.test_group}`}</Pill>
                  )}
                </Stack>
              </Box>
              <IconButton onClick={onClose} aria-label={"Close"} size={"small"}>
                {"✕"}
              </IconButton>
            </Stack>
            {replayLink && (
              <Button
                href={replayLink}
                target={"_blank"}
                rel={"noopener noreferrer"}
                variant={"outlined"}
                size={"small"}
                fullWidth
                sx={{
                  marginTop: 2,
                  textTransform: "none",
                  borderColor: C.line,
                  color: C.text,
                  bgcolor: C.card,
                }}
              >
                {"▶ Watch screen recordings (PostHog) ↗"}
              </Button>
            )}
            <Card sx={{ marginTop: 2.5 }} padding={2}>
              <Typography fontSize={"0.75rem"} color={C.muted}>
                {"Right now"}
              </Typography>
              <Typography fontWeight={600} color={C.text}>
                {`${flowLabel(person.flow)} · ${stepNow(person)}`}
              </Typography>
              <Typography fontSize={"0.8125rem"} color={C.muted}>
                {`${duration(person.seconds_on_step)} on this step · heard ${ago(person.seconds_since_heard)}`}
                {person.trouble_on_step
                  ? ` · ${person.trouble_on_step} answers refused here`
                  : ""}
              </Typography>
            </Card>
            <Typography
              fontSize={"0.75rem"}
              fontWeight={600}
              color={C.muted}
              textTransform={"uppercase"}
              letterSpacing={"0.04em"}
              marginTop={3}
              marginBottom={1.5}
            >
              {"Today, newest first"}
            </Typography>
            {events === null ? (
              <Empty>{"Loading..."}</Empty>
            ) : events.length === 0 ? (
              <Empty>{"Nothing today."}</Empty>
            ) : (
              <Timeline events={events} />
            )}
          </>
        )}
      </Box>
    </Drawer>
  );
}

function LiveModule() {
  const [group, setGroup] = useState<string>(ALL_GROUPS);
  const [only, setOnly] = useState<LiveStatus | null>(null);
  const [data, setData] = useState<LiveData | null>(null);
  const [health, setHealth] = useState<LogHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [open, setOpen] = useState<LivePerson | null>(null);

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const [live, logHealth] = await Promise.all([
          systemLogApi.live(groupParam(group), signal),
          systemLogApi.health(),
        ]);
        setData(live);
        setHealth(logHealth);
        setError(null);
        setUpdatedAt(new Date());
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setError("Could not load the live view. Trying again shortly.");
      }
    },
    [group],
  );

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    // Not while the tab is in the background: nobody is looking.
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, LIVE_REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [refresh]);

  const people = useMemo(
    () =>
      [...(data?.people ?? [])]
        .filter((p) => only === null || p.status === only)
        .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)),
    [data, only],
  );
  const seenGroups = useMemo(
    () => (data?.people ?? []).map((p) => p.test_group),
    [data],
  );

  return (
    <Stack spacing={2.5}>
      {error && <Alert severity={"warning"}>{error}</Alert>}

      <Box
        display={"grid"}
        gridTemplateColumns={{
          xs: "repeat(2, 1fr)",
          sm: "repeat(3, 1fr)",
          lg: "repeat(6, 1fr)",
        }}
        gap={1.5}
      >
        {ORDER.map((s) => (
          <StatusCard
            key={s}
            status={s}
            count={data?.counts[s] ?? 0}
            selected={only === s}
            onClick={() => setOnly(only === s ? null : s)}
          />
        ))}
      </Box>

      <Box
        display={"grid"}
        gridTemplateColumns={{ xs: "1fr", lg: "minmax(0, 1fr) 18rem" }}
        gap={2.5}
        alignItems={"start"}
      >
        <Card padding={0}>
          <Box padding={2.5} paddingBottom={0}>
            <CardTitle
              title={only ? `${STATUS[only].label} now` : "Everyone right now"}
              hint={
                updatedAt
                  ? `Heard from in the last 30 minutes · updated ${updatedAt.toLocaleTimeString()}`
                  : "Heard from in the last 30 minutes"
              }
              right={
                <TestGroupSelect
                  value={group}
                  onChange={setGroup}
                  seen={seenGroups}
                />
              }
            />
          </Box>
          <Box sx={{ overflowX: "auto" }}>
            <Table sx={tableSx}>
              <TableHead>
                <TableRow>
                  <TableCell>{"Person"}</TableCell>
                  <TableCell>{"Status"}</TableCell>
                  <TableCell>{"Doing"}</TableCell>
                  <TableCell>{"On step"}</TableCell>
                  <TableCell align={"right"}>{"Time here"}</TableCell>
                  <TableCell align={"right"}>{"Last heard"}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {people.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Empty>
                        {data
                          ? only
                            ? "No one with this status."
                            : "No one in the last 30 minutes."
                          : "Loading..."}
                      </Empty>
                    </TableCell>
                  </TableRow>
                )}
                {people.map((p) => {
                  const name = personName(p);
                  return (
                    <TableRow
                      key={p.user_id}
                      className={"clickable"}
                      onClick={() => setOpen(p)}
                    >
                      <TableCell>
                        <Stack
                          direction={"row"}
                          spacing={1.25}
                          alignItems={"center"}
                        >
                          <Avatar name={name} />
                          <Box>
                            <Typography
                              fontSize={"0.875rem"}
                              fontWeight={600}
                              color={C.text}
                            >
                              {name}
                            </Typography>
                            <Typography fontSize={"0.75rem"} color={C.faint}>
                              {p.test_group
                                ? `Group ${p.test_group}`
                                : "No test code"}
                            </Typography>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Pill tone={STATUS[p.status].tone} dot>
                          {STATUS[p.status].label}
                        </Pill>
                      </TableCell>
                      <TableCell>
                        <Stack spacing={0.5} alignItems={"flex-start"}>
                          <Typography fontSize={"0.875rem"} color={C.text}>
                            {flowLabel(p.flow)}
                          </Typography>
                          <ChannelBadge channel={p.channel} />
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography
                          fontSize={"0.875rem"}
                          color={ACTIVE.includes(p.status) ? C.text : C.muted}
                        >
                          {stepNow(p)}
                        </Typography>
                        {ACTIVE.includes(p.status) && p.trouble_on_step > 0 && (
                          <Typography fontSize={"0.75rem"} color={TONE.red.fg}>
                            {`${p.trouble_on_step} answers refused`}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align={"right"}>
                        {ACTIVE.includes(p.status)
                          ? duration(p.seconds_on_step)
                          : "–"}
                      </TableCell>
                      <TableCell align={"right"} sx={{ color: C.muted }}>
                        {ago(p.seconds_since_heard)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>
        </Card>

        <SystemCard health={health} />
      </Box>

      <PersonDrawer
        // The latest row for them, so "Right now" moves too.
        person={
          open && (data?.people.find((p) => p.user_id === open.user_id) ?? open)
        }
        updatedAt={updatedAt}
        onClose={() => setOpen(null)}
      />
    </Stack>
  );
}

export default LiveModule;
