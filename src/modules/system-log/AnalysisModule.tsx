"use client";

import {
  Alert,
  Box,
  Dialog,
  DialogContent,
  IconButton,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useMemo, useState } from "react";

import { Timeline } from "./LiveModule";
import { systemLogApi } from "./systemLogApi";
import type { FlowName, FlowRun, LogEventRow } from "./systemLogTypes";
import { FLOW_LABELS, FLOWS } from "./systemLogTypes";
import TestGroupSelect, {
  ALL_GROUPS,
  filterSx,
  groupParam,
} from "./TestGroupSelect";
import {
  Avatar,
  C,
  Card,
  CardTitle,
  ChannelBadge,
  duration,
  Empty,
  flowLabel,
  personName,
  Pill,
  stepLabel,
  tableSx,
  TONE,
  type Tone,
} from "./ui";

const HEALTH: Record<FlowRun["health"], { tone: Tone; label: string }> = {
  red: { tone: "red", label: "Struggled" },
  amber: { tone: "orange", label: "Some trouble" },
  green: { tone: "green", label: "Smooth" },
};
const OUTCOME: Record<FlowRun["outcome"], { tone: Tone; label: string }> = {
  completed: { tone: "blue", label: "Finished" },
  abandoned: { tone: "red", label: "Gave up" },
  open: { tone: "grey", label: "Not closed" },
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export interface Glance {
  attempts: number;
  completedShare: number | null;
  abandonedShare: number | null;
  medianActiveSeconds: number | null;
  wrongAnswersPerAttempt: number | null;
  dropOff: { step: string; count: number }[];
}

/** The numbers at the top of the page, from the attempts shown. */
export function glance(runs: FlowRun[]): Glance {
  const closed = runs.filter((r) => r.outcome !== "open");
  const completed = closed.filter((r) => r.outcome === "completed");
  const abandoned = closed.filter((r) => r.outcome === "abandoned");
  const where = new Map<string, number>();
  abandoned.forEach((r) => {
    const step = r.last_step ?? "(before the first step)";
    where.set(step, (where.get(step) ?? 0) + 1);
  });
  return {
    attempts: runs.length,
    completedShare: closed.length ? completed.length / closed.length : null,
    abandonedShare: closed.length ? abandoned.length / closed.length : null,
    medianActiveSeconds: median(completed.map((r) => r.active_seconds)),
    wrongAnswersPerAttempt: runs.length
      ? runs.reduce((sum, r) => sum + r.invalid_count, 0) / runs.length
      : null,
    dropOff: [...where.entries()]
      .map(([step, count]) => ({ step, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
  };
}

function percent(share: number | null): string {
  return share === null ? "–" : `${Math.round(share * 100)}%`;
}

function Kpi({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  tone?: Tone;
}) {
  return (
    <Card padding={2.25}>
      <Typography fontSize={"0.8125rem"} fontWeight={600} color={C.muted}>
        {label}
      </Typography>
      <Typography
        fontSize={"2rem"}
        fontWeight={700}
        lineHeight={1.2}
        marginTop={0.5}
        color={tone ? TONE[tone].fg : C.text}
      >
        {value}
      </Typography>
      <Typography fontSize={"0.75rem"} color={C.faint} marginTop={0.25}>
        {note}
      </Typography>
    </Card>
  );
}

function OutcomeBar({ runs }: { runs: FlowRun[] }) {
  const parts = (["completed", "abandoned", "open"] as const).map((o) => ({
    o,
    n: runs.filter((r) => r.outcome === o).length,
  }));
  const total = Math.max(1, runs.length);
  return (
    <>
      <Stack
        direction={"row"}
        height={14}
        borderRadius={"7px"}
        overflow={"hidden"}
        bgcolor={C.line}
      >
        {parts.map(({ o, n }) =>
          n ? (
            <Box
              key={o}
              width={`${(n / total) * 100}%`}
              bgcolor={TONE[OUTCOME[o].tone].dot}
            />
          ) : null,
        )}
      </Stack>
      <Stack direction={"row"} spacing={2.5} marginTop={1.5}>
        {parts.map(({ o, n }) => (
          <Stack key={o} direction={"row"} spacing={0.75} alignItems={"center"}>
            <Box
              width={8}
              height={8}
              borderRadius={"50%"}
              bgcolor={TONE[OUTCOME[o].tone].dot}
            />
            <Typography fontSize={"0.8125rem"} color={C.muted}>
              {`${OUTCOME[o].label} `}
              <b style={{ color: C.text }}>{n}</b>
            </Typography>
          </Stack>
        ))}
      </Stack>
    </>
  );
}

function ChannelSplit({ runs }: { runs: FlowRun[] }) {
  const channels = [...new Set(runs.map((r) => r.channel))].sort();
  return (
    <Stack spacing={1.25} marginTop={2.5}>
      {channels.map((ch) => {
        const mine = runs.filter((r) => r.channel === ch);
        const closed = mine.filter((r) => r.outcome !== "open");
        const done = closed.filter((r) => r.outcome === "completed").length;
        return (
          <Stack
            key={ch}
            direction={"row"}
            alignItems={"center"}
            justifyContent={"space-between"}
          >
            <ChannelBadge channel={ch} />
            <Typography fontSize={"0.8125rem"} color={C.muted}>
              {`${mine.length} attempts · `}
              <b style={{ color: C.text }}>
                {closed.length
                  ? `${Math.round((done / closed.length) * 100)}% finished`
                  : "none closed"}
              </b>
            </Typography>
          </Stack>
        );
      })}
    </Stack>
  );
}

/** Group A next to group B: the same numbers as the top cards, per group. */
function GroupCompare({ runs }: { runs: FlowRun[] }) {
  const groups = [...new Set(runs.map((r) => r.test_group ?? "NONE"))].sort(
    (a, b) => (a === "NONE" ? 1 : b === "NONE" ? -1 : a.localeCompare(b)),
  );
  if (groups.length === 0) return <Empty>{"No attempts."}</Empty>;
  return (
    <Table sx={{ ...tableSx, "& td, & th": { paddingX: 1 } }}>
      <TableHead>
        <TableRow>
          <TableCell>{"Group"}</TableCell>
          <TableCell align={"right"}>{"Attempts"}</TableCell>
          <TableCell align={"right"}>{"Finished"}</TableCell>
          <TableCell align={"right"}>{"Typical time"}</TableCell>
          <TableCell align={"right"}>{"Refused"}</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {groups.map((grp) => {
          const g = glance(
            runs.filter((r) => (r.test_group ?? "NONE") === grp),
          );
          return (
            <TableRow key={grp}>
              <TableCell>
                <Pill tone={grp === "NONE" ? "grey" : "purple"}>
                  {grp === "NONE" ? "No code" : `Group ${grp}`}
                </Pill>
              </TableCell>
              <TableCell align={"right"}>{g.attempts}</TableCell>
              <TableCell align={"right"}>
                <b>{percent(g.completedShare)}</b>
              </TableCell>
              <TableCell align={"right"}>
                {g.medianActiveSeconds === null
                  ? "–"
                  : duration(Math.round(g.medianActiveSeconds))}
              </TableCell>
              <TableCell align={"right"}>
                {g.wrongAnswersPerAttempt === null
                  ? "–"
                  : g.wrongAnswersPerAttempt.toFixed(1)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

const RANGES = [
  { label: "Today", days: 0 },
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
];

function RunDialog({
  run,
  onClose,
}: {
  run: FlowRun | null;
  onClose: () => void;
}) {
  const [events, setEvents] = useState<LogEventRow[] | null>(null);
  useEffect(() => {
    if (!run) return;
    let cancelled = false;
    setEvents(null);
    systemLogApi
      .flowRunEvents(run.flow_id)
      .then((rows) => !cancelled && setEvents(rows))
      .catch(() => !cancelled && setEvents([]));
    return () => {
      cancelled = true;
    };
  }, [run]);

  return (
    <Dialog
      open={run !== null}
      onClose={onClose}
      maxWidth={"sm"}
      fullWidth
      slotProps={{
        paper: { sx: { borderRadius: "20px", bgcolor: C.page } },
      }}
    >
      {run && (
        <DialogContent sx={{ padding: 3 }}>
          <Stack
            direction={"row"}
            justifyContent={"space-between"}
            alignItems={"flex-start"}
          >
            <Box>
              <Typography fontWeight={700} fontSize={"1.125rem"}>
                {`${FLOW_LABELS[run.flow] ?? run.flow} · ${personName(run)}`}
              </Typography>
              <Stack direction={"row"} spacing={0.75} marginTop={0.75}>
                <Pill tone={OUTCOME[run.outcome].tone} dot>
                  {OUTCOME[run.outcome].label}
                </Pill>
                <ChannelBadge channel={run.channel} />
                <Pill>{`${duration(Math.round(run.active_seconds))} active`}</Pill>
              </Stack>
            </Box>
            <IconButton onClick={onClose} aria-label={"Close"} size={"small"}>
              {"✕"}
            </IconButton>
          </Stack>
          <Box marginTop={3}>
            {events === null ? (
              <Empty>{"Loading..."}</Empty>
            ) : (
              <Timeline events={events} />
            )}
          </Box>
        </DialogContent>
      )}
    </Dialog>
  );
}

function AnalysisModule() {
  const [flow, setFlow] = useState<FlowName | "ALL">("fill_form");
  const [since, setSince] = useState<string>(daysAgo(7));
  const [until, setUntil] = useState<string>(daysAgo(-1));
  const [group, setGroup] = useState<string>(ALL_GROUPS);
  const [runs, setRuns] = useState<FlowRun[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<FlowRun | null>(null);

  useEffect(() => {
    let cancelled = false;
    setRuns(null);
    systemLogApi
      .flowRuns({
        flow: flow === "ALL" ? undefined : flow,
        since: since ? `${since}T00:00:00Z` : undefined,
        until: until ? `${until}T00:00:00Z` : undefined,
        group: groupParam(group),
      })
      .then((rows) => {
        if (cancelled) return;
        setRuns(rows);
        setError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setRuns([]);
        setError("Could not load the attempts.");
      });
    return () => {
      cancelled = true;
    };
  }, [flow, since, until, group]);

  const list = useMemo(() => runs ?? [], [runs]);
  const g = useMemo(() => glance(list), [list]);
  const seenGroups = useMemo(() => list.map((r) => r.test_group), [list]);
  const activeRange = RANGES.find(
    (r) => since === daysAgo(r.days) && until === daysAgo(-1),
  );

  return (
    <Stack spacing={2.5}>
      <Card padding={2}>
        <Stack
          direction={"row"}
          spacing={1.5}
          flexWrap={"wrap"}
          useFlexGap
          alignItems={"center"}
        >
          <TextField
            select
            size={"small"}
            label={"Flow"}
            value={flow}
            onChange={(e) => setFlow(e.target.value as FlowName | "ALL")}
            sx={{ ...filterSx, minWidth: "13rem" }}
          >
            <MenuItem value={"ALL"}>{"Every flow"}</MenuItem>
            {FLOWS.map((f) => (
              <MenuItem key={f} value={f}>
                {FLOW_LABELS[f]}
              </MenuItem>
            ))}
          </TextField>
          <TestGroupSelect
            value={group}
            onChange={setGroup}
            seen={seenGroups}
          />
          <Stack
            direction={"row"}
            bgcolor={"#EEF0EB"}
            borderRadius={"10px"}
            padding={"3px"}
          >
            {RANGES.map((r) => {
              const on = activeRange === r;
              return (
                <Box
                  key={r.label}
                  component={"button"}
                  type={"button"}
                  onClick={() => {
                    setSince(daysAgo(r.days));
                    setUntil(daysAgo(-1));
                  }}
                  sx={{
                    all: "unset",
                    cursor: "pointer",
                    paddingX: 1.5,
                    paddingY: 0.625,
                    borderRadius: "8px",
                    fontSize: "0.8125rem",
                    fontWeight: 600,
                    color: on ? C.text : C.muted,
                    bgcolor: on ? C.card : "transparent",
                    boxShadow: on ? "0 1px 2px rgba(16,24,40,0.1)" : "none",
                  }}
                >
                  {r.label}
                </Box>
              );
            })}
          </Stack>
          <TextField
            size={"small"}
            type={"date"}
            label={"From"}
            value={since}
            onChange={(e) => setSince(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            sx={{ ...filterSx, minWidth: "10rem" }}
          />
          <TextField
            size={"small"}
            type={"date"}
            label={"Until (not including)"}
            value={until}
            onChange={(e) => setUntil(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            sx={{ ...filterSx, minWidth: "10rem" }}
          />
        </Stack>
      </Card>

      {error && <Alert severity={"warning"}>{error}</Alert>}

      <Box
        display={"grid"}
        gridTemplateColumns={{
          xs: "repeat(2, 1fr)",
          md: "repeat(3, 1fr)",
          lg: "repeat(5, 1fr)",
        }}
        gap={1.5}
      >
        <Kpi
          label={"Attempts"}
          value={String(g.attempts)}
          note={"Started in this range"}
        />
        <Kpi
          label={"Finished"}
          value={percent(g.completedShare)}
          note={"Of the attempts that ended"}
          tone={"blue"}
        />
        <Kpi
          label={"Gave up"}
          value={percent(g.abandonedShare)}
          note={"Of the attempts that ended"}
          tone={g.abandonedShare ? "red" : undefined}
        />
        <Kpi
          label={"Typical time"}
          value={
            g.medianActiveSeconds === null
              ? "–"
              : duration(Math.round(g.medianActiveSeconds))
          }
          note={"To finish, time in the app only"}
        />
        <Kpi
          label={"Answers refused"}
          value={
            g.wrongAnswersPerAttempt === null
              ? "–"
              : g.wrongAnswersPerAttempt.toFixed(1)
          }
          note={"Per attempt, on average"}
        />
      </Box>

      <Box
        display={"grid"}
        gridTemplateColumns={{ xs: "1fr", md: "1fr 1fr", lg: "1fr 1fr 1fr" }}
        gap={2.5}
      >
        <Card>
          <CardTitle
            title={"Test groups side by side"}
            hint={"Typical time counts finished attempts only"}
          />
          <GroupCompare runs={list} />
        </Card>
        <Card>
          <CardTitle
            title={"How attempts ended"}
            hint={"And how each channel did"}
          />
          {list.length ? (
            <>
              <OutcomeBar runs={list} />
              <ChannelSplit runs={list} />
            </>
          ) : (
            <Empty>{runs === null ? "Loading..." : "No attempts."}</Empty>
          )}
        </Card>
        <Card>
          <CardTitle
            title={"Where people gave up"}
            hint={"The last step before they left"}
          />
          {g.dropOff.length === 0 ? (
            <Empty>{"Nobody gave up in this range."}</Empty>
          ) : (
            <Stack spacing={1.5}>
              {g.dropOff.map((d) => (
                <Box key={d.step}>
                  <Stack
                    direction={"row"}
                    justifyContent={"space-between"}
                    marginBottom={0.5}
                  >
                    <Typography fontSize={"0.875rem"} color={C.text}>
                      {stepLabel(d.step)}
                    </Typography>
                    <Typography
                      fontSize={"0.875rem"}
                      fontWeight={700}
                      color={TONE.red.fg}
                    >
                      {d.count}
                    </Typography>
                  </Stack>
                  <Box height={8} borderRadius={"4px"} bgcolor={TONE.red.bg}>
                    <Box
                      height={"100%"}
                      borderRadius={"4px"}
                      bgcolor={TONE.red.dot}
                      width={`${(d.count / g.dropOff[0].count) * 100}%`}
                    />
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
        </Card>
      </Box>

      <Card padding={0}>
        <Box padding={2.5} paddingBottom={0}>
          <CardTitle
            title={"Attempts"}
            hint={"Newest first. Open one to replay its steps."}
          />
        </Box>
        <Box sx={{ overflowX: "auto" }}>
          <Table sx={tableSx}>
            <TableHead>
              <TableRow>
                <TableCell>{"Person"}</TableCell>
                <TableCell>{"Flow"}</TableCell>
                <TableCell>{"Outcome"}</TableCell>
                <TableCell>{"How it went"}</TableCell>
                <TableCell>{"Last step"}</TableCell>
                <TableCell align={"right"}>{"Active"}</TableCell>
                <TableCell align={"right"}>{"Refused · back"}</TableCell>
                <TableCell align={"right"}>{"Started"}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {list.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8}>
                    <Empty>
                      {runs === null
                        ? "Loading..."
                        : "No attempts in this range."}
                    </Empty>
                  </TableCell>
                </TableRow>
              )}
              {list.map((r) => {
                const name = personName(r);
                return (
                  <TableRow
                    key={r.flow_id}
                    className={"clickable"}
                    onClick={() => setOpen(r)}
                  >
                    <TableCell>
                      <Stack
                        direction={"row"}
                        spacing={1.25}
                        alignItems={"center"}
                      >
                        <Avatar name={name} />
                        <Box>
                          <Typography fontSize={"0.875rem"} fontWeight={600}>
                            {name}
                          </Typography>
                          <Typography fontSize={"0.75rem"} color={C.faint}>
                            {r.test_group
                              ? `Group ${r.test_group}`
                              : "No test code"}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack spacing={0.5} alignItems={"flex-start"}>
                        <Typography fontSize={"0.875rem"}>
                          {flowLabel(r.flow)}
                        </Typography>
                        <ChannelBadge channel={r.channel} />
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Pill tone={OUTCOME[r.outcome].tone}>
                        {OUTCOME[r.outcome].label}
                      </Pill>
                    </TableCell>
                    <TableCell>
                      <Pill tone={HEALTH[r.health].tone} dot>
                        {HEALTH[r.health].label}
                      </Pill>
                    </TableCell>
                    <TableCell>{stepLabel(r.last_step)}</TableCell>
                    <TableCell align={"right"}>
                      {duration(Math.round(r.active_seconds))}
                    </TableCell>
                    <TableCell align={"right"}>
                      {`${r.invalid_count} · ${r.back_count}`}
                    </TableCell>
                    <TableCell
                      align={"right"}
                      sx={{ color: C.muted, whiteSpace: "nowrap" }}
                    >
                      {new Date(r.started_at).toLocaleString([], {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      </Card>

      <RunDialog run={open} onClose={() => setOpen(null)} />
    </Stack>
  );
}

export default AnalysisModule;
