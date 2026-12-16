import { Toaster } from "react-hot-toast";

import SystemLogListener from "@/components/SystemLogListener";
import { BreadcrumbsProvider } from "@/hooks/useBreadcrumbs";
import GlobalLoadingProvider from "@/hooks/useGlobalLoading";

function RootProvider({ children }: { children: React.ReactNode }) {
  return (
    <GlobalLoadingProvider>
      <BreadcrumbsProvider>
        {children}
        <Toaster />
        <SystemLogListener />
      </BreadcrumbsProvider>
    </GlobalLoadingProvider>
  );
}

export default RootProvider;
