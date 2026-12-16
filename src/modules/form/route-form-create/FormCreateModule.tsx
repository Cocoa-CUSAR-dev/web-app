"use client";

import {
  Button,
  CircularProgress,
  Link,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { CustomToast } from "@/components/utility/CustomToast";
import { useAuthInfo } from "@/hooks/useAuthInfo";
import { useUserFlow } from "@/hooks/useUserFlow";
import { fetchResponse } from "@/libs/fetchResponse";

import {
  findDefinitionProblems,
  withRequiredQuestions,
} from "../formDefinition/formDefinitionChecks";
import FormProblemList from "../formDefinition/FormProblemList";
import {
  FormSaveError,
  saveFormDefinition,
  useHandlerCatalog,
} from "../formDefinition/saveFormDefinition";
import RecurrenceSettings from "../recurrence/RecurrenceSettings";
import { RecurrenceValue } from "../recurrence/recurrenceTypes";
import {
  defaultRecurrenceValue,
  recurrenceError,
  toRecurrenceRequest,
} from "../recurrence/recurrenceUtils";
import ReminderSettings from "../reminder/ReminderSettings";
import { ReminderRecipient, ReminderValue } from "../reminder/reminderTypes";
import {
  defaultReminderValue,
  isReminderValid,
  toRecipientRequests,
  toReminderRequest,
} from "../reminder/reminderUtils";
import {
  GetFormIdResponse,
  GetFormsResponse,
} from "../route-form-edit/formEditTypes";
import AudienceSettings from "./components/AudienceSettings";
import SectionQuestionEditor, {
  emptyQuestion,
  emptySection,
  isSectionsValid,
  MultipleSubmitCheckbox,
} from "./components/SectionQuestionEditor";
import {
  CreateFormRequest,
  HandlerField,
  HandlerFieldsResponse,
  HandlersResponse,
  QuestionInput,
  SectionInput,
} from "./formCreateTypes";

// `duplicateFrom` is ?duplicateFrom=, read by the server page: reading it
// here with useSearchParams() made Next.js render the whole page on the
// client (docs-and-plan#358).
function FormCreateModule({
  duplicateFrom,
}: {
  duplicateFrom?: string | null;
}) {
  const { roles, isAuthenticated } = useAuthInfo();
  const isPageLoading = Boolean(!roles);
  const router = useRouter();
  const duplicateFromFormId = duplicateFrom ?? null;
  const toastIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (isAuthenticated && !roles) {
      router.push("/");
    }
  }, [isAuthenticated, roles, router]);

  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [openAt, setOpenAt] = useState<string>("");
  const [closeAt, setCloseAt] = useState<string>("");
  const [handler, setHandler] = useState<string>("");
  const [isMultipleSubmit, setIsMultipleSubmit] = useState<boolean>(false);
  const [sections, setSections] = useState<SectionInput[]>([emptySection()]);
  const [reminder, setReminder] = useState<ReminderValue>(
    defaultReminderValue(),
  );
  const [recurrence, setRecurrence] = useState<RecurrenceValue>(
    defaultRecurrenceValue(),
  );
  const [recipients, setRecipients] = useState<ReminderRecipient[]>([]);

  const [handlers, setHandlers] = useState<string[] | null>(null);
  const [handlerFields, setHandlerFields] = useState<HandlerField[] | null>(
    null,
  );
  // Which handler handlerFields belongs to -- right after the handler
  // changes, handlerFields still holds the previous handler's columns.
  const [fieldsHandler, setFieldsHandler] = useState<string>("");
  const [boxLoading, setBoxLoading] = useState<boolean>(false);
  const [saveErrors, setSaveErrors] = useState<string[]>([]);
  const catalog = useHandlerCatalog();
  const catalogEntry = catalog?.handlers.find((h) => h.handler === handler);
  const [duplicating, setDuplicating] = useState<boolean>(
    Boolean(duplicateFromFormId),
  );

  // #region duplicate from an existing form
  // openAt/closeAt aren't part of Form.Detail (they live on form.task, which
  // no form-read endpoint exposes today) -- duplicating a form's structure
  // with a fresh, researcher-chosen open/close window is the sane default
  // anyway, so those two fields are deliberately left blank here.
  useEffect(() => {
    if (!duplicateFromFormId) return;
    (async () => {
      try {
        const [formResponse, listResponse] = await Promise.all([
          fetchResponse(`/api/v1/forms/${duplicateFromFormId}`, {
            method: "GET",
          }),
          fetchResponse("/api/v1/forms", { method: "GET" }),
        ]);
        const { value: form }: GetFormIdResponse = await formResponse.json();
        const { value: allForms }: GetFormsResponse = await listResponse.json();
        const sourceListEntry = allForms.find(
          (f) => f.formId === duplicateFromFormId,
        );

        setTitle(`Copy of ${form.title}`);
        setDescription(form.description ?? "");
        setHandler(sourceListEntry?.handler ?? "");
        setIsMultipleSubmit(
          form.isMultipleSubmit ?? sourceListEntry?.isMultipleSubmit ?? false,
        );
        setSections(
          form.sections.map((section) => ({
            title: section.title,
            description: section.description,
            sortOrder: section.sortOrder,
            questions: section.questions.map((question) => ({
              label: question.label,
              description: question.description,
              inputType: question.inputType,
              fieldName: question.fieldName,
              isMandatory: question.isMandatory,
              carryForward: question.carryForward ?? false,
              sortOrder: question.sortOrder,
            })),
          })),
        );
      } catch (e) {
        console.error(e);
        CustomToast.error("failed to load the form to duplicate", undefined, {
          duration: 5000,
        });
      } finally {
        setDuplicating(false);
      }
    })();
  }, [duplicateFromFormId]);

  // #region load catalogs
  useEffect(() => {
    (async () => {
      try {
        const response = await fetchResponse("/api/v1/forms/handlers", {
          method: "GET",
        });
        const { value }: HandlersResponse = await response.json();
        setHandlers(value);
      } catch (e) {
        console.error(e);
        setHandlers([]);
      }
    })();
  }, []);

  useEffect(() => {
    if (!handler) {
      setHandlerFields(null);
      return;
    }
    let cancelled = false;
    (async () => {
      let fields: HandlerField[] = [];
      try {
        const response = await fetchResponse(
          `/api/v1/forms/handlers/${handler}/fields`,
          {
            method: "GET",
          },
        );
        const { value }: HandlerFieldsResponse = await response.json();
        fields = value;
      } catch (e) {
        console.error(e);
      }
      // A slower response for a handler the researcher already moved away
      // from must not overwrite the current one's fields.
      if (cancelled) return;
      setHandlerFields(fields);
      setFieldsHandler(handler);
    })();
    return () => {
      cancelled = true;
    };
  }, [handler]);

  // #region required questions
  // Picking a handler adds a question for every field its table requires
  // (and the farm before a plot), so the researcher starts from a form that
  // can be submitted instead of discovering the gaps one by one. Switching
  // to another handler removes the questions added for the previous one --
  // as long as nobody has edited them since (an edited question is a new
  // object, so it's no longer in autoAdded).
  const autoFilledFor = useRef<string>("");
  const autoAdded = useRef(new WeakSet<QuestionInput>());
  useEffect(() => {
    if (
      !handler ||
      fieldsHandler !== handler ||
      !handlerFields ||
      !catalog ||
      autoFilledFor.current === handler
    ) {
      return;
    }
    autoFilledFor.current = handler;
    setSections((prev) => {
      const kept = prev.map((section) => {
        const questions = section.questions.filter(
          (question) => !autoAdded.current.has(question),
        );
        return {
          ...section,
          questions: questions.length > 0 ? questions : [emptyQuestion()],
        };
      });
      const next = withRequiredQuestions({
        sections: kept,
        handlerFields,
        dependencies: catalog.dependencies,
        registrationParentField: catalogEntry?.parentField ?? null,
        fieldLabels: catalog.fieldLabels,
      });
      const before = new Set(kept.flatMap((section) => section.questions));
      next
        .flatMap((section) => section.questions)
        .filter((question) => !before.has(question))
        .forEach((question) => autoAdded.current.add(question));
      return next;
    });
  }, [catalog, catalogEntry, fieldsHandler, handler, handlerFields]);

  // #region validation
  const problems = useMemo(
    () =>
      findDefinitionProblems({
        sections,
        handlerFields,
        dependencies: catalog?.dependencies ?? [],
        registrationParentField: catalogEntry?.parentField ?? null,
        fieldLabels: catalog?.fieldLabels,
      }),
    [catalog, catalogEntry, handlerFields, sections],
  );

  const isFormValid =
    Boolean(title.trim()) &&
    Boolean(handler.trim()) &&
    Boolean(openAt) &&
    Boolean(closeAt) &&
    isSectionsValid(sections) &&
    isReminderValid(reminder) &&
    problems.length === 0 &&
    recurrenceError(recurrence, openAt, closeAt) === null;

  // #region submit
  const flow = useUserFlow("create_form", { step: "details" });
  const handleSubmit = useCallback(async () => {
    if (!isFormValid) {
      // Names of what is missing and the kinds of problem, never the text.
      flow.current?.invalid([
        ...(title.trim() ? [] : ["title"]),
        ...(handler.trim() ? [] : ["handler"]),
        ...(openAt ? [] : ["openAt"]),
        ...(closeAt ? [] : ["closeAt"]),
        ...problems.map((p) => p.kind),
      ]);
      return;
    }
    flow.current?.enter("save");
    if (toastIdRef.current) {
      CustomToast.dismiss(toastIdRef.current);
    }
    try {
      setBoxLoading(true);
      const toastId = "form-create-toast-id";
      toastIdRef.current = toastId;

      const recurrenceRequest = toRecurrenceRequest(recurrence);
      const body: CreateFormRequest = {
        title,
        description: description.trim() || null,
        openAt,
        closeAt,
        handler,
        isMultipleSubmit,
        sections: sections.map((section, sectionIndex) => ({
          title: section.title,
          description: section.description?.trim() || null,
          sortOrder: sectionIndex,
          questions: section.questions.map((question, questionIndex) => ({
            label: question.label,
            description: question.description?.trim() || null,
            inputType: question.inputType,
            fieldName: question.fieldName || null,
            isMandatory: question.isMandatory,
            carryForward: question.carryForward ?? false,
            sortOrder: questionIndex,
          })),
        })),
        ...(reminder.enabled && { reminder: toReminderRequest(reminder) }),
        ...(recurrenceRequest && { recurrence: recurrenceRequest }),
        ...(recipients.length > 0 && {
          recipients: toRecipientRequests(recipients),
        }),
      };

      setSaveErrors([]);
      const response = await CustomToast.promise(
        saveFormDefinition("/api/v1/forms", "POST", body),
        {
          loading: "creating form...",
          success: "form created successfully",
          error: "failed to create form, please try again",
        },
        undefined,
        {
          duration: 3000,
          id: toastId,
        },
      );
      await response.json();
      flow.current?.finished();
      router.push("/form/form-edit");
    } catch (e) {
      console.error(e);
      flow.current?.error("save_failed");
      if (e instanceof FormSaveError) setSaveErrors(e.messages);
    } finally {
      setBoxLoading(false);
    }
  }, [
    closeAt,
    description,
    flow,
    handler,
    isFormValid,
    isMultipleSubmit,
    openAt,
    problems,
    recipients,
    recurrence,
    reminder,
    router,
    sections,
    title,
  ]);

  if (isPageLoading || duplicating) {
    return (
      <Stack
        width={"100%"}
        height={"100%"}
        alignItems={"center"}
        justifyContent={"center"}
      >
        <CircularProgress />
      </Stack>
    );
  }

  return (
    <Stack width={"100%"} spacing={2} padding={{ xs: "1rem", sm: "1rem 2rem" }}>
      <Typography variant={"h2"}>{"Create Form"}</Typography>
      {duplicateFromFormId && (
        <Typography variant={"body2"} color={"text.secondary"}>
          {"Duplicated from an existing form — review before creating."}
        </Typography>
      )}

      <Stack component={Paper} elevation={2} padding={"1.5rem"} spacing={2}>
        <TextField
          fullWidth
          size={"small"}
          label={"Title"}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <TextField
          fullWidth
          size={"small"}
          label={"Description"}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Stack direction={"row"} spacing={2}>
          <TextField
            fullWidth
            size={"small"}
            type={"datetime-local"}
            label={"Open At"}
            slotProps={{ inputLabel: { shrink: true } }}
            value={openAt}
            onChange={(e) => setOpenAt(e.target.value)}
          />
          <TextField
            fullWidth
            size={"small"}
            type={"datetime-local"}
            label={"Close At"}
            slotProps={{ inputLabel: { shrink: true } }}
            value={closeAt}
            onChange={(e) => setCloseAt(e.target.value)}
          />
        </Stack>
        <Select
          fullWidth
          size={"small"}
          displayEmpty
          value={handler}
          onChange={(e) => setHandler(e.target.value)}
        >
          <MenuItem value={""} disabled>
            {handlers === null ? "loading handlers..." : "Select a handler"}
          </MenuItem>
          {handlers?.map((h) => {
            const labelTh = catalog?.handlers.find(
              (entry) => entry.handler === h,
            )?.labelTh;
            return (
              <MenuItem key={h} value={h}>
                {labelTh ? `${labelTh} (${h})` : h}
              </MenuItem>
            );
          })}
        </Select>
        <Typography variant={"body2"} color={"text.secondary"}>
          {catalogEntry?.descriptionTh}{" "}
          <Link
            component={NextLink}
            href={"/form/data-map"}
            target={"_blank"}
            rel={"noopener"}
          >
            {"ดูแผนผังข้อมูล"}
          </Link>
        </Typography>
        <MultipleSubmitCheckbox
          checked={isMultipleSubmit}
          onChange={setIsMultipleSubmit}
        />

        <RecurrenceSettings
          value={recurrence}
          onChange={setRecurrence}
          openAt={openAt}
          closeAt={closeAt}
        />

        <AudienceSettings recipients={recipients} onChange={setRecipients} />

        <ReminderSettings value={reminder} onChange={setReminder} />
      </Stack>

      <SectionQuestionEditor
        sections={sections}
        setSections={setSections}
        handler={handler}
        handlerFields={handlerFields}
        isMultipleSubmit={isMultipleSubmit}
        dependencies={catalog?.dependencies}
        registrationParentField={catalogEntry?.parentField ?? null}
        fieldLabels={catalog?.fieldLabels}
        problems={problems}
      />

      <FormProblemList
        title={"ยังสร้างฟอร์มไม่ได้ ต้องแก้ก่อน:"}
        messages={problems.map((problem) => problem.message)}
      />
      <FormProblemList title={"ระบบไม่รับฟอร์มนี้:"} messages={saveErrors} />

      <Stack alignSelf={"end"} direction={"row"} spacing={2}>
        <Button
          variant={"contained"}
          disabled={!isFormValid || boxLoading}
          onClick={handleSubmit}
        >
          {"Create Form"}
        </Button>
      </Stack>
    </Stack>
  );
}

export default FormCreateModule;
