import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CustomToast } from "@/components/utility/CustomToast";
import { fetchResponse } from "@/libs/fetchResponse";
import { saveXlsx } from "@/libs/handleFileResponse";
import DownloadDataModule from "@/modules/dashboard/route-download/DownloadDataModule";

const flow = { finished: vi.fn(), error: vi.fn() };
vi.mock("@/libs/userFlow", () => ({ UserFlow: { start: () => flow } }));
vi.mock("@/libs/fetchResponse", () => ({ fetchResponse: vi.fn() }));
vi.mock("@/libs/handleFileResponse", () => ({ saveXlsx: vi.fn() }));
vi.mock("@/components/utility/CustomToast", () => ({
  CustomToast: { error: vi.fn() },
}));

const download = () =>
  screen.getByRole("button", { name: "Download Excel file" });

async function urlAfterClick() {
  fireEvent.click(download());
  await waitFor(() => expect(fetchResponse).toHaveBeenCalled());
  return vi.mocked(fetchResponse).mock.calls[0][0] as string;
}

describe("DownloadDataModule", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(saveXlsx).mockResolvedValue(undefined);
  });

  it("leaves contact details out unless they are ticked", async () => {
    render(<DownloadDataModule />);
    expect(await urlAfterClick()).toBe(
      "/api/v1/forms/download?sheets=FARM,HARVEST&ids=true&contacts=false",
    );
    await waitFor(() => expect(flow.finished).toHaveBeenCalled());
  });

  it("sends the ticked sheets, the dates and the contact choice", async () => {
    render(<DownloadDataModule />);
    fireEvent.click(screen.getByLabelText(/^Harvests/));
    fireEvent.click(screen.getByLabelText("All of Costs"));
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2031-06-01" },
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2031-06-30" },
    });
    fireEvent.click(screen.getByLabelText("Include contact details"));

    // The farm list ignores dates, and the page says so.
    expect(screen.getByText(/^Farms: always the full list/)).toBeTruthy();
    expect(await urlAfterClick()).toBe(
      "/api/v1/forms/download?sheets=FARM,INITIAL_COST,YEARLY_COST&ids=true&from=2031-06-01&to=2031-06-30&contacts=true",
    );
  });

  it("can't download nothing, or a range that runs backwards", () => {
    render(<DownloadDataModule />);
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2031-06-02" },
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2031-06-01" },
    });
    expect(download()).toHaveProperty("disabled", true);

    fireEvent.change(screen.getByLabelText("To"), { target: { value: "" } });
    expect(download()).toHaveProperty("disabled", false);
    fireEvent.click(screen.getByRole("button", { name: "Select all" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(download()).toHaveProperty("disabled", true);
  });

  it("says so when the download fails, and logs it as an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(saveXlsx).mockRejectedValue(new Error("HTTP 500"));
    render(<DownloadDataModule />);
    fireEvent.click(download());

    await waitFor(() => expect(CustomToast.error).toHaveBeenCalled());
    expect(flow.error).toHaveBeenCalledWith("download_failed");
    expect(flow.finished).not.toHaveBeenCalled();
  });
});
