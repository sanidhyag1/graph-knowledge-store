import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSnackbar } from "notistack";
import Fuse from "fuse.js";
import { api, type Article, type QuizType } from "../api/client";
import MarkdownPreview from "./MarkdownPreview";
import RelatedArticles from "./RelatedArticles";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import CircularProgress from "@mui/material/CircularProgress";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import CheckOutlinedIcon from "@mui/icons-material/CheckOutlined";
import QuizOutlinedIcon from "@mui/icons-material/QuizOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import CheckBoxOutlinedIcon from "@mui/icons-material/CheckBoxOutlined";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import StyleOutlinedIcon from "@mui/icons-material/StyleOutlined";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import BookmarkOutlinedIcon from "@mui/icons-material/BookmarkOutlined";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import DiamondOutlinedIcon from "@mui/icons-material/DiamondOutlined";
import Tooltip from "@mui/material/Tooltip";
import Divider from "@mui/material/Divider";

const ACTIVE_QUIZ_KEY = "active-quiz-id";

const QUIZ_TYPES: { value: QuizType; label: string; icon: React.ReactNode }[] = [
  { value: "mcq", label: "Multiple Choice", icon: <CheckBoxOutlinedIcon fontSize="small" /> },
  { value: "short_answer", label: "Short Answer", icon: <EditNoteOutlinedIcon fontSize="small" /> },
  { value: "flashcard", label: "Flashcards", icon: <StyleOutlinedIcon fontSize="small" /> },
];

export default function ArticleView() {
  const { id } = useParams() as { id: string };
  const navigate = useNavigate();
  const [article, setArticle] = useState<Article | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [quizAnchor, setQuizAnchor] = useState<null | HTMLElement>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [tagType, setTagType] = useState<"topic" | "keyword">("topic");
  const [showTagInput, setShowTagInput] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [allTopics, setAllTopics] = useState<string[]>([]);
  const [allKeywords, setAllKeywords] = useState<string[]>([]);
  const [bookmarked, setBookmarked] = useState(false);
  const tagInputRef = useRef<HTMLInputElement>(null);
  const tagContainerRef = useRef<HTMLDivElement>(null);
  const { enqueueSnackbar } = useSnackbar();

  useEffect(() => {
    api.getArticle(id).then(setArticle).catch(() => navigate("/"));
  }, [id, navigate]);

  useEffect(() => {
    api.getBookmarkIds().then((res) => {
      setBookmarked(res.ids.includes(id));
    });
  }, [id]);

  useEffect(() => {
    if (article) {
      document.title = article.title;
    }
    return () => {
      document.title = "Knowledge Store";
    };
  }, [article]);

  useEffect(() => {
    api.getArticlesIndex().then((data) => {
      const topicSet = new Set<string>();
      const keywordSet = new Set<string>();
      for (const a of data.articles) {
        for (const t of a.topics) topicSet.add(t);
        for (const k of a.keywords) keywordSet.add(k);
      }
      setAllTopics(Array.from(topicSet).sort());
      setAllKeywords(Array.from(keywordSet).sort());
    });
  }, []);

  const availableSuggestions = useMemo(() => {
    const pool = tagType === "topic" ? allTopics : allKeywords;
    const current = article ? (tagType === "topic" ? article.topics : article.keywords) : [];
    const currentLower = new Set(current.map((s: string) => s.toLowerCase()));
    return pool.filter((s) => !currentLower.has(s.toLowerCase()));
  }, [tagType, allTopics, allKeywords, article]);

  const suggestions = useMemo(() => {
    if (!tagInput.trim()) return availableSuggestions.slice(0, 8);
    const fuse = new Fuse(availableSuggestions, { threshold: 0.4, ignoreLocation: true });
    return fuse.search(tagInput.trim(), { limit: 8 }).map((r) => r.item);
  }, [tagInput, availableSuggestions]);

  async function handleDelete() {
    setConfirmOpen(false);
    await api.deleteArticle(article!.id);
    navigate("/");
  }

  async function handleToggleBookmark() {
    if (!article) return;
    const res = await api.toggleBookmark(article.id);
    setBookmarked(res.bookmarked);
  }

  async function handleQuizTypeSelect(quizType: QuizType) {
    setQuizAnchor(null);
    if (!article) return;
    setQuizLoading(true);
    try {
      const res = await api.generateArticleQuiz(article.id, { quiz_type: quizType, num_questions: 10 });
      localStorage.setItem(ACTIVE_QUIZ_KEY, res.quiz_id);
      navigate("/quiz");
    } catch (err) {
      setQuizLoading(false);
    }
  }

  function handleCopyMarkdown() {
    if (!article) return;
    const md = `# ${article.title}\n\n${article.content}`;
    navigator.clipboard.writeText(md).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  async function handleAddTag(value?: string) {
    const tag = (value || tagInput).trim();
    if (!article || !tag) return;
    try {
      const key = tagType === "topic" ? "add_topics" : "add_keywords";
      const updated = await api.updateArticleTags(article.id, { [key]: [tag] });
      setArticle(updated);
      setTagInput("");
      setShowSuggestions(false);
    } catch {
      enqueueSnackbar("Failed to add tag", { variant: "error" });
    }
  }

  async function handleRemoveTag(tag: string, type: "topic" | "keyword") {
    if (!article) return;
    try {
      const key = type === "topic" ? "remove_topics" : "remove_keywords";
      const updated = await api.updateArticleTags(article.id, { [key]: [tag] });
      setArticle(updated);
    } catch {
      enqueueSnackbar("Failed to remove tag", { variant: "error" });
    }
  }

  if (!article) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress sx={{ color: "var(--accent-purple)" }} />
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 1200, mx: "auto", display: "flex", gap: 4, flexDirection: { xs: "column", lg: "row" }, alignItems: "flex-start" }}>
      <Box sx={{ flex: 1, minWidth: 0, width: "100%" }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 3 }}>
          <Box>
            <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, lineHeight: 1.2, color: "text.primary" }}>
              {article.title}
              {article.source === "obsidian" && (
                <Tooltip title="Synced from Obsidian" arrow>
                  <Chip label="Obsidian" size="small" icon={<DiamondOutlinedIcon />} sx={{ ml: 2, verticalAlign: "middle", bgcolor: "rgba(139,92,246,0.15)", color: "#a78bfa", fontWeight: 700, border: "1px solid rgba(139,92,246,0.3)" }} />
                </Tooltip>
              )}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
              Created {new Date(article.created_at).toLocaleDateString()} · Updated {new Date(article.updated_at).toLocaleDateString()}
            </Typography>
          </Box>
          <Box sx={{ display: "flex", gap: 1, flexShrink: 0, flexWrap: "wrap", justifyContent: "flex-end", maxWidth: 400 }}>
            <Tooltip title={bookmarked ? "Saved" : "Bookmark"}>
              <IconButton
                onClick={handleToggleBookmark}
                sx={{ 
                  bgcolor: bookmarked ? "rgba(245,158,11,0.15)" : "rgba(255,255,255,0.05)",
                  color: bookmarked ? "#fcd34d" : "text.secondary",
                  border: "1px solid",
                  borderColor: bookmarked ? "rgba(245,158,11,0.3)" : "var(--border)",
                  "&:hover": { bgcolor: bookmarked ? "rgba(245,158,11,0.25)" : "rgba(255,255,255,0.1)" }
                }}
              >
                {bookmarked ? <BookmarkIcon /> : <BookmarkOutlinedIcon />}
              </IconButton>
            </Tooltip>
            <Tooltip title="Study">
              <IconButton
                onClick={() => navigate(`/study?article=${article.id}`)}
                sx={{ bgcolor: "rgba(255,255,255,0.05)", border: "1px solid var(--border)", "&:hover": { bgcolor: "rgba(255,255,255,0.1)", color: "var(--accent-blue)", borderColor: "var(--accent-blue)" } }}
              >
                <SchoolOutlinedIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Quiz">
              <IconButton
                onClick={(e) => setQuizAnchor(e.currentTarget)}
                disabled={quizLoading}
                sx={{ bgcolor: "rgba(255,255,255,0.05)", border: "1px solid var(--border)", "&:hover": { bgcolor: "rgba(255,255,255,0.1)", color: "var(--accent-purple)", borderColor: "var(--accent-purple)" } }}
              >
                {quizLoading ? <CircularProgress size={20} color="inherit" /> : <QuizOutlinedIcon />}
              </IconButton>
            </Tooltip>
            <Menu
              anchorEl={quizAnchor}
              open={Boolean(quizAnchor)}
              onClose={() => setQuizAnchor(null)}
              slotProps={{ paper: { sx: { bgcolor: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "12px", backgroundImage: "none" } } }}
            >
              {QUIZ_TYPES.map((qt) => (
                <MenuItem key={qt.value} onClick={() => handleQuizTypeSelect(qt.value)}>
                  <ListItemIcon sx={{ color: "text.primary" }}>{qt.icon}</ListItemIcon>
                  <ListItemText sx={{ fontWeight: 500 }}>{qt.label}</ListItemText>
                </MenuItem>
              ))}
            </Menu>
            <Tooltip title={copied ? "Copied" : "Copy Markdown"}>
              <IconButton
                onClick={handleCopyMarkdown}
                sx={{ bgcolor: "rgba(255,255,255,0.05)", border: "1px solid var(--border)", "&:hover": { bgcolor: "rgba(255,255,255,0.1)" }, color: copied ? "#4ade80" : "inherit" }}
              >
                {copied ? <CheckOutlinedIcon /> : <ContentCopyOutlinedIcon />}
              </IconButton>
            </Tooltip>
            {article.source !== "obsidian" && (
              <Tooltip title="Edit">
                <IconButton
                  onClick={() => navigate(`/editor/${article.id}`)}
                  sx={{ bgcolor: "rgba(255,255,255,0.05)", border: "1px solid var(--border)", "&:hover": { bgcolor: "rgba(255,255,255,0.1)" } }}
                >
                  <EditOutlinedIcon />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title="Delete">
              <IconButton
                onClick={() => setConfirmOpen(true)}
                sx={{ bgcolor: "rgba(239,68,68,0.1)", color: "#f87171", border: "1px solid rgba(239,68,68,0.3)", "&:hover": { bgcolor: "rgba(239,68,68,0.2)" } }}
              >
                <DeleteOutlineIcon />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        <Box sx={{ mb: 4 }}>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
            {article.topics.map((t: string) => (
              <Chip
                key={t}
                label={t}
                size="small"
                clickable
                onClick={() => navigate("/?topic=" + encodeURIComponent(t))}
                onDelete={() => handleRemoveTag(t, "topic")}
                sx={{ bgcolor: "rgba(99,102,241,0.15)", color: "#818cf8", fontWeight: 600, border: "none", "& .MuiChip-deleteIcon": { color: "#818cf8" } }}
              />
            ))}
            {article.keywords.map((k: string) => (
              <Chip
                key={k}
                label={k}
                size="small"
                clickable
                onClick={() => navigate("/?keyword=" + encodeURIComponent(k))}
                onDelete={() => handleRemoveTag(k, "keyword")}
                sx={{ bgcolor: "rgba(255,255,255,0.05)", color: "text.secondary", fontWeight: 600, border: "1px solid var(--border)", "& .MuiChip-deleteIcon": { color: "text.disabled" } }}
              />
            ))}
            {showTagInput ? (
              <Box ref={tagContainerRef} sx={{ display: "flex", alignItems: "center", gap: 0.5, position: "relative" }}>
                <Box
                  component="select"
                  value={tagType}
                  onChange={(e) => { setTagType(e.target.value as "topic" | "keyword"); setTagInput(""); }}
                  style={{
                    fontSize: 12, padding: "4px 8px", borderRadius: 8,
                    border: "1px solid var(--border)", background: "rgba(0,0,0,0.5)",
                    outline: "none", cursor: "pointer", color: "white",
                  }}
                >
                  <option value="topic">Topic</option>
                  <option value="keyword">Keyword</option>
                </Box>
                <Box sx={{ position: "relative" }}>
                  <Box
                    component="input"
                    ref={tagInputRef}
                    value={tagInput}
                    onChange={(e) => { setTagInput(e.target.value); setShowSuggestions(true); }}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    onKeyDown={(e: React.KeyboardEvent) => {
                      if (e.key === "Enter") handleAddTag();
                      if (e.key === "Escape") { setShowTagInput(false); setTagInput(""); }
                    }}
                    placeholder="Type..."
                    autoFocus
                    style={{
                      fontSize: 12, padding: "4px 8px", borderRadius: 8,
                      border: "1px solid var(--border)", outline: "none", width: 120,
                      background: "rgba(0,0,0,0.5)", color: "white"
                    }}
                  />
                  {showSuggestions && suggestions.length > 0 && (
                    <Paper
                      className="glass-card"
                      elevation={8}
                      sx={{
                        position: "absolute", zIndex: 20, top: "100%", mt: 1,
                        width: 200, overflow: "hidden", borderRadius: "12px",
                        maxHeight: 200, overflowY: "auto",
                      }}
                    >
                      {suggestions.map((s) => (
                        <Box
                          key={s}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => { setTagInput(""); handleAddTag(s); }}
                          sx={{
                            px: 2, py: 1.5, cursor: "pointer", fontSize: 13,
                            borderBottom: "1px solid var(--border)",
                            "&:hover": { bgcolor: "rgba(255,255,255,0.05)" },
                            "&:last-child": { borderBottom: "none" }
                          }}
                        >
                          {s}
                        </Box>
                      ))}
                    </Paper>
                  )}
                </Box>
                <IconButton size="small" onClick={() => handleAddTag()} disabled={!tagInput.trim()} sx={{ color: "var(--accent-purple)", bgcolor: "rgba(139,92,246,0.1)" }}>
                  <AddOutlinedIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" onClick={() => { setShowTagInput(false); setTagInput(""); }}>
                  <CloseOutlinedIcon fontSize="small" />
                </IconButton>
              </Box>
            ) : (
              <Chip
                label="Add Tag"
                size="small"
                variant="outlined"
                icon={<AddOutlinedIcon />}
                onClick={() => { setShowTagInput(true); setTimeout(() => tagInputRef.current?.focus(), 50); }}
                sx={{ borderStyle: "dashed", borderColor: "text.disabled", color: "text.secondary", fontWeight: 600, "&:hover": { borderColor: "text.primary", color: "text.primary" } }}
              />
            )}
          </Box>
        </Box>

        <Paper className="glass-panel" sx={{ p: { xs: 3, md: 5 }, borderRadius: "24px", mb: 4 }}>
          <Box sx={{ 
            "& h1, & h2, & h3, & h4, & h5, & h6": { color: "text.primary", fontWeight: 700, mt: 4, mb: 2 },
            "& h1": { fontSize: "2rem", borderBottom: "1px solid var(--border)", pb: 1 },
            "& h2": { fontSize: "1.5rem" },
            "& h3": { fontSize: "1.25rem" },
            "& p, & li": { color: "text.secondary", lineHeight: 1.8, fontSize: "1.05rem" },
            "& p": { mb: 2 },
            "& a": { color: "var(--accent-blue)", textDecoration: "none", "&:hover": { textDecoration: "underline" } },
            "& blockquote": { borderLeft: "4px solid var(--accent-purple)", pl: 2, ml: 0, py: 0.5, bgcolor: "rgba(139,92,246,0.05)", borderRadius: "0 8px 8px 0" },
            "& code": { bgcolor: "rgba(0,0,0,0.3)", px: 1, py: 0.2, borderRadius: "6px", fontFamily: "monospace", fontSize: "0.9em", color: "#f472b6" },
            "& pre": { bgcolor: "rgba(0,0,0,0.5)", p: 3, borderRadius: "12px", overflowX: "auto", border: "1px solid var(--border)", "& code": { bgcolor: "transparent", p: 0, color: "inherit" } },
            "& img": { maxWidth: "100%", borderRadius: "12px", my: 2 }
          }}>
            <MarkdownPreview content={article.content} />
          </Box>
        </Paper>
      </Box>

      {/* Right Sidebar */}
      <Box sx={{ width: { xs: "100%", lg: 320 }, flexShrink: 0, position: { lg: "sticky" }, top: { lg: 88 } }}>
        <Paper className="glass-panel" sx={{ borderRadius: "24px", p: 3, mb: 4 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Related Articles</Typography>
          <Divider sx={{ mb: 2, borderColor: "var(--border)" }} />
          <RelatedArticles articleId={article.id} />
        </Paper>
      </Box>

      <Dialog 
        open={confirmOpen} 
        onClose={() => setConfirmOpen(false)}
        slotProps={{ paper: { sx: { borderRadius: "24px", bgcolor: "var(--bg-card)", backgroundImage: "none", border: "1px solid var(--border)" } } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Article?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            {article.source === "obsidian"
              ? `This will remove "${article.title}" from the app. The original file in your Obsidian vault will not be affected.`
              : `This will permanently delete "${article.title}".`}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setConfirmOpen(false)} sx={{ borderRadius: "12px", color: "text.secondary" }}>Cancel</Button>
          <Button onClick={handleDelete} color="error" variant="contained" sx={{ borderRadius: "12px", px: 3 }}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
