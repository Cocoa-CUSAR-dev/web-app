import { Box } from "@mui/material";

import SystemLogTabs from "@/modules/system-log/SystemLogTabs";
import { C } from "@/modules/system-log/ui";

function SystemLogLayout({ children }: { children: React.ReactNode }) {
  return (
    <Box bgcolor={C.page} minHeight={"100%"} flex={1}>
      <Box
        maxWidth={"1280px"}
        marginX={"auto"}
        paddingX={{ xs: 2, md: 4 }}
        paddingY={{ xs: 2, md: 4 }}
      >
        <SystemLogTabs />
        {children}
      </Box>
    </Box>
  );
}

export default SystemLogLayout;
