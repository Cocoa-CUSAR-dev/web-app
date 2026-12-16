"use client";

import { MenuItem, TextField } from "@mui/material";
import { useEffect, useState } from "react";

import { C } from "./ui";

export const ALL_GROUPS = "ALL";
const NONE = "NONE";

/** The `group` query value for a choice: none for everyone. */
export function groupParam(value: string): string | undefined {
  return value === ALL_GROUPS ? undefined : value;
}

/** Rounded, borderless-looking select used in the page's filter bars. */
export const filterSx = {
  minWidth: "11rem",
  "& .MuiOutlinedInput-root": {
    borderRadius: "10px",
    bgcolor: C.card,
    fontSize: "0.875rem",
  },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: C.line },
};

// Test groups come from each person's answer to the test-code form
// (setting test.form). Groups seen once stay in the list, so choosing A
// does not make B disappear from it.
function TestGroupSelect({
  value,
  onChange,
  seen,
}: {
  value: string;
  onChange: (value: string) => void;
  seen: (string | null)[];
}) {
  const [groups, setGroups] = useState<string[]>([]);
  useEffect(() => {
    setGroups((known) => {
      const next = new Set(known);
      seen.forEach((g) => next.add(g ?? NONE));
      return next.size === known.length ? known : [...next].sort();
    });
  }, [seen]);

  return (
    <TextField
      select
      size={"small"}
      label={"Test group"}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      sx={filterSx}
    >
      <MenuItem value={ALL_GROUPS}>{"Everyone"}</MenuItem>
      {groups
        .filter((g) => g !== NONE)
        .map((g) => (
          <MenuItem key={g} value={g}>
            {`Group ${g}`}
          </MenuItem>
        ))}
      {groups.includes(NONE) && (
        <MenuItem value={NONE}>{"No test code yet"}</MenuItem>
      )}
    </TextField>
  );
}

export default TestGroupSelect;
