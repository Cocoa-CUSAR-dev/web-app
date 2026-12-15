"use client";

import {
  Alert,
  Box,
  Button,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";

import { CustomToast } from "@/components/utility/CustomToast";

import { systemLogApi } from "./systemLogApi";
import type { FlowName, FlowTick, Settings } from "./systemLogTypes";
import { FLOW_LABELS, FLOWS } from "./systemLogTypes";
import { filterSx } from "./TestGroupSelect";
import { C, Card, CardTitle, Pill, TONE } from "./ui";

// What is recorded, and for whom (admin). Every change is saved at once; the
// apps pick it up within a minute (the backend's 60 s cache, and the apps
// reread when a send reports a new config_version).

const LEVELS = ["error", "warn", "info", "debug"] as const;

const FLOW_HINT: Record<FlowName, string> = {
  line_join: "LINE: adding the bot, up to linking an account",
  register: "Farmer app: making an account",
  login: "Farmer app and researcher web",
  fill_form: "Farmer app and LINE: answering a form",
  create_form: "Researcher web: building a form",
  review_correct: "Researcher web: fixing an answer",
  export_report: "Researcher web: downloading responses",
};

/** A datetime-local value, for an ISO time or null. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function Row({
  title,
  hint,
  children,
  last = false,
}: {
  title: ReactNode;
  hint?: string;
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      justifyContent={"space-between"}
      alignItems={{ xs: "flex-start", sm: "center" }}
      spacing={2}
      paddingY={1.75}
      borderBottom={last ? 0 : `1px solid ${C.line}`}
    >
      <Box minWidth={0}>
        <Typography fontSize={"0.9375rem"} fontWeight={600} color={C.text}>
          {title}
        </Typography>
        {hint && (
          <Typography fontSize={"0.8125rem"} color={C.muted}>
            {hint}
          </Typography>
        )}
      </Box>
      <Stack direction={"row"} spacing={2} alignItems={"center"} flexShrink={0}>
        {children}
      </Stack>
    </Stack>
  );
}

/** Which form and question hold each tester's test code. */
function TestCodePicker({
  value,
  disabled,
  onSave,
}: {
  value: { form_id: string | null; field: string } | undefined;
  disabled: boolean;
  onSave: (value: { form_id: string | null; field: string }) => void;
}) {
  const [forms, setForms] = useState<{ formId: string; title: string }[]>([]);
  const [fields, setFields] = useState<{ name: string; label: string }[]>([]);
  const formId = value?.form_id ?? "";

  useEffect(() => {
    systemLogApi
      .forms()
      .then(setForms)
      .catch(() => setForms([]));
  }, []);
  useEffect(() => {
    if (!formId) {
      setFields([]);
      return;
    }
    systemLogApi
      .form(formId)
      .then((f) =>
        setFields(
          f.sections.flatMap((s) =>
            s.questions.map((q) => ({ name: q.fieldName, label: q.label })),
          ),
        ),
      )
      .catch(() => setFields([]));
  }, [formId]);

  return (
    <Stack spacing={1.5}>
      <TextField
        select
        size={"small"}
        label={"Form"}
        value={formId || "NONE"}
        disabled={disabled}
        onChange={(e) =>
          onSave({
            form_id: e.target.value === "NONE" ? null : e.target.value,
            field: value?.field ?? "test_code",
          })
        }
        fullWidth
        sx={filterSx}
      >
        <MenuItem value={"NONE"}>{"No test-code form"}</MenuItem>
        {forms.map((f) => (
          <MenuItem key={f.formId} value={f.formId}>
            {f.title}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        size={"small"}
        label={"Question"}
        value={fields.some((f) => f.name === value?.field) ? value?.field : ""}
        disabled={disabled || !formId || fields.length === 0}
        onChange={(e) =>
          onSave({ form_id: formId || null, field: e.target.value })
        }
        fullWidth
        sx={filterSx}
      >
        {fields.map((f) => (
          <MenuItem key={f.name} value={f.name}>
            {f.label}
          </MenuItem>
        ))}
      </TextField>
    </Stack>
  );
}

/** The code a new researcher signs up with. */
function ResearcherCode({
  value,
  disabled,
  onSave,
}: {
  value: string;
  disabled: boolean;
  onSave: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const code = draft.trim();
  const tooShort = code.length > 0 && code.length < 8;
  return (
    <Stack spacing={1.5}>
      <TextField
        size={"small"}
        label={"Sign-up code"}
        value={draft}
        disabled={disabled}
        error={tooShort}
        helperText={
          tooShort
            ? "Use at least 8 characters."
            : code
              ? "Changing it doesn't affect researchers who already signed up."
              : "Empty: nobody can sign up as a researcher."
        }
        onChange={(e) => setDraft(e.target.value)}
        fullWidth
        sx={filterSx}
      />
      <Button
        variant={"outlined"}
        size={"small"}
        disabled={disabled || tooShort || code === value}
        onClick={() => onSave(code)}
        sx={{ textTransform: "none", alignSelf: "flex-start" }}
      >
        {"Save code"}
      </Button>
    </Stack>
  );
}

function SettingsModule() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    systemLogApi
      .settings()
      .then(setSettings)
      .catch(() => setError("Could not load the settings."));
  }, []);

  const save = useCallback(async (key: string, value: unknown) => {
    setSaving(key);
    try {
      setSettings(await systemLogApi.saveSetting(key, value));
      CustomToast.success("Saved", undefined, { duration: 2000 });
    } catch (e) {
      CustomToast.error(
        "Could not save",
        e instanceof Error ? e.message : "Please try again.",
      );
    } finally {
      setSaving(null);
    }
  }, []);

  if (error) return <Alert severity={"error"}>{error}</Alert>;
  if (!settings) return <Typography color={C.faint}>{"Loading..."}</Typography>;

  const values = settings.values;
  const flows = (values["tracking.flows"] ?? {}) as Record<string, FlowTick>;
  const audience = values["tracking.audience"];
  const replay = values["posthog.replay_enabled"] === true;
  const busy = saving !== null;
  const onCount = FLOWS.filter((f) => flows[f]?.on).length;
  const setTick = (flow: FlowName, change: Partial<FlowTick>) =>
    save("tracking.flows", {
      ...flows,
      [flow]: { ...flows[flow], ...change },
    });

  return (
    <Box
      display={"grid"}
      gridTemplateColumns={{ xs: "1fr", lg: "minmax(0, 1fr) 22rem" }}
      gap={2.5}
      alignItems={"start"}
    >
      <Card>
        <CardTitle
          title={"What to record"}
          hint={
            "Every flow starts off. Turn on only what a test day needs, and set an end time so it switches itself off."
          }
          right={
            <Pill tone={onCount ? "green" : "grey"} dot>
              {`${onCount} of ${FLOWS.length} on`}
            </Pill>
          }
        />
        {FLOWS.map((flow, i) => {
          const tick = flows[flow] ?? {
            on: false,
            detail: false,
            until: null,
            forms: null,
          };
          return (
            <Row
              key={flow}
              title={FLOW_LABELS[flow]}
              hint={FLOW_HINT[flow]}
              last={i === FLOWS.length - 1}
            >
              <Stack
                direction={"row"}
                alignItems={"center"}
                spacing={0.5}
                sx={{ opacity: tick.on ? 1 : 0.4 }}
              >
                <Typography fontSize={"0.8125rem"} color={C.muted}>
                  {"Field detail"}
                </Typography>
                <Switch
                  size={"small"}
                  checked={tick.detail}
                  disabled={busy || !tick.on}
                  onChange={(e) => setTick(flow, { detail: e.target.checked })}
                  slotProps={{ input: { "aria-label": `${flow} detail` } }}
                />
              </Stack>
              <TextField
                size={"small"}
                type={"datetime-local"}
                label={"Switch off at"}
                value={toLocalInput(tick.until)}
                disabled={busy || !tick.on}
                slotProps={{ inputLabel: { shrink: true } }}
                onChange={(e) =>
                  setTick(flow, {
                    until: e.target.value
                      ? new Date(e.target.value).toISOString()
                      : null,
                  })
                }
                sx={{ ...filterSx, minWidth: "13rem" }}
              />
              <Switch
                checked={tick.on}
                disabled={busy}
                onChange={(e) => setTick(flow, { on: e.target.checked })}
                slotProps={{ input: { "aria-label": `${flow} on` } }}
              />
            </Row>
          );
        })}
      </Card>

      <Stack spacing={2.5}>
        <Card>
          <CardTitle
            title={"Testers"}
            hint={"Who is recorded, and how they are grouped"}
          />
          <Stack spacing={2}>
            <Box>
              <Typography
                fontSize={"0.8125rem"}
                fontWeight={600}
                color={C.muted}
                marginBottom={1}
              >
                {"Test code comes from"}
              </Typography>
              <TestCodePicker
                value={
                  values["test.form"] as
                    | { form_id: string | null; field: string }
                    | undefined
                }
                disabled={busy}
                onSave={(v) => save("test.form", v)}
              />
              <Typography fontSize={"0.75rem"} color={C.faint} marginTop={1}>
                {
                  "Each tester's latest answer to this question is their group (A, B...)."
                }
              </Typography>
            </Box>
            <TextField
              select
              size={"small"}
              label={"Who is recorded"}
              value={audience === "all" ? "all" : "groups"}
              disabled={busy}
              onChange={(e) =>
                save(
                  "tracking.audience",
                  e.target.value === "all" ? "all" : ["NONE"],
                )
              }
              sx={filterSx}
            >
              <MenuItem value={"all"}>{"Everyone signed in"}</MenuItem>
              <MenuItem value={"groups"}>{"Only some test groups"}</MenuItem>
            </TextField>
            {Array.isArray(audience) && (
              <TextField
                size={"small"}
                label={"Test groups"}
                helperText={"Comma separated. NONE = people with no code yet."}
                defaultValue={(audience as string[]).join(", ")}
                disabled={busy}
                onBlur={(e) =>
                  save(
                    "tracking.audience",
                    e.target.value
                      .split(",")
                      .map((g) => g.trim())
                      .filter(Boolean),
                  )
                }
                sx={filterSx}
              />
            )}
          </Stack>
        </Card>

        <Card>
          <CardTitle
            title={"New researchers"}
            hint={
              "They type this code to sign up. Share it only with the team."
            }
          />
          <ResearcherCode
            value={String(values["signup.researcher_code"] ?? "")}
            disabled={busy}
            onSave={(v) => save("signup.researcher_code", v)}
          />
        </Card>

        <Card>
          <CardTitle title={"Extras"} />
          <Row
            title={"Business events"}
            hint={"Failed logins, password resets, roles added"}
          >
            <Switch
              checked={values["tracking.business_events"] === true}
              disabled={busy}
              onChange={(e) =>
                save("tracking.business_events", e.target.checked)
              }
            />
          </Row>
          <Row title={"Lowest level kept"} hint={"Server log detail"} last>
            <TextField
              select
              size={"small"}
              value={String(values["log.level"] ?? "info")}
              disabled={busy}
              onChange={(e) => save("log.level", e.target.value)}
              sx={{ ...filterSx, minWidth: "7rem" }}
            >
              {LEVELS.map((l) => (
                <MenuItem key={l} value={l}>
                  {l}
                </MenuItem>
              ))}
            </TextField>
          </Row>
        </Card>

        <Card
          sx={{
            borderColor: replay ? TONE.orange.dot : C.line,
            bgcolor: replay ? TONE.orange.bg : C.card,
          }}
        >
          <Row title={"Screen recording"} hint={"PostHog, test days only"} last>
            <Switch
              color={"warning"}
              checked={replay}
              disabled={busy}
              onChange={(e) => save("posthog.replay_enabled", e.target.checked)}
            />
          </Row>
          <Typography fontSize={"0.8125rem"} color={TONE.orange.fg}>
            {
              "Recordings are a video of the farmers' screen: names, phone numbers and answers are visible, and stored on PostHog (US). Turn on only after testers agreed, and off after the session."
            }
          </Typography>
        </Card>
      </Stack>
    </Box>
  );
}

export default SettingsModule;
