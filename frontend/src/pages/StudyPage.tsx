import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useSnackbar } from "notistack";
import { api, type FlashcardData, type DeckInfo, type StudyStats, type Job } from "../api/client";
import LatexText from "../components/LatexText";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import LinearProgress from "@mui/material/LinearProgress";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import ArrowBackOutlinedIcon from "@mui/icons-material/ArrowBackOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import QuizOutlinedIcon from "@mui/icons-material/QuizOutlined";
import StyleOutlinedIcon from "@mui/icons-material/StyleOutlined";

type View = "overview" | "session" | "summary";

function getNextInterval(card: FlashcardData, rating: number): string {
  const ease = card.ease_factor;
  const interval = card.interval;
  if (card.state === "new") {
    if (rating === 1) return "1m";
    if (rating === 2) return "10m";
    if (rating === 3) return "1d";
    return "4d";
  }
  if (card.state === "learning" || card.state === "relearning") {
    if (rating === 1) return "1m";
    return "1d";
  }
  if (rating === 1) return "10m";
  if (rating === 2) {
    const d = Math.max(1, Math.round(interval * 1.2));
    return d < 1 ? `${Math.round(d * 24)}h` : `${d}d`;
  }
  if (rating === 3) {
    const d = Math.max(1, Math.round(interval * ease));
    return d < 1 ? `${Math.round(d * 24)}h` : `${d}d`;
  }
  const d = Math.max(1, Math.round(interval * ease * 1.3));
  return d < 1 ? `${Math.round(d * 24)}h` : `${d}d`;
}

export default function StudyPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const articleFilter = searchParams.get("article");

  const [view, setView] = useState<View>("overview");
  const [stats, setStats] = useState<StudyStats | null>(null);
  const [decks, setDecks] = useState<DeckInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [dueCards, setDueCards] = useState<FlashcardData[]>([]);
  const [newCards, setNewCards] = useState<FlashcardData[]>([]);
  const [queue, setQueue] = useState<FlashcardData[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [generatingDeck, setGeneratingDeck] = useState<string | null>(null);
  const [activeFlashcardJobs, setActiveFlashcardJobs] = useState<Set<string>>(new Set());
  const { enqueueSnackbar } = useSnackbar();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [s, d, jobs] = await Promise.all([
        api.getStudyStats(),
        api.getDecks(),
        api.listJobs(),
      ]);
      setStats(s);
      setDecks(d);
      const active = new Set<string>();
      for (const job of jobs as Job[]) {
        if (
          (job.job_type === "generate_flashcards" || job.job_type === "generate_flashcards_more") &&
          (job.status === "pending" || job.status === "processing")
        ) {
          active.add(job.target_id);
        }
      }
      setActiveFlashcardJobs(active);
    } catch {
      enqueueSnackbar("Failed to load study data", { variant: "error" });
    }
    setLoading(false);
  }, [enqueueSnackbar]);

  const startDeckStudy = useCallback(async (articleId: string) => {
    try {
      const cards = await api.getDeckCards(articleId);
      const dueNow = cards.filter((c) => c.state !== "new" && new Date(c.due!) <= new Date());
      const newOnes = cards.filter((c) => c.state === "new");
      const all = [...dueNow, ...newOnes];
      if (all.length === 0) {
        enqueueSnackbar("No cards due for this article", { variant: "info" });
        return;
      }
      setQueue(all);
      setCurrentIdx(0);
      setFlipped(false);
      setReviewed(0);
      setCorrect(0);
      setView("session");
    } catch {
      enqueueSnackbar("Failed to load cards", { variant: "error" });
    }
  }, [enqueueSnackbar]);

  async function startStudy() {
    try {
      const [due, newC] = await Promise.all([api.getDueCards(), api.getNewCards()]);
      setDueCards(due);
      setNewCards(newC);
      const all = [...due, ...newC];
      if (all.length === 0) {
        enqueueSnackbar("No cards to review right now!", { variant: "info" });
        return;
      }
      setQueue(all);
      setCurrentIdx(0);
      setFlipped(false);
      setReviewed(0);
      setCorrect(0);
      setView("session");
    } catch {
      enqueueSnackbar("Failed to load cards", { variant: "error" });
    }
  }

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (articleFilter) {
      startDeckStudy(articleFilter);
    }
  }, [articleFilter, startDeckStudy]);

  async function handleGenerateAll() {
    setGeneratingAll(true);
    try {
      const res = await api.generateAllMissingFlashcards();
      if (res.queued > 0) {
        enqueueSnackbar(
          `Queued flashcard generation for ${res.queued} article(s) — check the background jobs panel`,
          { variant: "info", autoHideDuration: 6000 }
        );
      } else {
        enqueueSnackbar("All articles already have flashcards or jobs in progress", { variant: "success" });
      }
      loadData();
    } catch {
      enqueueSnackbar("Failed to queue flashcard generation", { variant: "error" });
    }
    setGeneratingAll(false);
  }

  async function handleGenerateDeck(articleId: string) {
    setGeneratingDeck(articleId);
    try {
      const res = await api.generateFlashcards(articleId);
      if (res.queued) {
        enqueueSnackbar("Flashcard generation queued — check the background jobs panel", { variant: "info" });
        setActiveFlashcardJobs((prev) => new Set([...prev, articleId]));
      } else {
        enqueueSnackbar(res.message, { variant: "warning" });
      }
      loadData();
    } catch {
      enqueueSnackbar("Failed to queue flashcard generation", { variant: "error" });
    }
    setGeneratingDeck(null);
  }

  const handleRate = useCallback(async (rating: number) => {
    const card = queue[currentIdx];
    if (!card || submitting) return;
    setSubmitting(true);
    try {
      const updated = await api.submitReview(card.id, rating);
      setQueue((prev) => {
        const next = [...prev];
        next[currentIdx] = updated;
        return next;
      });
      setReviewed((r) => r + 1);
      if (rating >= 3) setCorrect((c) => c + 1);

      if (rating === 1 && (updated.state === "learning" || updated.state === "relearning")) {
        const reinsertAt = Math.min(currentIdx + 4, queue.length);
        setQueue((prev) => {
          const without = [...prev];
          without.splice(currentIdx, 1);
          without.splice(reinsertAt, 0, updated);
          return without;
        });
      } else {
        setCurrentIdx((i) => i + 1);
      }
      setFlipped(false);

      if (currentIdx + 1 >= queue.length && rating !== 1) {
        setView("summary");
      }
    } catch {
      enqueueSnackbar("Failed to submit review", { variant: "error" });
    }
    setSubmitting(false);
  }, [queue, currentIdx, submitting, enqueueSnackbar]);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (view !== "session" || submitting) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (!flipped) setFlipped(true);
      }
      if (!flipped) return;
      if (e.key === "1") handleRate(1);
      else if (e.key === "2") handleRate(2);
      else if (e.key === "3") handleRate(3);
      else if (e.key === "4") handleRate(4);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [view, flipped, handleRate]);

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress sx={{ color: "var(--accent-purple)" }} />
      </Box>
    );
  }

  if (view === "session") {
    const card = queue[currentIdx];
    if (!card) {
      setView("summary");
      return null;
    }

    return (
      <Box sx={{ maxWidth: 700, mx: "auto", pt: 4 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <IconButton onClick={() => setView("overview")} sx={{ color: "text.secondary" }}>
              <ArrowBackOutlinedIcon />
            </IconButton>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, color: "text.secondary" }}>
              Card {currentIdx + 1} of {queue.length}
            </Typography>
          </Box>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Chip label={`${dueCards.length} due`} size="small" sx={{ bgcolor: "rgba(245, 158, 11, 0.15)", color: "#fbbf24", fontWeight: 600 }} />
            <Chip label={`${newCards.length} new`} size="small" sx={{ bgcolor: "rgba(56, 189, 248, 0.15)", color: "#38bdf8", fontWeight: 600 }} />
          </Box>
        </Box>

        <LinearProgress
          variant="determinate"
          value={((currentIdx) / queue.length) * 100}
          sx={{ mb: 4, borderRadius: 4, height: 8, bgcolor: "rgba(255,255,255,0.05)", "& .MuiLinearProgress-bar": { background: "var(--gradient-primary)" } }}
        />

        <Paper
          className="glass-card"
          onClick={() => !flipped && setFlipped(true)}
          sx={{
            p: 5,
            borderRadius: "24px",
            minHeight: 320,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            cursor: flipped ? "default" : "pointer",
            transition: "all 0.3s ease",
            position: "relative",
            overflow: "hidden",
            border: flipped ? "1px solid var(--accent-purple)" : "1px solid var(--border)",
            boxShadow: flipped ? "0 0 40px rgba(139, 92, 246, 0.15)" : "none",
            "&:hover": flipped ? {} : { transform: "translateY(-4px)", boxShadow: "0 12px 32px rgba(0,0,0,0.2)", borderColor: "rgba(255,255,255,0.2)" },
            mb: 4,
          }}
        >
          <Typography variant="caption" sx={{ position: "absolute", top: 16, width: "100%", left: 0, textAlign: "center", color: "text.disabled", letterSpacing: "0.1em", fontWeight: 600 }}>
            {flipped ? "ANSWER" : "QUESTION — CLICK OR PRESS SPACE TO REVEAL"}
          </Typography>
          
          <Box sx={{ textAlign: "center", mt: flipped ? 2 : 0, transition: "all 0.3s" }}>
            <Typography variant="h5" sx={{ fontWeight: 600, lineHeight: 1.5, color: "text.primary" }}>
              <LatexText text={flipped ? card.back : card.front} />
            </Typography>
          </Box>

          {!flipped && card.hint && (
            <Typography variant="body2" sx={{ mt: 4, textAlign: "center", fontStyle: "italic", color: "text.secondary", p: 2, bgcolor: "rgba(255,255,255,0.02)", borderRadius: "12px", border: "1px dashed var(--border)" }}>
              Hint: <LatexText text={card.hint} />
            </Typography>
          )}
        </Paper>

        {flipped && (
          <Box sx={{ display: "flex", gap: 2, justifyContent: "center", flexWrap: "wrap" }}>
            {[
              { rating: 1, label: "Again", color: "#f43f5e", bg: "rgba(244, 63, 94, 0.1)", key: "1" },
              { rating: 2, label: "Hard", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.1)", key: "2" },
              { rating: 3, label: "Good", color: "#22c55e", bg: "rgba(34, 197, 94, 0.1)", key: "3" },
              { rating: 4, label: "Easy", color: "#3b82f6", bg: "rgba(59, 130, 246, 0.1)", key: "4" },
            ].map(({ rating, label, color, bg, key }) => (
              <Button
                key={rating}
                variant="outlined"
                onClick={() => handleRate(rating)}
                disabled={submitting}
                sx={{
                  flex: 1,
                  minWidth: 120,
                  py: 1.5,
                  borderRadius: "16px",
                  border: `2px solid ${color}`,
                  bgcolor: bg,
                  color: "#fff",
                  display: "flex",
                  flexDirection: "column",
                  transition: "all 0.2s",
                  "&:hover": { 
                    bgcolor: color, 
                    transform: "translateY(-2px)",
                    boxShadow: `0 8px 20px ${bg.replace("0.1", "0.4")}`
                  },
                }}
              >
                <Typography variant="body1" sx={{ fontWeight: 700 }}>{label}</Typography>
                <Typography variant="caption" sx={{ opacity: 0.8, fontWeight: 500 }}>
                  {getNextInterval(card, rating)} • Press {key}
                </Typography>
              </Button>
            ))}
          </Box>
        )}
      </Box>
    );
  }

  if (view === "summary") {
    const pct = reviewed > 0 ? Math.round((correct / reviewed) * 100) : 0;
    return (
      <Box sx={{ maxWidth: 640, mx: "auto", pt: 8 }}>
        <Paper className="glass-card" sx={{ p: 6, textAlign: "center", borderRadius: "24px" }}>
          <StyleOutlinedIcon sx={{ fontSize: 64, color: "var(--accent-purple)", mb: 2 }} />
          <Typography variant="h3" sx={{ fontWeight: 700, mb: 2, background: "var(--gradient-primary)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            {pct >= 80 ? "Excellent Work!" : pct >= 50 ? "Good Session!" : "Keep Practicing!"}
          </Typography>
          <Typography variant="h1" sx={{ fontWeight: 800, color: "text.primary", my: 3 }}>
            {correct}<span style={{ color: "var(--text-disabled)", fontSize: "0.6em" }}>/{reviewed}</span>
          </Typography>
          <Typography variant="h6" color="text.secondary" sx={{ mb: 5, fontWeight: 400 }}>
            You reviewed {reviewed} cards with <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>{pct}% accuracy</span>
          </Typography>
          <Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
            <Button variant="outlined" size="large" onClick={() => { setView("overview"); loadData(); }} sx={{ borderRadius: "12px", px: 4, py: 1.5 }}>
              Back to Overview
            </Button>
            <Button variant="contained" size="large" onClick={startStudy} startIcon={<SchoolOutlinedIcon />} sx={{ borderRadius: "12px", px: 4, py: 1.5, background: "var(--gradient-primary)" }}>
              Study More
            </Button>
          </Box>
        </Paper>
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 1000, mx: "auto" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
        <StyleOutlinedIcon sx={{ fontSize: 32, color: "var(--accent-purple)" }} />
        <Typography variant="h4" sx={{ fontWeight: 700 }}>Study Dashboard</Typography>
      </Box>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4, ml: 5.5 }}>
        Spaced repetition for long-term retention
      </Typography>

      {stats && (
        <Box sx={{ display: "flex", gap: 2, mb: 4, flexWrap: "wrap" }}>
          {stats.due_now > 0 && (
            <Paper className="glass-card" sx={{ p: 3, borderRadius: "16px", flex: "1 1 140px", minWidth: 140, borderBottom: "3px solid var(--accent-warning)" }}>
              <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", fontWeight: 600, letterSpacing: "0.05em", mb: 1, display: "block" }}>Due Now</Typography>
              <Typography variant="h3" sx={{ fontWeight: 800, color: "#f59e0b" }}>{stats.due_now}</Typography>
            </Paper>
          )}
          {stats.new_cards > 0 && (
            <Paper className="glass-card" sx={{ p: 3, borderRadius: "16px", flex: "1 1 140px", minWidth: 140, borderBottom: "3px solid var(--accent-blue)" }}>
              <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", fontWeight: 600, letterSpacing: "0.05em", mb: 1, display: "block" }}>New Cards</Typography>
              <Typography variant="h3" sx={{ fontWeight: 800, color: "#38bdf8" }}>{stats.new_cards}</Typography>
            </Paper>
          )}
          <Paper className="glass-card" sx={{ p: 3, borderRadius: "16px", flex: "1 1 140px", minWidth: 140 }}>
            <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", fontWeight: 600, letterSpacing: "0.05em", mb: 1, display: "block" }}>Total Cards</Typography>
            <Typography variant="h3" sx={{ fontWeight: 800 }}>{stats.total_cards}</Typography>
          </Paper>
          {stats.streak_days > 0 && (
            <Paper className="glass-card" sx={{ p: 3, borderRadius: "16px", flex: "1 1 140px", minWidth: 140, borderBottom: "3px solid var(--accent-success)" }}>
              <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", fontWeight: 600, letterSpacing: "0.05em", mb: 1, display: "block" }}>Day Streak</Typography>
              <Typography variant="h3" sx={{ fontWeight: 800, color: "#22c55e" }}>{stats.streak_days}</Typography>
            </Paper>
          )}
          {stats.reviews_today > 0 && (
            <Paper className="glass-card" sx={{ p: 3, borderRadius: "16px", flex: "1 1 140px", minWidth: 140 }}>
              <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", fontWeight: 600, letterSpacing: "0.05em", mb: 1, display: "block" }}>Retention Today</Typography>
              <Typography variant="h3" sx={{ fontWeight: 800 }}>{stats.retention_rate}%</Typography>
            </Paper>
          )}
        </Box>
      )}

      {stats && (stats.due_now > 0 || stats.new_cards > 0) && (
        <Button
          variant="contained"
          size="large"
          fullWidth
          startIcon={<SchoolOutlinedIcon />}
          onClick={startStudy}
          sx={{ mb: 2, py: 2, borderRadius: "16px", fontSize: "1.1rem", background: "var(--gradient-primary)", boxShadow: "0 8px 24px rgba(139,92,246,0.25)" }}
        >
          Start Study Session ({stats.due_now} due + {stats.new_cards} new)
        </Button>
      )}

      {stats && stats.total_cards > 0 && (
        <Button
          variant="outlined"
          size="large"
          fullWidth
          startIcon={<QuizOutlinedIcon />}
          onClick={() => navigate("/quiz")}
          sx={{ mb: 4, py: 2, borderRadius: "16px", fontSize: "1.1rem", border: "1px dashed var(--border)", bgcolor: "rgba(255,255,255,0.02)" }}
        >
          Quiz Weak Areas
        </Button>
      )}

      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2, mt: 4 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Article Decks</Typography>
        {decks.some((d) => d.total === 0) && (
          <Button
            size="small"
            variant="contained"
            startIcon={generatingAll ? <CircularProgress size={14} color="inherit" /> : <StyleOutlinedIcon />}
            onClick={handleGenerateAll}
            disabled={generatingAll}
            sx={{ borderRadius: "8px", background: "var(--gradient-primary)" }}
          >
            {generatingAll ? "Queuing..." : "Generate All Missing"}
          </Button>
        )}
      </Box>

      {decks.length === 0 && (
        <Paper className="glass-panel" sx={{ p: 6, textAlign: "center", borderRadius: "16px" }}>
          <StyleOutlinedIcon sx={{ fontSize: 48, color: "text.disabled", mb: 2 }} />
          <Typography color="text.secondary" sx={{ fontSize: "1.1rem" }}>
            No articles yet. Add articles and flashcards will be auto-generated.
          </Typography>
        </Paper>
      )}

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
        {decks.map((deck) => (
          <Paper
            key={deck.article_id}
            className="glass-card"
            sx={{ p: 3, borderRadius: "16px", display: "flex", flexDirection: "column", transition: "transform 0.2s", "&:hover": { transform: "translateY(-2px)", borderColor: "rgba(139,92,246,0.3)" } }}
          >
            <Box sx={{ flex: 1 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1, lineHeight: 1.3, color: "text.primary" }}>
                {deck.title}
              </Typography>
              {deck.total > 0 ? (
                <>
                  <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mb: 2 }}>
                    {deck.new > 0 && <Chip label={`${deck.new} new`} size="small" sx={{ bgcolor: "rgba(56,189,248,0.1)", color: "#38bdf8", fontWeight: 600, border: "none" }} />}
                    {deck.learning > 0 && <Chip label={`${deck.learning} learning`} size="small" sx={{ bgcolor: "rgba(245,158,11,0.1)", color: "#fbbf24", fontWeight: 600, border: "none" }} />}
                    {deck.review > 0 && <Chip label={`${deck.review} review`} size="small" sx={{ bgcolor: "rgba(139,92,246,0.1)", color: "#a78bfa", fontWeight: 600, border: "none" }} />}
                    {deck.mature > 0 && <Chip label={`${deck.mature} mature`} size="small" sx={{ bgcolor: "rgba(34,197,94,0.1)", color: "#4ade80", fontWeight: 600, border: "none" }} />}
                  </Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <LinearProgress
                      variant="determinate"
                      value={(deck.mature / deck.total) * 100}
                      sx={{ flex: 1, borderRadius: 2, height: 6, bgcolor: "rgba(255,255,255,0.05)", "& .MuiLinearProgress-bar": { background: "var(--gradient-success)" } }}
                    />
                    <Typography variant="caption" sx={{ fontWeight: 600, color: "text.secondary" }}>
                      {Math.round((deck.mature / deck.total) * 100)}%
                    </Typography>
                  </Box>
                </>
              ) : (
                <Typography variant="caption" sx={{ color: "text.disabled", fontStyle: "italic", mb: 2, display: "block" }}>No flashcards yet</Typography>
              )}
            </Box>
            
            <Box sx={{ display: "flex", gap: 1, alignItems: "center", mt: 3, pt: 2, borderTop: "1px dashed var(--border)" }}>
              {deck.total === 0 ? (
                <>
                  {activeFlashcardJobs.has(deck.article_id) ? (
                    <Tooltip title="Generation in progress — check the background jobs panel" arrow>
                      <span>
                        <Button variant="outlined" size="small" disabled startIcon={<CircularProgress size={14} />} sx={{ borderRadius: "8px" }}>
                          In Progress
                        </Button>
                      </span>
                    </Tooltip>
                  ) : (
                    <Button
                      variant="outlined"
                      size="small"
                      disabled={generatingDeck === deck.article_id}
                      startIcon={generatingDeck === deck.article_id ? <CircularProgress size={14} /> : <SchoolOutlinedIcon />}
                      onClick={() => handleGenerateDeck(deck.article_id)}
                      sx={{ borderRadius: "8px" }}
                    >
                      {generatingDeck === deck.article_id ? "Queuing..." : "Generate"}
                    </Button>
                  )}
                </>
              ) : deck.due_now > 0 ? (
                <Button variant="contained" size="small" onClick={() => startDeckStudy(deck.article_id)} sx={{ borderRadius: "8px", bgcolor: "rgba(245,158,11,0.2)", color: "#fbbf24", border: "1px solid rgba(245,158,11,0.3)", "&:hover": { bgcolor: "rgba(245,158,11,0.3)" } }}>
                  Study ({deck.due_now} due)
                </Button>
              ) : deck.new > 0 ? (
                <Button variant="outlined" size="small" onClick={() => startDeckStudy(deck.article_id)} sx={{ borderRadius: "8px", borderColor: "rgba(56,189,248,0.3)", color: "#38bdf8", "&:hover": { bgcolor: "rgba(56,189,248,0.1)" } }}>
                  Learn New ({deck.new})
                </Button>
              ) : (
                <Typography variant="caption" sx={{ color: "text.disabled", fontWeight: 600 }}>
                  All caught up!
                </Typography>
              )}
              {deck.total > 0 && (
                <Tooltip title={activeFlashcardJobs.has(deck.article_id) ? "Generation in progress" : "Regenerate flashcards"}>
                  <span style={{ marginLeft: "auto" }}>
                    <IconButton
                      size="small"
                      onClick={() => handleGenerateDeck(deck.article_id)}
                      disabled={activeFlashcardJobs.has(deck.article_id)}
                      sx={{ color: "text.secondary", bgcolor: "rgba(255,255,255,0.02)", "&:hover": { color: "primary.main", bgcolor: "rgba(139,92,246,0.1)" } }}
                    >
                      {activeFlashcardJobs.has(deck.article_id) ? <CircularProgress size={16} /> : <RefreshOutlinedIcon fontSize="small" />}
                    </IconButton>
                  </span>
                </Tooltip>
              )}
            </Box>
          </Paper>
        ))}
      </Box>
    </Box>
  );
}
