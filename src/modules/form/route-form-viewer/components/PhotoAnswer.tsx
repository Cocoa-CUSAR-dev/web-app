import { Box, Link } from "@mui/material";

// A photo a farmer attached to a task answer (docs-and-plan#391). The
// backend sends a short-lived signed link (imageUrl), so this shows a small
// preview that opens the full photo in a new tab.
function PhotoAnswer({ url, alt }: { url: string; alt: string }) {
  return (
    <Link
      href={url}
      target={"_blank"}
      rel={"noopener noreferrer"}
      aria-label={`Open photo: ${alt}`}
      sx={{ display: "inline-block", lineHeight: 0 }}
    >
      <Box
        component={"img"}
        src={url}
        alt={alt}
        loading={"lazy"}
        sx={{
          height: "4rem",
          maxWidth: "8rem",
          objectFit: "cover",
          borderRadius: "0.25rem",
          border: 1,
          borderColor: "divider",
        }}
      />
    </Link>
  );
}

export default PhotoAnswer;
