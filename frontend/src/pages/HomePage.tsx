import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Paper from "@mui/material/Paper";

// Icons
import DiamondOutlinedIcon from "@mui/icons-material/DiamondOutlined";
import StyleOutlinedIcon from "@mui/icons-material/StyleOutlined";
import LocalFireDepartmentOutlinedIcon from "@mui/icons-material/LocalFireDepartmentOutlined";
import AutoGraphOutlinedIcon from "@mui/icons-material/AutoGraphOutlined";
import SyncOutlinedIcon from "@mui/icons-material/SyncOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import QuizOutlinedIcon from "@mui/icons-material/QuizOutlined";
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import LibraryBooksOutlinedIcon from "@mui/icons-material/LibraryBooksOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";

import { api, type StudyStats, type ObsidianStatus, type ArticleListItem } from "../api/client";
import ArticleCard from "../components/ArticleCard";

interface TopicCount {
  name: string;
  count: number;
}

export default function HomePage() {
  const userName = localStorage.getItem('user_name') || 'there';
  const navigate = useNavigate();
  const [stats, setStats] = useState<StudyStats | null>(null);
  const [obsidian, setObsidian] = useState<ObsidianStatus | null>(null);
  const [recentArticles, setRecentArticles] = useState<ArticleListItem[]>([]);
  const [topics, setTopics] = useState<TopicCount[]>([]);
  const [greeting, setGreeting] = useState("Good day");
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");

    const fetchData = async () => {
      setLoading(true);
      try {
        const [statsData, obsidianData, articlesRes, indexData] = await Promise.all([
          api.getStudyStats().catch(() => null),
          api.obsidianStatus().catch(() => null),
          api.listArticles(1, 10).catch(() => ({ articles: [], total: 0 })),
          api.getArticlesIndex().catch(() => ({ articles: [] }))
        ]);

        if (statsData) setStats(statsData);
        if (obsidianData) setObsidian(obsidianData);
        
        if (articlesRes) {
          const obs = articlesRes.articles.filter(a => a.source === "obsidian");
          setRecentArticles(obs.length > 0 ? obs.slice(0, 3) : articlesRes.articles.slice(0, 3));
        }

        if (indexData) {
          const counts: Record<string, number> = {};
          indexData.articles.forEach(art => {
            art.topics.forEach(t => {
              counts[t] = (counts[t] || 0) + 1;
            });
          });
          const sortedTopics = Object.entries(counts)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);
          setTopics(sortedTopics);
        }
      } catch (err) {
        console.error("Error fetching dashboard data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  async function handleSync() {
    setSyncing(true);
    try {
      await api.obsidianSync();
      const obsidianData = await api.obsidianStatus().catch(() => null);
      if (obsidianData) setObsidian(obsidianData);
    } finally {
      setTimeout(() => setSyncing(false), 2000);
    }
  }

  return (
    <Box sx={{ pb: 4 }} className="animate-fade-in">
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
        <Box sx={{
          position: "absolute",
          top: "-50%", left: "-10%",
          width: "120%", height: "200%",
          background: "radial-gradient(circle at 10% 10%, rgba(99,102,241,0.15) 0%, transparent 40%), radial-gradient(circle at 90% 90%, rgba(139,92,246,0.15) 0%, transparent 40%)",
          zIndex: 0,
          pointerEvents: "none"
        }} />
        
        <Box sx={{ position: "relative", zIndex: 1, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
          <Box>
            <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: "-0.02em" }}>
              {greeting}, {userName}
            </Typography>
            <Typography variant="subtitle1" color="text.secondary">
              Here's what's happening in your knowledge base today.
            </Typography>
          </Box>
          <Button
            component={Link}
            to="/editor"
            variant="contained"
            startIcon={<AddOutlinedIcon />}
            sx={{
              background: "var(--gradient-primary)",
              borderRadius: "12px",
              px: 3,
              py: 1.5,
              fontWeight: 700,
              boxShadow: "0 8px 20px rgba(139,92,246,0.3)"
            }}
          >
            New Article
          </Button>
        </Box>
      </Box>

      {/* Stat Cards Row */}
      <Grid container spacing={3} sx={{ mb: 6 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          {loading ? (
            <Skeleton variant="rounded" height={110} sx={{ borderRadius: "16px", bgcolor: "rgba(255,255,255,0.02)" }} />
          ) : (
            <Box className="glass-card" onClick={() => navigate("/obsidian")} sx={{ p: 3, borderRadius: "16px", borderBottom: "3px solid var(--accent-purple)", transition: "all 0.2s", cursor: "pointer", "&:hover": { transform: "translateY(-4px)", boxShadow: "0 8px 20px rgba(139,92,246,0.2)" } }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Tracked Files</Typography>
                <DiamondOutlinedIcon sx={{ color: "var(--accent-purple)", opacity: 0.8 }} />
              </Box>
              <Typography variant="h4" sx={{ fontWeight: 800 }}>{obsidian?.tracked_count || 0}</Typography>
            </Box>
          )}
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          {loading ? (
            <Skeleton variant="rounded" height={110} sx={{ borderRadius: "16px", bgcolor: "rgba(255,255,255,0.02)" }} />
          ) : (
            <Box className="glass-card" onClick={() => navigate("/library")} sx={{ p: 3, borderRadius: "16px", borderBottom: "3px solid var(--accent-warning)", transition: "all 0.2s", cursor: "pointer", "&:hover": { transform: "translateY(-4px)", boxShadow: "0 8px 20px rgba(245,158,11,0.2)" } }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Due Cards</Typography>
                <StyleOutlinedIcon sx={{ color: "var(--accent-warning)", opacity: 0.8 }} />
              </Box>
              <Typography variant="h4" sx={{ fontWeight: 800 }}>{(stats?.due_now || 0) + (stats?.new_cards || 0)}</Typography>
            </Box>
          )}
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          {loading ? (
            <Skeleton variant="rounded" height={110} sx={{ borderRadius: "16px", bgcolor: "rgba(255,255,255,0.02)" }} />
          ) : (
            <Box className="glass-card" onClick={() => navigate("/library")} sx={{ p: 3, borderRadius: "16px", borderBottom: "3px solid var(--accent-success)", transition: "all 0.2s", cursor: "pointer", "&:hover": { transform: "translateY(-4px)", boxShadow: "0 8px 20px rgba(34,197,94,0.2)" } }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Study Streak</Typography>
                <LocalFireDepartmentOutlinedIcon sx={{ color: "var(--accent-success)", opacity: 0.8 }} />
              </Box>
              <Typography variant="h4" sx={{ fontWeight: 800 }}>{stats?.streak_days || 0} Days</Typography>
            </Box>
          )}
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          {loading ? (
            <Skeleton variant="rounded" height={110} sx={{ borderRadius: "16px", bgcolor: "rgba(255,255,255,0.02)" }} />
          ) : (
            <Box className="glass-card" onClick={() => navigate("/library")} sx={{ p: 3, borderRadius: "16px", borderBottom: "3px solid var(--accent-blue)", transition: "all 0.2s", cursor: "pointer", "&:hover": { transform: "translateY(-4px)", boxShadow: "0 8px 20px rgba(99,102,241,0.2)" } }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Retention</Typography>
                <AutoGraphOutlinedIcon sx={{ color: "var(--accent-blue)", opacity: 0.8 }} />
              </Box>
              <Typography variant="h4" sx={{ fontWeight: 800 }}>{stats?.retention_rate ? Math.round(stats.retention_rate * 100) : 0}%</Typography>
            </Box>
          )}
        </Grid>
      </Grid>

      <Grid container spacing={4}>
        {/* Left Column: Recent Notes */}
        <Grid size={{ xs: 12, md: 8 }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Recent Notes</Typography>
            <Button component={Link} to="/library" endIcon={<ArrowForwardOutlinedIcon />} sx={{ color: "text.secondary", fontWeight: 700 }}>View All</Button>
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {loading ? (
              <>
                <Skeleton variant="rounded" height={120} sx={{ borderRadius: "16px", bgcolor: "rgba(255,255,255,0.02)" }} />
                <Skeleton variant="rounded" height={120} sx={{ borderRadius: "16px", bgcolor: "rgba(255,255,255,0.02)" }} />
              </>
            ) : recentArticles.length === 0 ? (
              <Typography color="text.secondary" sx={{ fontStyle: "italic" }}>No notes synced yet.</Typography>
            ) : (
              recentArticles.map(a => <ArticleCard key={a.id} article={a} />)
            )}
          </Box>
        </Grid>

        {/* Right Column: Quick Actions & Topic Cloud */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 3 }}>Quick Actions</Typography>
          <Grid container spacing={2} sx={{ mb: 4 }}>
            <Grid size={{ xs: 6 }}>
              <Button
                fullWidth
                variant="contained"
                onClick={() => navigate("/search")}
                startIcon={<SearchOutlinedIcon />}
                sx={{
                  flexDirection: "column",
                  py: 3,
                  gap: 1,
                  borderRadius: "16px",
                  bgcolor: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--border)",
                  color: "text.primary",
                  fontWeight: 700,
                  "&:hover": { bgcolor: "rgba(139,92,246,0.15)", borderColor: "var(--accent-purple)" }
                }}
              >
                Search
              </Button>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <Button
                fullWidth
                variant="contained"
                onClick={() => navigate("/chat")}
                startIcon={<SmartToyOutlinedIcon />}
                sx={{
                  flexDirection: "column",
                  py: 3,
                  gap: 1,
                  borderRadius: "16px",
                  bgcolor: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--border)",
                  color: "text.primary",
                  fontWeight: 700,
                  "&:hover": { bgcolor: "rgba(99,102,241,0.15)", borderColor: "var(--accent-blue)" }
                }}
              >
                Ask AI
              </Button>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <Button
                fullWidth
                variant="contained"
                onClick={() => navigate("/quiz")}
                startIcon={<QuizOutlinedIcon />}
                sx={{
                  flexDirection: "column",
                  py: 3,
                  gap: 1,
                  borderRadius: "16px",
                  bgcolor: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--border)",
                  color: "text.primary",
                  fontWeight: 700,
                  "&:hover": { bgcolor: "rgba(245,158,11,0.15)", borderColor: "var(--accent-warning)" }
                }}
              >
                Take Quiz
              </Button>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <Button
                fullWidth
                variant="contained"
                onClick={() => navigate("/library")}
                startIcon={<LibraryBooksOutlinedIcon />}
                sx={{
                  flexDirection: "column",
                  py: 3,
                  gap: 1,
                  borderRadius: "16px",
                  bgcolor: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--border)",
                  color: "text.primary",
                  fontWeight: 700,
                  "&:hover": { bgcolor: "rgba(52,211,153,0.15)", borderColor: "var(--accent-success)" }
                }}
              >
                Library
              </Button>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <Button
                fullWidth
                variant="contained"
                onClick={() => navigate("/llm-monitor")}
                startIcon={<InsightsOutlinedIcon />}
                sx={{
                  flexDirection: "column",
                  py: 3,
                  gap: 1,
                  borderRadius: "16px",
                  bgcolor: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--border)",
                  color: "text.primary",
                  fontWeight: 700,
                  "&:hover": { bgcolor: "rgba(236,72,153,0.15)", borderColor: "var(--accent-pink)" }
                }}
              >
                Observability
              </Button>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <Button
                fullWidth
                variant="contained"
                onClick={handleSync}
                disabled={syncing}
                startIcon={<SyncOutlinedIcon sx={{ animation: syncing ? "spin 1s linear infinite" : "none" }} />}
                sx={{
                  flexDirection: "column",
                  py: 3,
                  gap: 1,
                  borderRadius: "16px",
                  bgcolor: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--border)",
                  color: "text.primary",
                  fontWeight: 700,
                  "&:hover": { bgcolor: "rgba(99,102,241,0.15)", borderColor: "var(--accent-blue)" }
                }}
              >
                {syncing ? "Syncing..." : "Sync Vault"}
              </Button>
            </Grid>
          </Grid>

          {/* Topic Cloud */}
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>Topics Overview</Typography>
          <Paper className="glass-card" sx={{ p: 3, borderRadius: "16px" }}>
            {loading ? (
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <Skeleton variant="rounded" width={80} height={32} sx={{ borderRadius: "8px", bgcolor: "rgba(255,255,255,0.02)" }} />
                <Skeleton variant="rounded" width={100} height={32} sx={{ borderRadius: "8px", bgcolor: "rgba(255,255,255,0.02)" }} />
                <Skeleton variant="rounded" width={60} height={32} sx={{ borderRadius: "8px", bgcolor: "rgba(255,255,255,0.02)" }} />
              </Box>
            ) : topics.length === 0 ? (
              <Typography color="text.secondary" sx={{ fontStyle: "italic", fontSize: "0.9rem" }}>No topics found.</Typography>
            ) : (
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                {topics.map(t => (
                  <Chip
                    key={t.name}
                    label={`${t.name} (${t.count})`}
                    onClick={() => navigate(`/library?topic=${encodeURIComponent(t.name)}`)}
                    sx={{
                      cursor: "pointer",
                      fontWeight: 600,
                      bgcolor: "rgba(139,92,246,0.1)",
                      color: "#c4b5fd",
                      "&:hover": { bgcolor: "rgba(139,92,246,0.2)", transform: "translateY(-1px)" },
                      transition: "all 0.2s"
                    }}
                  />
                ))}
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
