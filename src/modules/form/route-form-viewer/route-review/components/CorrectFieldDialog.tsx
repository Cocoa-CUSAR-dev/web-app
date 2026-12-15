"use client";

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";

import { CustomToast } from "@/components/utility/CustomToast";
import { useUserFlow } from "@/hooks/useUserFlow";
import { flowHeaders } from "@/libs/userFlow";

import { ChoiceMap, CorrectFieldResponse, ReviewField } from "../reviewTypes";
import {
  choicesToOffer,
  draftError,
  fieldsClearedBy,
  inputKind,
  isAiExtracted,
} from "../reviewUtils";

type CorrectionTarget = {
  responseId: string;
  field: ReviewField;
  // The whole submission's fields: a choice's list is filtered by its
  // parent's answer (a plot by the farm), and a parent change may clear a
  // dependent answer (#347).
  fields?: ReviewField[];
};

type CorrectFieldDialogProps = {
  formId: string;
  choices?: ChoiceMap;
  target: CorrectionTarget | null;
  onClose: () => void;
  onSaved: (responseId: string, updated: ReviewField) => void;
};

type CorrectFieldFormProps = {
  formId: string;
  choices?: ChoiceMap;
  target: CorrectionTarget;
  onClose: () => void;
  onSaved: (responseId: string, updated: ReviewField) => void;
};

// Mounted only while the dialog is open, so every open starts from the
// field's current value without any reset logic.
function CorrectFieldForm({
  formId,
  choices = {},
  target,
  onClose,
  onSaved,
}: CorrectFieldFormProps) {
  const { responseId, field } = target;
  const fields = target.fields ?? [field];
  const kind = inputKind(field.inputType);
  const offered =
    kind === "choice" ? choicesToOffer(choices[field.fieldName], fields) : [];

  const [draft, setDraft] = useState<string>(
    kind === "boolean"
      ? (field.value ?? "").toLowerCase()
      : (field.value ?? ""),
  );
  const [reason, setReason] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);
  // System log: this correction is one review_correct attempt.
  const flow = useUserFlow("review_correct", {
    formId,
    step: `field:${field.fieldName}`,
  });

  const unchanged = draft.trim() === (field.value ?? "").trim();
  const error = draftError(field.inputType, draft);
  const cleared =
    kind === "choice" && !unchanged && draft
      ? fieldsClearedBy(field.fieldName, draft, choices, fields)
      : [];
  // Don't scold a field the reviewer hasn't touched yet.
  const shownError = unchanged ? null : error;

  const handleSave = async () => {
    setSaving(true);
    setServerError(null);
    try {
      // Raw fetch, not fetchResponse: that one drops the response body on
      // an error, and the backend's 400 message ("Value must be a whole
      // number") is exactly what the reviewer needs to see.
      const response = await fetch(
        `/api/v1/tasks/${encodeURIComponent(formId)}/review/${encodeURIComponent(
          responseId,
        )}/fields/${encodeURIComponent(field.fieldName)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...flowHeaders() },
          body: JSON.stringify({
            value: draft.trim(),
            reason: reason.trim() || undefined,
          }),
        },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setServerError(
          body?.error ?? "Could not save the correction. Please try again.",
        );
        flow.current?.error("rejected", response.status);
        return;
      }
      // CustomToast stays up forever unless told otherwise.
      flow.current?.finished();
      CustomToast.success("Correction saved", undefined, { duration: 3000 });
      onSaved(responseId, (body as CorrectFieldResponse).value);
    } catch (e) {
      console.error(e);
      setServerError("Could not reach the server. Please try again.");
      flow.current?.error("network");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DialogTitle>{"Correct: " + field.label}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} paddingTop={"0.5rem"}>
          {isAiExtracted(field) && (
            <Alert severity={"info"}>
              {"This value was extracted by AI from the farmer's message."}
            </Alert>
          )}
          <Typography variant={"body2"} color={"text.secondary"}>
            {"Current value: " + (field.valueLabel ?? field.value ?? "(empty)")}
          </Typography>

          {kind === "choice" ? (
            <TextField
              select
              size={"small"}
              label={"New value"}
              value={offered.some((c) => c.id === draft) ? draft : ""}
              disabled={saving || offered.length === 0}
              onChange={(e) => setDraft(e.target.value)}
              error={Boolean(shownError)}
              helperText={
                offered.length === 0
                  ? "This question has no choices to pick from"
                  : (shownError ?? " ")
              }
            >
              {offered.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.name}
                </MenuItem>
              ))}
            </TextField>
          ) : kind === "boolean" ? (
            <TextField
              select
              size={"small"}
              label={"New value"}
              value={draft}
              disabled={saving}
              onChange={(e) => setDraft(e.target.value)}
              error={Boolean(shownError)}
              helperText={shownError ?? " "}
            >
              <MenuItem value={"true"}>{"true"}</MenuItem>
              <MenuItem value={"false"}>{"false"}</MenuItem>
            </TextField>
          ) : (
            <TextField
              size={"small"}
              type={kind}
              label={"New value"}
              value={draft}
              disabled={saving}
              onChange={(e) => setDraft(e.target.value)}
              error={Boolean(shownError)}
              helperText={shownError ?? " "}
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput:
                  kind === "number"
                    ? {
                        step:
                          field.inputType.toUpperCase() === "INT" ? 1 : "any",
                      }
                    : undefined,
              }}
            />
          )}

          <TextField
            size={"small"}
            label={"Reason (optional)"}
            value={reason}
            disabled={saving}
            onChange={(e) => setReason(e.target.value)}
          />

          <Typography variant={"caption"} color={"text.secondary"}>
            {
              "This updates the saved submission. Data already copied into other tables (for example harvest records) is not changed."
            }
          </Typography>

          {cleared.length > 0 && (
            <Alert severity={"warning"}>
              {"Saving also clears " +
                cleared.join(", ") +
                ": it doesn't belong to the new choice. Pick it again afterwards."}
            </Alert>
          )}

          {serverError && <Alert severity={"error"}>{serverError}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          {"Cancel"}
        </Button>
        <Button
          variant={"contained"}
          onClick={handleSave}
          disabled={saving || unchanged || error !== null}
        >
          {"Save"}
        </Button>
      </DialogActions>
    </>
  );
}

function CorrectFieldDialog({
  formId,
  choices,
  target,
  onClose,
  onSaved,
}: CorrectFieldDialogProps) {
  return (
    <Dialog open={target !== null} onClose={onClose} fullWidth maxWidth={"sm"}>
      {target && (
        <CorrectFieldForm
          key={target.responseId + target.field.fieldName}
          formId={formId}
          choices={choices}
          target={target}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

export default CorrectFieldDialog;
export type { CorrectionTarget };
