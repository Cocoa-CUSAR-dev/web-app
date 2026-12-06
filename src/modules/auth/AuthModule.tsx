"use client";

import { Box } from "@mui/material";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { CustomToast } from "@/components/utility/CustomToast";
import { clientAuthApi } from "@/core/api/clientAuthApi";

import AuthForgotPasswordModule from "./AuthForgotPasswordModule";
import AuthLoginModule from "./AuthLoginModule";
import AuthRegisterModule from "./AuthRegisterModule";
import AuthResetPasswordModule from "./AuthResetPasswordModule";

const possiblePageStates = [
  "login",
  "register",
  "reset-password",
  "forgot-password",
] as const;
type PageState = (typeof possiblePageStates)[number];

function toPageState(page: string | undefined): PageState {
  return possiblePageStates.includes(page as PageState)
    ? (page as PageState)
    : "login";
}

// `initialPage` is the ?page= value, read by the server page (app/auth).
function AuthModule({ initialPage }: { initialPage?: string }) {
  const [pageState, setPageState] = useState<PageState>(
    toPageState(initialPage),
  );

  const [username, setUsername] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");

  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);

  const [errorMessage, setErrorMessage] = useState<[string, string?] | null>(
    null,
  );
  const toastIdRef = useRef<string | null>(null);

  const router = useRouter();

  // #region register specific

  const [firstName, setFirstName] = useState<string>("");
  const [lastName, setLastName] = useState<string>("");
  const [organization, setOrganization] = useState<string>("CUSAR");
  const [signupCode, setSignupCode] = useState<string>("");

  // #region functions
  const toLoginState = useCallback(() => {
    const newParams = new URLSearchParams(window.location.search);
    newParams.set("page", "login");
    const newUrl = `${window.location.pathname}?${newParams.toString()}`;
    window.history.replaceState(null, "", newUrl);
    setPageState("login");
  }, []);

  const toRegisterState = useCallback(() => {
    const newParams = new URLSearchParams(window.location.search);
    newParams.set("page", "register");
    const newUrl = `${window.location.pathname}?${newParams.toString()}`;
    window.history.replaceState(null, "", newUrl);
    setPageState("register");
  }, []);

  const toForgotPasswordState = useCallback(() => {
    const newParams = new URLSearchParams(window.location.search);
    newParams.set("page", "forgot-password");
    const newUrl = `${window.location.pathname}?${newParams.toString()}`;
    window.history.replaceState(null, "", newUrl);
    setPageState("forgot-password");
  }, []);

  const handleLogin = useCallback(async () => {
    try {
      setIsAuthLoading(true);
      const isLoggedIn = await clientAuthApi.login(username, password);
      if (isLoggedIn) {
        router.push("/dashboard");
      } else {
        setErrorMessage(["Log In Error", "Please try again in a few seconds."]);
      }
    } catch (e) {
      console.error(
        e instanceof Error ? `${e.name}: ${e.message}` : "Unknown Error",
      );
      if (e instanceof Error) {
        setErrorMessage([e.name, e.message]);
      }
    } finally {
      setIsAuthLoading(false);
    }
  }, [username, password, router]);

  // Sign-up creates the account, adds the researcher role with the code and
  // signs in, all in one request; then on to the dashboard.
  const handleRegister = useCallback(async () => {
    try {
      setIsAuthLoading(true);
      await clientAuthApi.register(username, email, password, {
        signupCode,
        firstName,
        lastName,
        organization,
      });
      router.push("/dashboard");
    } catch (e) {
      setErrorMessage([
        "Sign Up Error",
        e instanceof Error ? e.message : "Please try again in a few seconds.",
      ]);
    } finally {
      setIsAuthLoading(false);
    }
  }, [
    email,
    firstName,
    lastName,
    organization,
    password,
    router,
    signupCode,
    username,
  ]);

  // #region effect
  // A new ?page= from a navigation (e.g. the redirect to reset-password)
  // re-renders this page with new props but keeps its state: follow it. An
  // unknown or missing one shows login and says so in the URL.
  useEffect(() => {
    setPageState(toPageState(initialPage));
    if (toPageState(initialPage) !== initialPage) toLoginState();
  }, [initialPage, toLoginState]);

  useEffect(() => {
    if (errorMessage) {
      if (toastIdRef.current) {
        CustomToast.dismiss(toastIdRef.current);
        toastIdRef.current = null;
      }
      toastIdRef.current = CustomToast.error(errorMessage[0], errorMessage[1], {
        duration: 5000,
      });
    }
  }, [errorMessage]);

  // #region auth box
  const component = useMemo(() => {
    switch (pageState) {
      case "login":
        return (
          <AuthLoginModule
            isAuthLoading={isAuthLoading}
            handleLogin={handleLogin}
            username={username}
            setUsername={setUsername}
            password={password}
            setPassword={setPassword}
            toRegisterState={toRegisterState}
            toForgotPasswordState={toForgotPasswordState}
          />
        );
      case "forgot-password":
        return (
          <AuthForgotPasswordModule
            isAuthLoading={isAuthLoading}
            setIsAuthLoading={setIsAuthLoading}
            toLoginState={toLoginState}
            initialLogin={username}
          />
        );
      case "register":
        return (
          <AuthRegisterModule
            toLoginState={toLoginState}
            isAuthLoading={isAuthLoading}
            username={username}
            setUsername={setUsername}
            email={email}
            setEmail={setEmail}
            password={password}
            setPassword={setPassword}
            firstName={firstName}
            setFirstName={setFirstName}
            lastName={lastName}
            setLastName={setLastName}
            organization={organization}
            setOrganization={setOrganization}
            signupCode={signupCode}
            setSignupCode={setSignupCode}
            handleRegister={handleRegister}
          />
        );
      case "reset-password":
        return (
          <AuthResetPasswordModule
            isAuthLoading={isAuthLoading}
            setIsAuthLoading={setIsAuthLoading}
          />
        );
      default:
        return null;
    }
  }, [
    email,
    username,
    firstName,
    handleLogin,
    handleRegister,
    isAuthLoading,
    lastName,
    organization,
    pageState,
    password,
    signupCode,
    toForgotPasswordState,
    toLoginState,
    toRegisterState,
  ]);

  // #region component
  return (
    <Box
      width={"100%"}
      height={"100dvh"}
      bgcolor={"white"}
      display={"flex"}
      justifyContent={"center"}
      alignItems={"center"}
      padding={"0 1rem"}
    >
      {component}
    </Box>
  );
}

export default AuthModule;
