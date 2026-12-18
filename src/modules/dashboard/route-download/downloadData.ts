// The sheets the raw-data export can make, as the page offers them. `key` is
// the backend's name (src/reports/service.py SHEETS).

export interface SheetOption {
  key: string;
  label: string;
  hint: string;
  /** Lists what a farm has, so the date range doesn't apply. */
  undated?: boolean;
}

export const SHEET_GROUPS: { title: string; sheets: SheetOption[] }[] = [
  {
    title: "Farms",
    sheets: [
      {
        key: "FARM",
        label: "Farms",
        hint: "Name, area, location",
        undated: true,
      },
      {
        key: "PLOT",
        label: "Plots",
        hint: "Size, land, soil, water",
        undated: true,
      },
      {
        key: "PLOT_BREED",
        label: "Plot breeds",
        hint: "Cocoa breeds and tree counts",
        undated: true,
      },
    ],
  },
  {
    title: "Farm work",
    sheets: [
      {
        key: "ACTIVITY",
        label: "Farm activities",
        hint: "What was done, where and when",
      },
      { key: "FERTILIZER", label: "Fertilizer use", hint: "Per activity" },
      {
        key: "CHEMICAL",
        label: "Chemical use",
        hint: "Per activity, with amounts",
      },
      {
        key: "PEST_DISEASE",
        label: "Pests and diseases",
        hint: "What was found and how it was handled",
      },
    ],
  },
  {
    title: "Harvest and processing",
    sheets: [
      { key: "HARVEST", label: "Harvests", hint: "One row per grade" },
      { key: "BATCH", label: "Batches", hint: "Station, origin, weight" },
      { key: "FERMENTATION", label: "Fermentation", hint: "Tank and times" },
      { key: "DRYING", label: "Drying", hint: "Facility, fans and times" },
      {
        key: "PROCESSING_RECORD",
        label: "Processing records",
        hint: "Temperature, humidity, color, smell",
      },
    ],
  },
  {
    title: "Costs",
    sheets: [
      {
        key: "INITIAL_COST",
        label: "Initial costs",
        hint: "Setting up the farm",
      },
      {
        key: "YEARLY_COST",
        label: "Yearly costs",
        hint: "Running the farm, and the cocoa price",
      },
    ],
  },
];

export const ALL_SHEETS = SHEET_GROUPS.flatMap((g) => g.sheets);

export interface DownloadChoice {
  sheets: ReadonlySet<string>;
  from: string;
  to: string;
  contacts: boolean;
}

/** The export's address for what was ticked, sheets in the page's order. */
export function downloadUrl({ sheets, from, to, contacts }: DownloadChoice) {
  const keys = ALL_SHEETS.map((s) => s.key).filter((k) => sheets.has(k));
  const query = [`sheets=${keys.join(",")}`, "ids=true"];
  if (from) query.push(`from=${from}`);
  if (to) query.push(`to=${to}`);
  // Always said out loud: the backend includes contacts when not told.
  query.push(`contacts=${contacts && sheets.has("FARM")}`);
  return `/api/v1/forms/download?${query.join("&")}`;
}
