import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import Auth from "@/app/auth/page";
import AuthModule from "@/modules/auth/AuthModule";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/core/api/clientAuthApi", () => ({
  clientAuthApi: { login: vi.fn(), register: vi.fn() },
}));

// docs-and-plan#356: the page reads ?page= on the server and hands it down,
// so the form is in the server's HTML -- no useSearchParams(), no blank
// first paint while the JavaScript loads.
describe("AuthModule", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/");
  });

  it("shows the form named by ?page= on the first render", () => {
    render(<AuthModule initialPage="register" />);

    expect(screen.getByText("Register an account")).toBeInTheDocument();
  });

  it("shows login, and says so in the URL, for an unknown page", () => {
    window.history.replaceState(null, "", "/auth?page=nope");

    render(<AuthModule initialPage="nope" />);

    expect(screen.getByText("Researcher Login")).toBeInTheDocument();
    expect(window.location.search).toBe("?page=login");
  });

  it("the page passes ?page= down from its searchParams", async () => {
    render(await Auth({ searchParams: Promise.resolve({ page: "register" }) }));

    expect(screen.getByText("Register an account")).toBeInTheDocument();
  });
});
