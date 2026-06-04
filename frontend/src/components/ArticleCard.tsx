import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import CardActions from "@mui/material/CardActions";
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
import BookmarkBorderOutlinedIcon from "@mui/icons-material/BookmarkBorderOutlined";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import DiamondOutlinedIcon from "@mui/icons-material/DiamondOutlined";
import Tooltip from "@mui/material/Tooltip";
import { api, type ArticleListItem } from "../api/client";

export default function ArticleCard({ article, bookmarked: initialBookmarked, onBookmarkToggle, onDelete }: { article: ArticleListItem; bookmarked?: boolean; onBookmarkToggle?: (id: string, bookmarked: boolean) => void; onDelete?: (id: string) => void }) {
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [bookmarked, setBookmarked] = useState(initialBookmarked ?? false);

  async function handleDelete() {
    setConfirmOpen(false);
    try {
      await api.deleteArticle(article.id);
      if (onDelete) {
        onDelete(article.id);
      } else {
        navigate("/");
      }
    } catch {
      // Deletion failed — stay on page
    }
  }

  async function handleToggleBookmark(e: React.MouseEvent) {
    e.stopPropagation();
    const res = await api.toggleBookmark(article.id);
    setBookmarked(res.bookmarked);
    onBookmarkToggle?.(article.id, res.bookmarked);
  }

  return (
    <>
      <Card
        className="glass-card"
        sx={{
          position: "relative",
          transition: "all 0.2s ease-in-out",
          borderLeft: "3px solid var(--accent-purple)",
          overflow: "visible",
          "&:hover": { 
            boxShadow: "0 8px 24px rgba(139, 92, 246, 0.15)", 
            transform: "translateY(-2px)",
            borderColor: "rgba(139, 92, 246, 0.4)",
            borderLeft: "3px solid var(--accent-blue)",
          },
          "& .hover-actions": { opacity: 0, transition: "opacity 0.2s" },
          "&:hover .hover-actions": { opacity: 1 },
        }}
      >
        <CardActionArea component={Link} to={`/article/${article.id}`} sx={{ borderRadius: "12px", height: "100%", display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "flex-start" }}>
          <CardContent sx={{ pb: 1, width: "100%" }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, pr: 6, lineHeight: 1.3, mb: 1, color: "var(--text-primary)" }}>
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
                mb: 1
              }}>
                {article.summary}
              </Typography>
            )}
          </CardContent>
          <Box sx={{ px: 2, pb: 1, display: "flex", gap: 0.75, flexWrap: "wrap", mt: "auto" }}>
            {article.topics.slice(0, 4).map((t, i) => (
              <Chip
                key={t}
                label={t}
                size="small"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate("/search?topic=" + encodeURIComponent(t)); }}
                sx={{ 
                  fontSize: "0.7rem", 
                  fontWeight: 600,
                  bgcolor: i % 2 === 0 ? "rgba(99, 102, 241, 0.1)" : "rgba(139, 92, 246, 0.1)",
                  color: i % 2 === 0 ? "#818cf8" : "#a78bfa",
                  border: "none"
                }}
              />
            ))}
          </Box>
          <Box sx={{ px: 2, pt: 0.5, pb: 1.5 }}>
            <Typography variant="caption" sx={{ color: "var(--text-disabled)" }}>
              {new Date(article.updated_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
            </Typography>
          </Box>
        </CardActionArea>
        <CardActions className="hover-actions" sx={{ position: "absolute", top: 8, right: 8, p: 0, bgcolor: "var(--bg-card)", borderRadius: "8px", boxShadow: "0 2px 8px rgba(0,0,0,0.2)", border: "1px solid var(--border)" }}>
          <IconButton
            size="small"
            onClick={handleToggleBookmark}
            sx={{ "&:hover": { color: "warning.main" }, ...(bookmarked ? { color: "warning.main" } : { color: "text.secondary" }) }}
          >
            {bookmarked ? <BookmarkIcon fontSize="small" /> : <BookmarkBorderOutlinedIcon fontSize="small" />}
          </IconButton>
          <IconButton
            size="small"
            onClick={(e) => { e.stopPropagation(); setConfirmOpen(true); }}
            sx={{ color: "text.secondary", "&:hover": { color: "error.main" } }}
          >
            <DeleteOutlinedIcon fontSize="small" />
          </IconButton>
        </CardActions>
      </Card>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} slotProps={{ paper: { className: "glass-card" } }}>
        <DialogTitle>Delete Article?</DialogTitle>
        <DialogContent>
          <Typography>This will permanently delete &quot;{article.title}&quot;.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)} sx={{ color: "text.secondary" }}>Cancel</Button>
          <Button onClick={handleDelete} color="error" variant="contained" sx={{ background: "var(--gradient-warning)" }}>Delete</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
