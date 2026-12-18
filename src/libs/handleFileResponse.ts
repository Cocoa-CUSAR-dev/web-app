import "client-only";

/**
 * Saves an .xlsx response to the person's computer, under `name` when given,
 * else the name the server chose. Throws when the server answered an error.
 */
async function saveXlsx(response: Response, name?: string) {
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  const contentDisposition = response.headers.get("Content-Disposition");
  let fileName = "exam-report.xlsx";

  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
    if (filenameMatch) {
      fileName = filenameMatch[1];
    }
  }
  if (name) {
    // Characters Windows doesn't allow in a file name.
    fileName = name.replace(/[\\/:*?"<>|\p{Cc}]/gu, " ").trim();
  }

  const arrBuff = await response.arrayBuffer();
  const blob = new Blob([arrBuff], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName.includes("xlsx") ? fileName : fileName + ".xlsx";
  a.click();
  URL.revokeObjectURL(a.href);
}

/** saveXlsx for callers that show nothing on failure: it only logs. */
async function handleFileResponseXlsx(response: Response) {
  try {
    await saveXlsx(response);
  } catch (err) {
    console.error(err);
  }
}

export { handleFileResponseXlsx, saveXlsx };
