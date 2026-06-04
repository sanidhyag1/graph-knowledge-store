import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Button from "@mui/material/Button";

// Icons
import DiamondOutlinedIcon from "@mui/icons-material/DiamondOutlined";
import StyleOutlinedIcon from "@mui/icons-material/StyleOutlined";
import LocalFireDepartmentOutlinedIcon from "@mui/icons-material/LocalFireDepartmentOutlined";
import AutoGraphOutlinedIcon from "@mui/icons-material/AutoGraphOutlined";
import SyncOutlinedIcon from "@mui/icons-material/SyncOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import QuizOutlinedIcon from "@mui/icons-material/QuizOutlined";
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined";

import { api, type StudyStats, type ObsidianStatus, type ArticleListItem } from "../api/client";
import ArticleCard from "../components/ArticleCard";

export default function HomePage() {
  const userName = localStorage.getItem('user_name') || 'there';
  const navigate = useNavigate();
  const [stats, setStats] = useState<StudyStats | null>(null);
  const [obsidian, setObsidian] = useState<ObsidianStatus | null>(null);
  const [recentArticles, setRecentArticles] = useState<ArticleListItem[]>([]);
  const [greeting, setGreeting] = useState("Good day");
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");

    api.getStudyStats().then(setStats).catch(() => {});
    api.obsidianStatus().then(setObsidian).catch(() => {});
    api.listArticles(1, 10).then((res) => {
      // Prioritize Obsidian notes, fallback to anything recent
      const obs = res.articles.filter(a => a.source === "obsidian");
      setRecentArticles(obs.length > 0 ? obs.slice(0, 3) : res.articles.slice(0, 3));
    });
  }, []);

  async function handleSync() {
    setSyncing(true);
    try {
      await api.obsidianSync();
    } finally {
      setTimeout(() => setSyncing(false), 2000);
    }
  }

  return (
    <Box sx={{ pb: 4 }}>
      {/* Hero Greeting */}
      <Box sx={{ 
        position: "relative", 
        p: 4, 
        mb: 4, 
        borderRadius: "24px",
        overflow: "hidden",
        border: "1px solid var(--border)",
        background: "var(--bg-card)",
      }}>
        {/* Subtle mesh background effect */}
        <Box sx={{
          position: "absolute",
          top: "-50%", left: "-10%",
          width: "120%", height: "200%",
          background: "radial-gradient(circle at 10% 10%, rgba(99,102,241,0.15) 0%, transparent 40%), radial-gradient(circle at 90% 90%, rgba(139,92,246,0.15) 0%, transparent 40%)",
          zIndex: 0,
          pointerEvents: "none"
        }} />
        
        <Box sx={{ position: "relative", zIndex: 1 }}>
          <Typography variant="h3" sx={{ fontWeight: 700, mb: 1, letterSpacing: "-0.02em" }}>
            {greeting}, {userName}
          </Typography>
          <Typography variant="subtitle1" color="text.secondary">
            Here's what's happening in your knowledge base today.
          </Typography>
        </Box>
      </Box>

      {/* Stat Cards Row */}
      <Grid container spacing={3} sx={{ mb: 6 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Box className="glass-card" sx={{ p: 3, borderRadius: "16px", borderBottom: "3px solid var(--accent-purple)", transition: "transform 0.2s", "&:hover": { transform: "translateY(-4px)" } }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Tracked Files</Typography>
              <DiamondOutlinedIcon sx={{ color: "var(--accent-purple)", opacity: 0.8 }} />
            </Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>{obsidian?.tracked_count || 0}</Typography>
          </Box>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Box className="glass-card" sx={{ p: 3, borderRadius: "16px", borderBottom: "3px solid var(--accent-warning)", transition: "transform 0.2s", "&:hover": { transform: "translateY(-4px)" } }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Due Cards</Typography>
              <StyleOutlinedIcon sx={{ color: "warning.main", opacity: 0.8 }} />
            </Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>{(stats?.due_now || 0) + (stats?.new_cards || 0)}</Typography>
          </Box>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Box className="glass-card" sx={{ p: 3, borderRadius: "16px", borderBottom: "3px solid var(--accent-success)", transition: "transform 0.2s", "&:hover": { transform: "translateY(-4px)" } }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Study Streak</Typography>
              <LocalFireDepartmentOutlinedIcon sx={{ color: "success.main", opacity: 0.8 }} />
            </Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>{stats?.streak_days || 0} Days</Typography>
          </Box>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Box className="glass-card" sx={{ p: 3, borderRadius: "16px", borderBottom: "3px solid var(--accent-blue)", transition: "transform 0.2s", "&:hover": { transform: "translateY(-4px)" } }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Retention</Typography>
              <AutoGraphOutlinedIcon sx={{ color: "primary.main", opacity: 0.8 }} />
            </Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>{stats?.retention_rate ? Math.round(stats.retention_rate * 100) : 0}%</Typography>
          </Box>
        </Grid>
      </Grid>

      <Grid container spacing={4}>
        {/* Left Column: Recent Notes */}
        <Grid size={{ xs: 12, md: 8 }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
            <Typography variant="h5" sx={{ fontWeight: 600 }}>Recent Notes</Typography>
            <Button component={Link} to="/articles" endIcon={<ArrowForwardOutlinedIcon />} sx={{ color: "text.secondary" }}>View All</Button>
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {recentArticles.length === 0 ? (
              <Typography color="text.secondary" sx={{ fontStyle: "italic" }}>No notes synced yet.</Typography>
            ) : (
              recentArticles.map(a => <ArticleCard key={a.id} article={a} />)
            )}
          </Box>
        </Grid>

        {/* Right Column: Quick Actions */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Typography variant="h5" sx={{ fontWeight: 600, mb: 3 }}>Quick Actions</Typography>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Button 
              fullWidth 
              variant="contained" 
              size="large"
              startIcon={<SyncOutlinedIcon sx={{ animation: syncing ? "spin 1s linear infinite" : "none" }} />}
              onClick={handleSync}
              disabled={syncing}
              sx={{ 
                justifyContent: "flex-start", 
                py: 2.5, px: 3, 
                fontSize: "1rem",
                borderRadius: "16px",
                background: "var(--gradient-primary)",
                "&:hover": { transform: "translateY(-2px)", boxShadow: "0 8px 20px rgba(139,92,246,0.3)" },
                transition: "all 0.2s"
              }}
            >
              {syncing ? "Syncing..." : "Sync Obsidian Vault"}
            </Button>
            
            <Button 
              fullWidth 
              variant="contained" 
              size="large"
              startIcon={<SchoolOutlinedIcon />}
              onClick={() => navigate("/study")}
              sx={{ 
                justifyContent: "flex-start", 
                py: 2.5, px: 3, 
                fontSize: "1rem",
                borderRadius: "16px",
                background: "var(--gradient-success)",
                "&:hover": { transform: "translateY(-2px)", boxShadow: "0 8px 20px rgba(34,197,94,0.3)" },
                transition: "all 0.2s"
              }}
            >
              Start Study Session
            </Button>

            <Button 
              fullWidth 
              variant="contained" 
              size="large"
              startIcon={<SmartToyOutlinedIcon />}
              onClick={() => navigate("/chat")}
              sx={{ 
                justifyContent: "flex-start", 
                py: 2.5, px: 3, 
                fontSize: "1rem",
                borderRadius: "16px",
                background: "var(--gradient-warning)",
                "&:hover": { transform: "translateY(-2px)", boxShadow: "0 8px 20px rgba(245,158,11,0.3)" },
                transition: "all 0.2s"
              }}
            >
              Ask AI
            </Button>

            <Button 
              fullWidth 
              variant="contained" 
              size="large"
              startIcon={<QuizOutlinedIcon />}
              onClick={() => navigate("/quiz")}
              sx={{ 
                justifyContent: "flex-start", 
                py: 2.5, px: 3, 
                fontSize: "1rem",
                borderRadius: "16px",
                background: "linear-gradient(135deg, #ec4899, #f43f5e)",
                "&:hover": { transform: "translateY(-2px)", boxShadow: "0 8px 20px rgba(244,63,94,0.3)" },
                transition: "all 0.2s"
              }}
            >
              Take a Quiz
            </Button>
          </Box>
        </Grid>
      </Grid>
      {/* Spin animation is defined in index.css */}
    </Box>
  );
}
