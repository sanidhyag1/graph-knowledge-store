import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";

export default function SkeletonList() {
  return (
    <Paper
      className="glass-card"
      sx={{
        p: 3,
        borderRadius: "16px",
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        border: "1px solid var(--border)",
      }}
    >
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        {/* Title skeleton */}
        <Skeleton variant="text" width="50%" height={24} sx={{ bgcolor: "rgba(255,255,255,0.06)" }} />
        {/* Score/Badge skeleton */}
        <Skeleton variant="rounded" width={80} height={20} sx={{ borderRadius: "8px", bgcolor: "rgba(255,255,255,0.06)" }} />
      </Box>

      {/* Summary line */}
      <Skeleton variant="text" width="90%" height={16} sx={{ bgcolor: "rgba(255,255,255,0.04)" }} />
      
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: 1 }}>
        {/* Chips */}
        <Box sx={{ display: "flex", gap: 1 }}>
          <Skeleton variant="rounded" width={50} height={18} sx={{ borderRadius: "4px", bgcolor: "rgba(255,255,255,0.05)" }} />
          <Skeleton variant="rounded" width={60} height={18} sx={{ borderRadius: "4px", bgcolor: "rgba(255,255,255,0.05)" }} />
        </Box>
        {/* Date/Actions skeleton */}
        <Skeleton variant="text" width="15%" height={14} sx={{ bgcolor: "rgba(255,255,255,0.04)" }} />
      </Box>
    </Paper>
  );
}
