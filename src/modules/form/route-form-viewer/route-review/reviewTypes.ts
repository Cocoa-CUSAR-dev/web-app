import { DefaultResponseType } from "@/core/types";

// US2-8 (docs-and-plan#171/#172): the researcher's review-and-correct
// screen. Shapes mirror web-backend's ResponseReview model.

// Where the chatbot got a value: an AI pulled it out of free text
// ("llm_extracted") or the farmer answered a direct question
// ("guided_flow"). null = the submission didn't come through the chatbot.
type FieldSource = "llm_extracted" | "guided_flow";

type ReviewField = {
  fieldName: string;
  label: string;
  inputType: string;
  value: string | null;
  source: FieldSource | null;
  // Decided by the backend, so this screen doesn't carry its own list of
  // input types a correction can handle.
  editable: boolean;
  // A choice answer's name; `value` keeps the stored id. null for other
  // questions, or an id with no choice behind it (docs-and-plan#346).
  valueLabel?: string | null;
  // A photo answer's short-lived link; only photo answers carry it
  // (docs-and-plan#391). A photo is never editable here.
  imageUrl?: string | null;
};

type ReviewSubmission = {
  responseId: string;
  submitter: string;
  // UTC wall-clock, no zone suffix (form.response.submitted_at).
  submittedAt: string | null;
  fields: ReviewField[];
};

type ReviewResponse = DefaultResponseType<ReviewSubmission[]>;

type CorrectFieldRequest = {
  value: string;
  reason?: string;
};

type CorrectFieldResponse = DefaultResponseType<ReviewField>;

// A choice question's list, from the form's definition (GET /forms/{id}), and
// the field its choices are filtered by: plot_id's by farm_id (#347).
type ReviewChoice = { id: string; name: string; parentId?: string | null };
type FieldChoices = { choices: ReviewChoice[]; dependsOn: string | null };
type ChoiceMap = Record<string, FieldChoices>;

export type {
  ChoiceMap,
  CorrectFieldRequest,
  CorrectFieldResponse,
  FieldChoices,
  FieldSource,
  ReviewChoice,
  ReviewField,
  ReviewResponse,
  ReviewSubmission,
};
