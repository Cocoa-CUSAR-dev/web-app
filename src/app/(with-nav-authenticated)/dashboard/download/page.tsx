import DashboardLayout from "@/modules/dashboard/DashboardLayout";
import DownloadDataModule from "@/modules/dashboard/route-download/DownloadDataModule";

function DashboardDownload() {
  return (
    <DashboardLayout>
      <DownloadDataModule />
    </DashboardLayout>
  );
}

export default DashboardDownload;
