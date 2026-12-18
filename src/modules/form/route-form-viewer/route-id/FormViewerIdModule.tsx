"use client";

import {
  Box,
  Button,
  Divider,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { CustomToast } from "@/components/utility/CustomToast";
import { fetchResponse } from "@/libs/fetchResponse";

import ExportAnswersButton from "../components/ExportAnswersButton";
import PhotoAnswer from "../components/PhotoAnswer";
import FormFieldMapTab from "./components/FormFieldMapTab";
import ResponseTableModule from "./components/ResponseTable";
import { TaskResponseResponse } from "./formViewerIdTypes";

function FormViewerIdModule({ formId }: { formId: string }) {
  const router = useRouter();
  const [responses, setResponses] = useState<Array<
    TaskResponseResponse["value"]
  > | null>(null);
  const [taskName, setTaskName] = useState<string | null>(null);
  const [tab, setTab] = useState<"responses" | "fieldMap">("responses");

  const toastIdRef = useRef<string | null>(null);

  useEffect(() => {
    (async () => {
      if (toastIdRef.current) {
        CustomToast.dismiss(toastIdRef.current);
      }
      try {
        const toastId = "form-view-" + formId;
        const response = await CustomToast.promise(
          fetchResponse(`/api/v1/tasks/${formId}/responses`, {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
            },
          }),
          {
            loading: "getting tasks...",
            success: "successfully getting forms",
            error: "an error occured, please try again",
          },
          undefined,
          {
            duration: 5000,
            id: toastId,
          },
        );
        if (!response.ok) {
          throw new Error("error getting forms");
        }
        const { value } = await response.json();
        // answerLabel: a choice answer's name (a farm's name for its id),
        // null for other questions (docs-and-plan#346). imageUrl: a photo
        // answer's signed link, only on photo answers (docs-and-plan#391).
        type Answer = {
          fullName: string;
          answer: string;
          answerLabel?: string | null;
          imageUrl?: string | null;
        };
        const formattedResponsesObj = value.map(
          (v: { questionTitle: string; answers: Answer[] }) => ({
            questionTitle: v.questionTitle,
            answers: v.answers.map((a: Answer) => ({
              "Full Name": a.fullName,
              Answer: a.imageUrl ? (
                <PhotoAnswer
                  url={a.imageUrl}
                  alt={`${v.questionTitle} - ${a.fullName}`}
                />
              ) : (
                (a.answerLabel ?? a.answer)
              ),
            })),
          }),
        );
        setResponses(formattedResponsesObj);
      } catch (e) {
        console.error(e);
      }
    })();
  }, [formId]);

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch(`/api/v1/tasks/${formId}`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });
        if (!response.ok) {
          throw new Error("error getting forms");
        }
        const { value } = await response.json();
        const { title } = value;
        setTaskName(title);
      } catch (e) {
        console.error(e);
      }
    })();
  }, [formId]);

  if (!responses) {
    return (
      <Stack
        spacing={3}
        height={"100%"}
        divider={<Divider flexItem />}
        padding={{ xs: "1rem", sm: "1rem 2rem" }}
      >
        <Stack direction={"row"} spacing={2} alignItems={"center"}>
          <Typography variant={"h2"}>{"Response:"}</Typography>
          {taskName ? (
            <Typography variant={"h2"} noWrap>
              {taskName}
            </Typography>
          ) : (
            <Box height={"2.5rem"} width={"100%"}>
              <Skeleton
                variant={"rounded"}
                width={"100%"}
                height={"100%"}
                animation={"wave"}
              />
            </Box>
          )}
        </Stack>
        <Box width={"100%"} height={"100%"}>
          <Skeleton
            variant={"rounded"}
            width={"100%"}
            height={"100%"}
            animation={"wave"}
          />
        </Box>
      </Stack>
    );
  }

  return (
    <Stack
      spacing={3}
      height={"100%"}
      divider={<Divider flexItem />}
      padding={{ xs: "1rem", sm: "1rem 2rem" }}
    >
      <Stack
        direction={"row"}
        spacing={2}
        alignItems={"center"}
        justifyContent={"space-between"}
      >
        <Stack direction={"row"} spacing={2} alignItems={"center"} minWidth={0}>
          <Typography variant={"h2"}>{"Response:"}</Typography>
          {taskName ? (
            <Typography variant={"h2"} noWrap>
              {taskName}
            </Typography>
          ) : (
            <Box height={"2.5rem"} width={"100%"}>
              <Skeleton
                variant={"rounded"}
                width={"100%"}
                height={"100%"}
                animation={"wave"}
              />
            </Box>
          )}
        </Stack>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          flexShrink={0}
        >
          {responses.length > 0 && (
            <ExportAnswersButton formId={formId} formName={taskName} />
          )}
          <Button
            variant={"contained"}
            sx={{ flexShrink: 0 }}
            onClick={() => router.push(`/form/form-viewer/${formId}/review`)}
          >
            {"Review & correct"}
          </Button>
        </Stack>
      </Stack>
      <Stack spacing={2}>
        <Tabs value={tab} onChange={(_, value) => setTab(value)}>
          <Tab value={"responses"} label={"คำตอบ"} />
          <Tab value={"fieldMap"} label={"ข้อมูลไปลงที่ไหน"} />
        </Tabs>
        {tab === "fieldMap" ? (
          <FormFieldMapTab formId={formId} />
        ) : (
          <Stack spacing={4} paddingBottom={"3rem"}>
            {responses.length > 0 ? (
              responses.map((response, idx) => (
                <ResponseTableModule
                  key={response.questionTitle + idx}
                  response={response}
                />
              ))
            ) : (
              <Stack>
                <Typography>
                  {
                    "Currently, there is no response from this form. Please try again later."
                  }
                </Typography>
              </Stack>
            )}
          </Stack>
        )}
      </Stack>
    </Stack>
  );
}

export default FormViewerIdModule;
