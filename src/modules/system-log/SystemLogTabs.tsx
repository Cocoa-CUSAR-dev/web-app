"use client";

import { Box, Stack, Typography } from "@mui/material";
import NextLink from "next/link";
import { usePathname } from "next/navigation";

import { useAuthInfo } from "@/hooks/useAuthInfo";

import { C } from "./ui";

// Page title and the Live / Analysis / Settings (admin only) switch.
function SystemLogTabs() {
  const pathname = usePathname();
  const { roles } = useAuthInfo();
  const tabs = [
    { href: "/system-log", label: "Live" },
    { href: "/system-log/analysis", label: "Analysis" },
    ...(roles?.includes("admin")
      ? [{ href: "/system-log/settings", label: "Settings" }]
      : []),
  ];
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      justifyContent={"space-between"}
      alignItems={{ xs: "flex-start", sm: "center" }}
      spacing={2}
      marginBottom={3}
    >
      <Box>
        <Typography
          component={"h1"}
          fontSize={"1.75rem"}
          fontWeight={700}
          color={C.text}
          letterSpacing={"-0.01em"}
        >
          {"Activity Log"}
        </Typography>
        <Typography fontSize={"0.875rem"} color={C.muted}>
          {"How farmers and researchers get through the app, on test days."}
        </Typography>
      </Box>
      <Stack
        component={"nav"}
        direction={"row"}
        sx={{
          bgcolor: "#E9ECE6",
          borderRadius: "12px",
          padding: "4px",
        }}
      >
        {tabs.map((t) => {
          const active = t.href === pathname;
          return (
            <Box
              key={t.href}
              component={NextLink}
              href={t.href}
              aria-current={active ? "page" : undefined}
              sx={{
                paddingX: 2.25,
                paddingY: 0.875,
                borderRadius: "9px",
                fontSize: "0.875rem",
                fontWeight: 600,
                textDecoration: "none",
                color: active ? C.text : C.muted,
                bgcolor: active ? C.card : "transparent",
                boxShadow: active ? "0 1px 3px rgba(16,24,40,0.12)" : "none",
                transition: "all 120ms",
                "&:hover": { color: C.text },
              }}
            >
              {t.label}
            </Box>
          );
        })}
      </Stack>
    </Stack>
  );
}

export default SystemLogTabs;
