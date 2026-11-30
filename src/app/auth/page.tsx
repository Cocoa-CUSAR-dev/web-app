import AuthModule from "@/modules/auth/AuthModule";

// The page reads ?page= itself and hands it down, so the server sends the
// form in its HTML. AuthModule used to read it with useSearchParams() inside
// a fallback-less <Suspense>, which made Next.js render the whole page on the
// client: a blank page on a phone until every script had run
// (docs-and-plan#356).
async function Auth({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { page } = await searchParams;
  return <AuthModule initialPage={Array.isArray(page) ? page[0] : page} />;
}

export default Auth;
