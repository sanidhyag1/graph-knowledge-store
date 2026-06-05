import { useCallback, useEffect, useState } from "react";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import CircularProgress from "@mui/material/CircularProgress";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import StyleOutlinedIcon from "@mui/icons-material/StyleOutlined";
import { useSnackbar } from "notistack";
import { api, type FlashcardData } from "../api/client";
import LatexText from "./LatexText";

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

interface StudySessionModalProps {
  open: boolean;
  onClose: () => void;
  articleId: string;
}

type View = "loading" | "session" | "summary";

export default function StudySessionModal({ open, onClose, articleId }: StudySessionModalProps) {
  const [view, setView] = useState<View>("loading");
  const [queue, setQueue] = useState<FlashcardData[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const { enqueueSnackbar } = useSnackbar();

  const loadCards = useCallback(async () => {
    if (!open || !articleId) return;
    setView("loading");
    try {
      const cards = await api.getDeckCards(articleId);
      const dueNow = cards.filter((c) => c.state !== "new" && new Date(c.due!) <= new Date());
      const newOnes = cards.filter((c) => c.state === "new");
      const all = [...dueNow, ...newOnes];
      
      if (all.length === 0) {
        setView("summary");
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
      onClose();
    }
  }, [open, articleId, enqueueSnackbar, onClose]);

  useEffect(() => {
    if (open) {
      loadCards();
    } else {
      // Reset state when closed
      setQueue([]);
      setCurrentIdx(0);
      setFlipped(false);
      setReviewed(0);
      setCorrect(0);
      setView("loading");
    }
  }, [open, loadCards]);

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
      if (!open || view !== "session" || submitting) return;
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
  }, [open, view, flipped, handleRate, submitting]);

  return (
    <Dialog 
      fullScreen 
      open={open} 
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            bgcolor: "var(--bg-primary)",
            backgroundImage: "none",
          }
        }
      }}
    >
      <Box sx={{ p: 2, display: "flex", justifyContent: "flex-end" }}>
        <IconButton onClick={onClose} sx={{ bgcolor: "rgba(255,255,255,0.05)", "&:hover": { bgcolor: "rgba(255,255,255,0.1)" } }}>
          <CloseOutlinedIcon />
        </IconButton>
      </Box>

      <DialogContent sx={{ display: "flex", flexDirection: "column", pt: 0, pb: 8 }}>
        {view === "loading" && (
          <Box sx={{ display: "flex", flex: 1, justifyContent: "center", alignItems: "center" }}>
            <CircularProgress sx={{ color: "var(--accent-purple)" }} />
          </Box>
        )}

        {view === "session" && queue[currentIdx] && (
          <Box sx={{ maxWidth: 800, width: "100%", mx: "auto", flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, color: "text.secondary" }}>
                Card {currentIdx + 1} of {queue.length}
              </Typography>
              <Chip label="Study Session" size="small" sx={{ bgcolor: "rgba(139,92,246,0.15)", color: "#a78bfa", fontWeight: 600 }} />
            </Box>

            <LinearProgress
              variant="determinate"
              value={((currentIdx) / queue.length) * 100}
              sx={{ mb: 6, borderRadius: 4, height: 8, bgcolor: "rgba(255,255,255,0.05)", "& .MuiLinearProgress-bar": { background: "var(--gradient-primary)" } }}
            />

            <Paper
              className="glass-card"
              onClick={() => !flipped && setFlipped(true)}
              sx={{
                p: 6,
                borderRadius: "24px",
                minHeight: 400,
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                cursor: flipped ? "default" : "pointer",
                transition: "all 0.3s ease",
                position: "relative",
                overflow: "hidden",
                border: flipped ? "1px solid var(--accent-purple)" : "1px solid var(--border)",
                boxShadow: flipped ? "0 0 60px rgba(139, 92, 246, 0.15)" : "0 8px 32px rgba(0,0,0,0.2)",
                "&:hover": flipped ? {} : { transform: "translateY(-4px)", borderColor: "rgba(255,255,255,0.2)" },
                mb: 6,
              }}
            >
              <Typography variant="caption" sx={{ position: "absolute", top: 24, width: "100%", left: 0, textAlign: "center", color: "text.disabled", letterSpacing: "0.1em", fontWeight: 600 }}>
                {flipped ? "ANSWER" : "QUESTION — CLICK OR PRESS SPACE TO REVEAL"}
              </Typography>
              
              <Box sx={{ textAlign: "center", mt: flipped ? 2 : 0, transition: "all 0.3s" }}>
                <Typography variant="h4" sx={{ fontWeight: 600, lineHeight: 1.5, color: "text.primary" }}>
                  <LatexText text={flipped ? queue[currentIdx].back : queue[currentIdx].front} />
                </Typography>
              </Box>

              {!flipped && queue[currentIdx].hint && (
                <Typography variant="body1" sx={{ mt: 6, textAlign: "center", fontStyle: "italic", color: "text.secondary", p: 3, bgcolor: "rgba(255,255,255,0.02)", borderRadius: "16px", border: "1px dashed var(--border)" }}>
                  Hint: <LatexText text={queue[currentIdx].hint!} />
                </Typography>
              )}
            </Paper>

            {flipped && (
              <Box sx={{ display: "flex", gap: 3, justifyContent: "center", flexWrap: "wrap" }}>
                {[
                  { rating: 1, label: "Again", color: "#f43f5e", bg: "rgba(244, 63, 94, 0.1)", key: "1" },
                  { rating: 2, label: "Hard", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.1)", key: "2" },
                  { rating: 3, label: "Good", color: "#22c55e", bg: "rgba(34, 197, 94, 0.1)", key: "3" },
                  { rating: 4, label: "Easy", color: "#3b82f6", bg: "rgba(59, 130, 246, 0.1)", key: "4" },
                ].map(({ rating, label, color, bg, key }) => (
                  <Button
                    key={rating}
                    variant="outlined"
                    onClick={(e) => { e.stopPropagation(); handleRate(rating); }}
                    disabled={submitting}
                    sx={{
                      flex: 1,
                      minWidth: 140,
                      py: 2,
                      borderRadius: "16px",
                      border: `2px solid ${color}`,
                      bgcolor: bg,
                      color: "#fff",
                      display: "flex",
                      flexDirection: "column",
                      transition: "all 0.2s",
                      "&:hover": { 
                        bgcolor: color, 
                        transform: "translateY(-4px)",
                        boxShadow: `0 12px 24px ${bg.replace("0.1", "0.4")}`
                      },
                    }}
                  >
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>{label}</Typography>
                    <Typography variant="body2" sx={{ opacity: 0.8, fontWeight: 500, mt: 0.5 }}>
                      {getNextInterval(queue[currentIdx]!, rating)} • Press {key}
                    </Typography>
                  </Button>
                ))}
              </Box>
            )}
          </Box>
        )}

        {view === "summary" && (
          <Box sx={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
            <Paper className="glass-card" sx={{ p: 8, textAlign: "center", borderRadius: "32px", maxWidth: 600, width: "100%" }}>
              <StyleOutlinedIcon sx={{ fontSize: 80, color: "var(--accent-purple)", mb: 3 }} />
              <Typography variant="h3" sx={{ fontWeight: 700, mb: 2, background: "var(--gradient-primary)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                {reviewed === 0 ? "You're All Caught Up!" : (correct / reviewed >= 0.8 ? "Excellent Work!" : "Good Session!")}
              </Typography>
              {reviewed > 0 && (
                <>
                  <Typography variant="h1" sx={{ fontWeight: 800, color: "text.primary", my: 4 }}>
                    {correct}<span style={{ color: "var(--text-disabled)", fontSize: "0.5em" }}>/{reviewed}</span>
                  </Typography>
                  <Typography variant="h6" color="text.secondary" sx={{ mb: 6, fontWeight: 400 }}>
                    You reviewed {reviewed} cards with <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>{Math.round((correct / reviewed) * 100)}% accuracy</span>
                  </Typography>
                </>
              )}
              {reviewed === 0 && (
                <Typography variant="h6" color="text.secondary" sx={{ mb: 6, fontWeight: 400 }}>
                  There are no cards due for review in this article right now.
                </Typography>
              )}
              <Button variant="contained" size="large" onClick={onClose} sx={{ borderRadius: "16px", px: 6, py: 2, background: "var(--gradient-primary)", fontSize: "1.1rem" }}>
                Finish
              </Button>
            </Paper>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
