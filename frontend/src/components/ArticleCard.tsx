import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import DiamondOutlinedIcon from "@mui/icons-material/DiamondOutlined";
import Tooltip from "@mui/material/Tooltip";
import CircularProgress from "@mui/material/CircularProgress";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import { api, type ArticleListItem, type DeckInfo } from "../api/client";
import StudySessionModal from "./StudySessionModal";
import { useSnackbar } from "notistack";

export default function ArticleCard({ article, onDelete }: { article: ArticleListItem; onDelete?: (id: string) => void }) {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deck, setDeck] = useState<DeckInfo | null>(null);
  const [studyOpen, setStudyOpen] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    let active = true;
    api.getDecksCached().then(decks => {
      if (!active) return;
      const myDeck = decks.find(d => d.article_id === article.id);
      if (myDeck) setDeck(myDeck);
    });
    return () => { active = false; };
  }, [article.id]);

  async function handleDelete() {
    setConfirmOpen(false);
    try {
      await api.deleteArticle(article.id);
      enqueueSnackbar("Article deleted successfully", { variant: "success" });
      if (onDelete) {
        onDelete(article.id);
      } else {
        navigate("/library");
      }
    } catch (err) {
      enqueueSnackbar("Failed to delete article", { variant: "error" });
    }
  }

  async function handleGenerate(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    setGenerating(true);
    try {
      await api.generateFlashcards(article.id);
      enqueueSnackbar("Generating flashcards...", { variant: "info" });
      setTimeout(async () => {
        // Poll for deck update
        const decks = await api.getDecksCached();
        const myDeck = decks.find(d => d.article_id === article.id);
        if (myDeck) setDeck(myDeck);
        setGenerating(false);
      }, 5000);
    } catch {
      enqueueSnackbar("Failed to start generation", { variant: "error" });
      setGenerating(false);
    }
  }

  async function handleStudy(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    setStudyOpen(true);
  }

  return (
    <>
      <Card
        className="glass-card animate-slide-up"
        sx={{
          position: "relative",
          transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
          borderLeft: "4px solid var(--accent-purple)",
          overflow: "visible",
          "&:hover": { 
            boxShadow: "0 8px 30px rgba(139, 92, 246, 0.15)", 
            transform: "translateY(-4px)",
            borderColor: "rgba(139, 92, 246, 0.6)",
            borderLeft: "4px solid var(--accent-blue)",
          },
          "& .hover-actions": { opacity: 0, transition: "opacity 0.2s ease-in-out" },
          "&:hover .hover-actions": { opacity: 1 },
        }}
      >
        <CardActionArea component={Link} to={`/article/${article.id}`} sx={{ borderRadius: "12px", height: "100%", display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "flex-start" }}>
          <CardContent sx={{ pb: 1, width: "100%", pt: 2.5, px: 2.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, pr: 6, lineHeight: 1.3, mb: 1, color: "var(--text-primary)" }}>
              {article.title}
              {article.source === "obsidian" && (
                <Tooltip title="Synced from Obsidian" arrow>
                  <DiamondOutlinedIcon sx={{ fontSize: 18, color: "#8b5cf6", ml: 1, verticalAlign: "middle" }} />
                </Tooltip>
              )}
            </Typography>
            {article.summary && (
              <Typography variant="body2" color="text.secondary" sx={{
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
                mb: 1.5,
                lineHeight: 1.6
              }}>
                {article.summary}
              </Typography>
            )}
          </CardContent>
          
          <Box sx={{ px: 2.5, pb: 1.5, display: "flex", gap: 0.75, flexWrap: "wrap", mt: "auto", width: "100%" }}>
            {article.topics.slice(0, 4).map((t, i) => (
              <Chip
                key={t}
                label={t}
                size="small"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate("/library?topic=" + encodeURIComponent(t)); }}
                sx={{ 
                  fontSize: "0.7rem", 
                  fontWeight: 600,
                  bgcolor: i % 2 === 0 ? "rgba(99, 102, 241, 0.1)" : "rgba(139, 92, 246, 0.1)",
                  color: i % 2 === 0 ? "#818cf8" : "#a78bfa",
                  border: "none",
                  cursor: "pointer",
                  "&:hover": { bgcolor: i % 2 === 0 ? "rgba(99, 102, 241, 0.2)" : "rgba(139, 92, 246, 0.2)" }
                }}
              />
            ))}
          </Box>

          <Box sx={{ px: 2.5, pt: 0.5, pb: 2, display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
            <Typography variant="caption" sx={{ color: "text.disabled", fontWeight: 500 }}>
              {new Date(article.updated_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
            </Typography>
            
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {deck && deck.total > 0 && (
                <Box sx={{ display: "flex", gap: 0.5 }}>
                  {deck.due_now > 0 ? (
                    <Chip size="small" label={`${deck.due_now} Due`} sx={{ height: 20, fontSize: "0.65rem", fontWeight: 700, bgcolor: "rgba(245,158,11,0.15)", color: "#f59e0b", border: "1px solid rgba(245,158,11,0.3)" }} />
                  ) : deck.new > 0 ? (
                    <Chip size="small" label={`${deck.new} New`} sx={{ height: 20, fontSize: "0.65rem", fontWeight: 700, bgcolor: "rgba(59,130,246,0.15)", color: "#60a5fa", border: "1px solid rgba(59,130,246,0.3)" }} />
                  ) : null}
                </Box>
              )}

              {/* Study Action (faded in or normal button context) */}
              {deck && deck.total > 0 ? (
                <Button
                  variant="outlined"
                  size="small"
                  onClick={handleStudy}
                  startIcon={<PlayArrowRoundedIcon />}
                  sx={{ 
                    borderRadius: "8px", 
                    py: 0.25, 
                    px: 1.5,
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    borderColor: "var(--accent-purple)",
                    color: "var(--accent-purple)",
                    "&:hover": {
                      background: "var(--gradient-primary)",
                      color: "#fff",
                      borderColor: "transparent"
                    }
                  }}
                >
                  Study
                </Button>
              ) : (
                <Button
                  variant="outlined"
                  size="small"
                  onClick={handleGenerate}
                  disabled={generating}
                  startIcon={generating ? <CircularProgress size={12} color="inherit" /> : <AutoAwesomeOutlinedIcon sx={{ fontSize: "0.75rem" }} />}
                  sx={{ 
                    borderRadius: "8px", 
                    py: 0.25, 
                    px: 1.5,
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    borderColor: "var(--border)",
                    color: "text.secondary",
                    "&:hover": {
                      borderColor: "var(--accent-purple)",
                      color: "var(--accent-purple)"
                    }
                  }}
                >
                  {generating ? "Generating..." : "Cards"}
                </Button>
              )}
            </Box>
          </Box>
        </CardActionArea>
        
        {/* Top-Right Delete Action (revealed on hover) */}
        <Box 
          className="hover-actions" 
          sx={{ 
            zIndex: 11, 
            position: "absolute", 
            top: 10, 
            right: 10, 
            p: 0, 
            bgcolor: "var(--bg-card)", 
            borderRadius: "8px", 
            boxShadow: "0 4px 12px rgba(0,0,0,0.3)", 
            border: "1px solid var(--border)" 
          }}
        >
          <IconButton
            size="small"
            onClick={(e) => { e.stopPropagation(); e.preventDefault(); setConfirmOpen(true); }}
            sx={{ color: "text.secondary", "&:hover": { color: "error.main", bgcolor: "rgba(239,68,68,0.1)" } }}
          >
            <DeleteOutlinedIcon fontSize="small" />
          </IconButton>
        </Box>
      </Card>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} slotProps={{ paper: { className: "glass-card", sx: { borderRadius: "20px" } } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Article?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">This will permanently delete &quot;{article.title}&quot; from your library and knowledge graph.</Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button onClick={() => setConfirmOpen(false)} sx={{ color: "text.secondary", fontWeight: 700 }}>Cancel</Button>
          <Button onClick={handleDelete} color="error" variant="contained" sx={{ background: "var(--gradient-warning)", borderRadius: "10px", fontWeight: 700 }}>Delete</Button>
        </DialogActions>
      </Dialog>

      <StudySessionModal
        open={studyOpen}
        onClose={() => setStudyOpen(false)}
        articleId={article.id}
      />
    </>
  );
}
