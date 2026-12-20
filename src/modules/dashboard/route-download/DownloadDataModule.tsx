"use client";

import { FileDownloadRounded } from "@mui/icons-material";
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";

import { CustomToast } from "@/components/utility/CustomToast";
import { fetchResponse } from "@/libs/fetchResponse";
import { saveXlsx } from "@/libs/handleFileResponse";
import { UserFlow } from "@/libs/userFlow";
import { C, Card, CardTitle } from "@/modules/system-log/ui";

import {
  ALL_SHEETS,
  downloadUrl,
  SHEET_GROUPS,
  type SheetOption,
} from "./downloadData";

function DownloadDataModule() {
  const [sheets, setSheets] = useState<ReadonlySet<string>>(
    new Set(["FARM", "HARVEST"]),
  );
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [contacts, setContacts] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const backwards = Boolean(from && to && from > to);
  const undatedPicked = ALL_SHEETS.filter(
    (s) => s.undated && sheets.has(s.key),
  ).map((s) => s.label);

  const set = (options: SheetOption[], ticked: boolean) =>
    setSheets((prev) => {
      const next = new Set(prev);
      for (const { key } of options) {
        if (ticked) next.add(key);
        else next.delete(key);
      }
      return next;
    });

  const handleDownload = async () => {
    // System log: the download is a short attempt of its own.
    const flow = UserFlow.start("export_report", {
      props: { sheets: [...sheets].join(",") },
    });
    setIsDownloading(true);
    try {
      const url = downloadUrl({ sheets, from, to, contacts });
      await saveXlsx(await fetchResponse(url, { method: "GET" }));
      flow.finished();
    } catch (e) {
      console.error(e);
      flow.error("download_failed");
      CustomToast.error("Could not download the file. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Box height={"100%"} overflow={"auto"} bgcolor={C.page}>
      <Stack
        spacing={2}
        maxWidth={"60rem"}
        padding={{ xs: "1rem", sm: "1.5rem 2rem 3rem" }}
      >
        <Box>
          <Typography variant={"h2"}>{"Download data"}</Typography>
          <Typography color={C.muted}>
            {
              "Get the collected data as one Excel file, with a sheet for each kind of data."
            }
          </Typography>
        </Box>

        <Card>
          <CardTitle
            title={"What to include"}
            hint={`${sheets.size} of ${ALL_SHEETS.length} selected`}
            right={
              <Button
                size={"small"}
                onClick={() =>
                  set(ALL_SHEETS, sheets.size !== ALL_SHEETS.length)
                }
              >
                {sheets.size === ALL_SHEETS.length ? "Clear all" : "Select all"}
              </Button>
            }
          />
          <Box
            display={"grid"}
            gap={3}
            gridTemplateColumns={{ xs: "1fr", md: "1fr 1fr" }}
          >
            {SHEET_GROUPS.map((group) => {
              const picked = group.sheets.filter((s) => sheets.has(s.key));
              const all = picked.length === group.sheets.length;
              return (
                <Stack
                  key={group.title}
                  role={"group"}
                  aria-label={group.title}
                >
                  <FormControlLabel
                    control={
                      <Checkbox
                        size={"small"}
                        checked={all}
                        indeterminate={picked.length > 0 && !all}
                        onChange={() => set(group.sheets, !all)}
                        slotProps={{
                          input: { "aria-label": `All of ${group.title}` },
                        }}
                      />
                    }
                    label={group.title}
                    slotProps={{ typography: { fontWeight: 650 } }}
                  />
                  <Stack paddingLeft={3}>
                    {group.sheets.map((sheet) => (
                      <FormControlLabel
                        key={sheet.key}
                        control={
                          <Checkbox
                            size={"small"}
                            checked={sheets.has(sheet.key)}
                            onChange={(e) => set([sheet], e.target.checked)}
                          />
                        }
                        label={
                          <>
                            {sheet.label}
                            <Typography
                              component={"span"}
                              fontSize={"0.8125rem"}
                              color={C.muted}
                            >
                              {` · ${sheet.hint}`}
                            </Typography>
                          </>
                        }
                      />
                    ))}
                  </Stack>
                </Stack>
              );
            })}
          </Box>
        </Card>

        <Card>
          <CardTitle
            title={"Dates"}
            hint={"Leave empty for everything. Both days are included."}
          />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField
              type={"date"}
              size={"small"}
              label={"From"}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              type={"date"}
              size={"small"}
              label={"To"}
              value={to}
              onChange={(e) => setTo(e.target.value)}
              error={backwards}
              helperText={
                backwards ? "This is before the first day" : undefined
              }
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Stack>
          {(from || to) && undatedPicked.length > 0 && (
            <Typography fontSize={"0.8125rem"} color={C.muted} marginTop={1.5}>
              {`${undatedPicked.join(", ")}: always the full list, whatever the dates.`}
            </Typography>
          )}
        </Card>

        <Card>
          <CardTitle title={"Personal details"} />
          <FormControlLabel
            disabled={!sheets.has("FARM")}
            control={
              <Checkbox
                size={"small"}
                checked={contacts && sheets.has("FARM")}
                onChange={(e) => setContacts(e.target.checked)}
              />
            }
            label={"Include contact details"}
          />
          <Typography fontSize={"0.8125rem"} color={C.muted}>
            {
              "Adds each farm's contact name, phone, LINE and Facebook to the Farms sheet. Leave it off if you will share the file."
            }
          </Typography>
        </Card>

        <Box>
          <Button
            variant={"contained"}
            disableElevation
            startIcon={<FileDownloadRounded />}
            disabled={isDownloading || sheets.size === 0 || backwards}
            onClick={handleDownload}
          >
            {isDownloading ? "Preparing the file..." : "Download Excel file"}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}

export default DownloadDataModule;
