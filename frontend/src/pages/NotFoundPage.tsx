import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";

export default function NotFoundPage() {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "60vh",
        textAlign: "center",
        gap: 2,
        py: 8,
      }}
    >
      <Typography
        variant="h1"
        sx={{
          fontWeight: 900,
          fontSize: { xs: "6rem", md: "10rem" },
          lineHeight: 1,
          background: "var(--gradient-primary)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          backgroundClip: "text",
        }}
      >
        404
      </Typography>

      <Typography
        variant="h5"
        sx={{
          fontWeight: 600,
          color: "text.secondary",
          mb: 1,
        }}
      >
        Page not found
      </Typography>

      <Typography
        variant="body1"
        sx={{ color: "var(--text-disabled)", maxWidth: 420 }}
      >
        The page you're looking for doesn't exist or has been moved.
      </Typography>

      <Button
        component={Link}
        to="/"
        variant="contained"
        startIcon={<HomeOutlinedIcon />}
        sx={{
          mt: 3,
          background: "var(--gradient-primary)",
          borderRadius: "16px",
          px: 4,
          py: 1.5,
          fontWeight: 700,
          fontSize: "1rem",
          boxShadow: "0 8px 20px rgba(139,92,246,0.3)",
          "&:hover": {
            boxShadow: "0 12px 28px rgba(139,92,246,0.4)",
          },
        }}
      >
        Back to Home
      </Button>
    </Box>
  );
}
