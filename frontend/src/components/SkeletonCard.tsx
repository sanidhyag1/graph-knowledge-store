import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Skeleton from "@mui/material/Skeleton";
import Box from "@mui/material/Box";

export default function SkeletonCard() {
  return (
    <Card
      className="glass-card"
      sx={{
        position: "relative",
        borderLeft: "4px solid var(--border)",
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <CardContent sx={{ pb: 1, width: "100%", pt: 2.5, px: 2.5 }}>
        {/* Title */}
        <Skeleton variant="text" width="80%" height={28} sx={{ mb: 1.5, bgcolor: "rgba(255,255,255,0.06)" }} />
        
        {/* Summary lines */}
        <Skeleton variant="text" width="95%" height={16} sx={{ mb: 1, bgcolor: "rgba(255,255,255,0.04)" }} />
        <Skeleton variant="text" width="70%" height={16} sx={{ mb: 2, bgcolor: "rgba(255,255,255,0.04)" }} />
      </CardContent>

      <Box sx={{ px: 2.5, pb: 1.5, display: "flex", gap: 0.75, flexWrap: "wrap", mt: "auto", width: "100%" }}>
        {/* Topic chips */}
        <Skeleton variant="rounded" width={50} height={20} sx={{ borderRadius: "10px", bgcolor: "rgba(255,255,255,0.05)" }} />
        <Skeleton variant="rounded" width={65} height={20} sx={{ borderRadius: "10px", bgcolor: "rgba(255,255,255,0.05)" }} />
        <Skeleton variant="rounded" width={45} height={20} sx={{ borderRadius: "10px", bgcolor: "rgba(255,255,255,0.05)" }} />
      </Box>

      <Box sx={{ px: 2.5, pt: 0.5, pb: 2, display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
        {/* Date */}
        <Skeleton variant="text" width="30%" height={14} sx={{ bgcolor: "rgba(255,255,255,0.04)" }} />
        {/* Study Button */}
        <Skeleton variant="rounded" width={70} height={28} sx={{ borderRadius: "8px", bgcolor: "rgba(255,255,255,0.06)" }} />
      </Box>
    </Card>
  );
}
