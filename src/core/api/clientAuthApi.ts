import "client-only";

import { fetchResponse } from "@/libs/fetchResponse";
import { UserFlow } from "@/libs/userFlow";

type ResearcherSignupForm = {
  signupCode: string;
  firstName: string;
  lastName: string;
  organization: string;
};

// POST to one of this app's routes; throws an Error carrying the route's
// own message ({"error": "..."}), e.g. a wrong sign-up code.
async function postOrThrow(path: string, body: unknown): Promise<void> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.ok) return;
  let message = response.statusText;
  try {
    const data = (await response.json()) as { error?: string };
    if (data.error) message = data.error;
  } catch {
    // not JSON: keep the status text
  }
  throw new Error(message);
}

const clientAuthApi = {
  /** `username` is the username or the email. */
  login: async (username: string, password: string) => {
    // System log: one attempt from the first try until signed in.
    const open = UserFlow.current();
    const flow = open?.name === "login" ? open : UserFlow.start("login");
    flow.enter("credentials");
    try {
      const response = await fetchResponse("/api/v1/login", {
        method: "POST",
        body: JSON.stringify({
          username,
          password,
        }),
      });
      if (!response) {
        throw new Error("can't log in");
      }
      flow.finished();
      return true;
    } catch (e) {
      flow.error("login_failed");
      console.error(
        e instanceof Error ? `${e.name}: ${e.message}` : "Unknown Error",
      );
      return false;
    }
  },
  /** Create a researcher account with the team's sign-up code; signed in after. */
  register: (
    username: string,
    email: string,
    password: string,
    signup: ResearcherSignupForm,
  ) =>
    postOrThrow("/api/v1/register", { username, email, password, ...signup }),
  /** Ask for a reset code. The answer is the same whether or not the account exists. */
  forgotPassword: (login: string) =>
    postOrThrow("/api/v1/forgot-password", { login }),
  /** Set a new password with the code that was sent. */
  confirmForgotPassword: (login: string, code: string, newPassword: string) =>
    postOrThrow("/api/v1/forgot-password/confirm", {
      login,
      code,
      newPassword,
    }),
  /** Add the researcher role to the signed-in account. */
  becomeResearcher: (signup: ResearcherSignupForm) =>
    postOrThrow("/api/v1/me/roles/researcher", signup),
} as const;

export { clientAuthApi };
export type { ResearcherSignupForm };
