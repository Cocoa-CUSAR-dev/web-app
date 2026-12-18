"use client";

import { FileDownloadRounded } from "@mui/icons-material";
import {
  alpha,
  Box,
  Button,
  Divider,
  Link,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";

import { fetchResponse } from "@/libs/fetchResponse";

import type { TaskObject, TasksResponse } from "./route-id/formViewerIdTypes";

function FormViewerModule() {
  // #region states
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [tasks, setTasks] = useState<TaskObject[]>([]);

  useEffect(() => {
    (async () => {
      try {
        setIsLoading(true);
        const response = await fetchResponse("/api/v1/tasks", {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });
        if (!response.ok) {
          throw new Error("error getting forms");
        }
        const { value } = (await response.json()) as TasksResponse;
        setTasks(value);
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  // #region component
  return (
    <Stack
      spacing={3}
      width={"100%"}
      height={"100%"}
      padding={{ xs: "1rem", sm: "1rem 2rem" }}
    >
      <Stack
        width={"100%"}
        justifyContent={"space-between"}
        alignItems={"center"}
        direction={"row"}
      >
        <Stack
          width={"100%"}
          alignItems={{
            xs: "start",
            md: "center",
          }}
          justifyContent={"space-between"}
          direction={{
            xs: "column",
            md: "row",
          }}
          spacing={{
            xs: 1,
            md: 2,
          }}
          id={"form-viewer-header"}
        >
          <Typography variant={"h2"}>{"Form Viewer"}</Typography>
          <Box
            flex={{
              xs: 0,
              md: 1,
            }}
            display={{
              xs: "none",
              md: "block",
            }}
            height={"2px"}
            bgcolor={"divider"}
          ></Box>
          <Button
            variant={"outlined"}
            href={"/dashboard/download"}
            startIcon={<FileDownloadRounded />}
          >
            {"Download data"}
          </Button>
        </Stack>
      </Stack>
      <Stack
        width={"100%"}
        height={"100%"}
        spacing={2}
        padding={isLoading ? "0" : "0 0 2rem 0"}
      >
        <Typography variant={"h3"}>{"List of Forms"}</Typography>
        {isLoading ? (
          <Box
            width={"100%"}
            height={"100%"}
            display={"flex"}
            justifyContent={"center"}
            alignItems={"center"}
          >
            <Skeleton
              variant={"rounded"}
              width={"100%"}
              height={"100%"}
              animation={"wave"}
            />
          </Box>
        ) : (
          <Stack
            width={"100%"}
            borderRadius={"0.5rem"}
            border={"1px solid"}
            borderColor={"divider"}
            divider={<Divider flexItem />}
            id={"task-list-container"}
          >
            {tasks.map((task, idx) => {
              const { title, formId } = task;
              return (
                <Link
                  key={title + idx}
                  href={`/form/form-viewer/${formId}`}
                  underline={"none"}
                  sx={{
                    padding: "0.75rem 1rem",
                    backgroundColor: "white",
                    transition: "background-color 150ms ease",
                    "&:hover": {
                      backgroundColor: (theme) =>
                        alpha(theme.palette.primary.main, 0.08),
                      cursor: "pointer",
                    },
                  }}
                >
                  {title}
                </Link>
              );
            })}
          </Stack>
        )}
      </Stack>
    </Stack>
  );
}

export default FormViewerModule;
