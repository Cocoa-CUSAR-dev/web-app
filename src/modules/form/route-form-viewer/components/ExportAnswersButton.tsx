"use client";

import { FileDownloadRounded } from "@mui/icons-material";
import { Button } from "@mui/material";
import { useState } from "react";

import { CustomToast } from "@/components/utility/CustomToast";
import { fetchResponse } from "@/libs/fetchResponse";
import { saveXlsx } from "@/libs/handleFileResponse";
import { UserFlow } from "@/libs/userFlow";

/** One form's answers as Excel: a row per submission, a column per question. */
function ExportAnswersButton({
  formId,
  formName,
}: {
  formId: string;
  formName: string | null;
}) {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleClick = async () => {
    const flow = UserFlow.start("export_report", {
      props: { sheets: "ANSWERS" },
    });
    setIsDownloading(true);
    try {
      const url = `/api/v1/tasks/${formId}/answers/download`;
      await saveXlsx(
        await fetchResponse(url, { method: "GET" }),
        formName ? `${formName} - answers` : undefined,
      );
      flow.finished();
    } catch (e) {
      console.error(e);
      flow.error("download_failed");
      CustomToast.error("Could not download the answers. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Button
      variant={"outlined"}
      startIcon={<FileDownloadRounded />}
      disabled={isDownloading}
      onClick={handleClick}
      sx={{ flexShrink: 0 }}
    >
      {isDownloading ? "Preparing..." : "Export answers"}
    </Button>
  );
}

export default ExportAnswersButton;
