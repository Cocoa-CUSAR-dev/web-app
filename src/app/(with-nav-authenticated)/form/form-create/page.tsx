import FormCreateModule from "@/modules/form/route-form-create/FormCreateModule";

// ?duplicateFrom= is read here and passed down, so the page renders on the
// server instead of bailing out to the client (docs-and-plan#358).
async function FormCreate({
  searchParams,
}: {
  searchParams: Promise<{ duplicateFrom?: string | string[] }>;
}) {
  const { duplicateFrom } = await searchParams;
  return (
    <FormCreateModule
      duplicateFrom={
        Array.isArray(duplicateFrom) ? duplicateFrom[0] : duplicateFrom
      }
    />
  );
}

export default FormCreate;
