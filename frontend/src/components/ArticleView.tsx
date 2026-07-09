import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSnackbar } from "notistack";
import Fuse from "fuse.js";
import { api, type Article, type QuizType, type DeckInfo, type QuizResponse } from "../api/client";
import MarkdownPreview from "./MarkdownPreview";
import StudySessionModal from "./StudySessionModal";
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
import Checkbox from "@mui/material/Checkbox";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import QuizOutlinedIcon from "@mui/icons-material/QuizOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import CheckBoxOutlinedIcon from "@mui/icons-material/CheckBoxOutlined";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import StyleOutlinedIcon from "@mui/icons-material/StyleOutlined";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import DiamondOutlinedIcon from "@mui/icons-material/DiamondOutlined";
import Tooltip from "@mui/material/Tooltip";
import Divider from "@mui/material/Divider";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";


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
  const [moreAnchor, setMoreAnchor] = useState<null | HTMLElement>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [tagType, setTagType] = useState<"topic" | "keyword">("topic");
  const [showTagInput, setShowTagInput] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [allTopics, setAllTopics] = useState<string[]>([]);
  const [allKeywords, setAllKeywords] = useState<string[]>([]);
  const [deck, setDeck] = useState<DeckInfo | null>(null);
  const [studyOpen, setStudyOpen] = useState(false);
  const [generatingCards, setGeneratingCards] = useState(false);
  const [articleQuiz, setArticleQuiz] = useState<QuizResponse | null>(null);
  const [articleQuizLoading, setArticleQuizLoading] = useState(false);
  const [includeRelated, setIncludeRelated] = useState(false);

  const loadArticleQuiz = useCallback(async () => {
    setArticleQuizLoading(true);
    try {
      const q = await api.getArticleQuiz(id);
      setArticleQuiz(q);
    } catch {}
    setArticleQuizLoading(false);
  }, [id]);

  useEffect(() => {
    loadArticleQuiz();
  }, [loadArticleQuiz]);

  useEffect(() => {
    if (!articleQuiz || articleQuiz.status !== "generating") return;

    const interval = setInterval(async () => {
      try {
        const q = await api.getArticleQuiz(id);
        if (q) {
          setArticleQuiz(q);
          if (q.status !== "generating") {
            clearInterval(interval);
          }
        }
      } catch {
        clearInterval(interval);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [articleQuiz, id]);

  const tagInputRef = useRef<HTMLInputElement>(null);
  const tagContainerRef = useRef<HTMLDivElement>(null);
  const { enqueueSnackbar } = useSnackbar();

  useEffect(() => {
    api.getArticle(id).then(setArticle).catch(() => navigate("/"));
  }, [id, navigate]);

  useEffect(() => {
    api.getDecksCached().then(decks => {
      const myDeck = decks.find(d => d.article_id === id);
      if (myDeck) setDeck(myDeck);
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

  async function handleRegenerateCards() {
    if (!article) return;
    setGeneratingCards(true);
    try {
      await api.generateFlashcards(article.id);
      enqueueSnackbar("Regenerating flashcards... Check back in a minute!", { variant: "info" });
    } catch {
      enqueueSnackbar("Failed to start generation", { variant: "error" });
    }
    setGeneratingCards(false);
  }

  async function handleQuizTypeSelect(quizType: QuizType) {
    setQuizAnchor(null);
    if (!article) return;
    setQuizLoading(true);
    try {
      await api.generateArticleQuiz(article.id, { quiz_type: quizType, num_questions: 10, include_related: includeRelated });
      enqueueSnackbar("Quiz generation queued...", { variant: "info" });
      await loadArticleQuiz();
    } catch (err) {
      enqueueSnackbar("Failed to start quiz generation", { variant: "error" });
    } finally {
      setQuizLoading(false);
    }
  }

  function handleTakeQuiz() {
    if (!articleQuiz) return;
    localStorage.setItem(ACTIVE_QUIZ_KEY, articleQuiz.quiz_id);
    navigate("/quiz");
  }

  function handleCopyMarkdown() {
    if (!article) return;
    const md = `# ${article.title}\n\n${article.content}`;
    navigator.clipboard.writeText(md).then(() => {
      enqueueSnackbar("Markdown copied to clipboard", { variant: "success" });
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
          <Box sx={{ display: "flex", gap: 1, flexShrink: 0, alignItems: "center", flexWrap: "nowrap" }}>
            <Box sx={{ position: "relative" }}>
              <Button
                variant="contained"
                startIcon={<SchoolOutlinedIcon />}
                onClick={() => setStudyOpen(true)}
                sx={{ 
                  borderRadius: "12px", 
                  px: 3, 
                  py: 1, 
                  height: 40,
                  background: "var(--gradient-primary)",
                  boxShadow: "0 4px 16px rgba(139, 92, 246, 0.3)",
                  fontWeight: 700,
                  "&:hover": { transform: "translateY(-2px)", boxShadow: "0 6px 20px rgba(139, 92, 246, 0.4)" }
                }}
              >
                Study Flashcards
              </Button>
              {deck && deck.total > 0 && (
                <Typography variant="caption" sx={{ position: "absolute", top: "100%", left: 0, right: 0, textAlign: "center", mt: 0.5, color: "var(--text-disabled)", fontWeight: 600, letterSpacing: "0.05em", whiteSpace: "nowrap" }}>
                  {deck.due_now > 0 ? `${deck.due_now} DUE` : (deck.new > 0 ? `${deck.new} NEW` : `${deck.total} CARDS`)}
                </Typography>
              )}
            </Box>

            {/* Quiz Button */}
            <Box sx={{ position: "relative" }}>
              {!articleQuiz ? (
                <Button
                  variant="outlined"
                  startIcon={<QuizOutlinedIcon />}
                  onClick={(e) => setQuizAnchor(e.currentTarget)}
                  disabled={quizLoading || articleQuizLoading}
                  sx={{
                    borderRadius: "12px",
                    px: 3,
                    py: 1,
                    height: 40,
                    borderColor: "var(--border)",
                    color: "text.primary",
                    fontWeight: 700,
                    "&:hover": { borderColor: "var(--accent-purple)", color: "var(--accent-purple)", bgcolor: "rgba(139, 92, 246, 0.05)" }
                  }}
                >
                  {articleQuizLoading ? <CircularProgress size={16} color="inherit" /> : "Generate Quiz"}
                </Button>
              ) : articleQuiz.status === "generating" ? (
                <Button
                  variant="outlined"
                  disabled
                  startIcon={<CircularProgress size={16} sx={{ color: "var(--accent-purple)" }} />}
                  sx={{
                    borderRadius: "12px",
                    px: 3,
                    py: 1,
                    height: 40,
                    borderColor: "var(--border)",
                    color: "text.secondary",
                    fontWeight: 700,
                  }}
                >
                  Generating Quiz...
                </Button>
              ) : articleQuiz.status === "completed" ? (
                <Button
                  variant="contained"
                  startIcon={<QuizOutlinedIcon />}
                  onClick={handleTakeQuiz}
                  sx={{
                    borderRadius: "12px",
                    px: 3,
                    py: 1,
                    height: 40,
                    background: "var(--gradient-success)",
                    boxShadow: "0 4px 16px rgba(16, 185, 129, 0.2)",
                    fontWeight: 700,
                    "&:hover": { transform: "translateY(-2px)", boxShadow: "0 6px 20px rgba(16, 185, 129, 0.3)" }
                  }}
                >
                  Review Quiz
                </Button>
              ) : (
                <Button
                  variant="contained"
                  startIcon={<QuizOutlinedIcon />}
                  onClick={handleTakeQuiz}
                  sx={{
                    borderRadius: "12px",
                    px: 3,
                    py: 1,
                    height: 40,
                    background: "var(--gradient-primary)",
                    boxShadow: "0 4px 16px rgba(139, 92, 246, 0.3)",
                    fontWeight: 700,
                    "&:hover": { transform: "translateY(-2px)", boxShadow: "0 6px 20px rgba(139, 92, 246, 0.4)" }
                  }}
                >
                  Take Quiz
                </Button>
              )}
              {articleQuiz && articleQuiz.status === "completed" && articleQuiz.score !== null && articleQuiz.total !== null && (
                <Typography variant="caption" sx={{ position: "absolute", top: "100%", left: 0, right: 0, textAlign: "center", mt: 0.5, color: articleQuiz.score / articleQuiz.total >= 0.8 ? "var(--accent-success)" : "text.secondary", fontWeight: 700, letterSpacing: "0.05em", whiteSpace: "nowrap" }}>
                  SCORE: {articleQuiz.score}/{articleQuiz.total} ({Math.round(articleQuiz.score / articleQuiz.total * 100)}%)
                </Typography>
              )}
              {articleQuiz && articleQuiz.status === "ready" && (
                <Typography variant="caption" sx={{ position: "absolute", top: "100%", left: 0, right: 0, textAlign: "center", mt: 0.5, color: "var(--accent-purple)", fontWeight: 700, letterSpacing: "0.05em", whiteSpace: "nowrap" }}>
                  QUIZ READY
                </Typography>
              )}
            </Box>
            
            <Tooltip title="More Actions">
              <IconButton
                onClick={(e) => setMoreAnchor(e.currentTarget)}
                sx={{ bgcolor: "rgba(255,255,255,0.05)", border: "1px solid var(--border)", "&:hover": { bgcolor: "rgba(255,255,255,0.1)" } }}
              >
                <MoreVertIcon />
              </IconButton>
            </Tooltip>
            
            {/* Quiz Menu */}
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
              <Divider sx={{ borderColor: "var(--border)", my: 0.5 }} />
              <MenuItem
                disableRipple
                sx={{
                  "&:hover": { bgcolor: "transparent" },
                  cursor: "default",
                  py: 0.5,
                  px: 2,
                  display: "flex",
                  alignItems: "center",
                  gap: 1
                }}
              >
                <Checkbox
                  size="small"
                  checked={includeRelated}
                  onChange={(e) => setIncludeRelated(e.target.checked)}
                  sx={{
                    color: "var(--border)",
                    "&.Mui-checked": {
                      color: "var(--accent-purple)",
                    },
                    p: 0,
                  }}
                />
                <ListItemText
                  onClick={() => setIncludeRelated(!includeRelated)}
                  sx={{ cursor: "pointer", m: 0 }}
                >
                  <Typography
                    variant="body2"
                    sx={{ color: "text.secondary", fontWeight: 500, userSelect: "none" }}
                  >
                    Include related articles
                  </Typography>
                </ListItemText>
              </MenuItem>
            </Menu>

            {/* More Actions Menu */}
            <Menu
              anchorEl={moreAnchor}
              open={Boolean(moreAnchor)}
              onClose={() => setMoreAnchor(null)}
              slotProps={{ paper: { sx: { bgcolor: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "12px", backgroundImage: "none", minWidth: 200 } } }}
            >
              <MenuItem onClick={() => { setMoreAnchor(null); handleRegenerateCards(); }} disabled={generatingCards}>
                <ListItemIcon sx={{ color: "var(--accent-purple)" }}>
                  {generatingCards ? <CircularProgress size={20} color="inherit" /> : <AutoAwesomeOutlinedIcon fontSize="small" />}
                </ListItemIcon>
                <ListItemText sx={{ color: "var(--text-primary)" }}>{deck && deck.total > 0 ? "Regenerate Flashcards" : "Generate Flashcards"}</ListItemText>
              </MenuItem>
              <MenuItem onClick={() => { setMoreAnchor(null); handleCopyMarkdown(); }}>
                <ListItemIcon sx={{ color: "text.secondary" }}><ContentCopyOutlinedIcon fontSize="small" /></ListItemIcon>
                <ListItemText sx={{ color: "var(--text-primary)" }}>Copy Markdown</ListItemText>
              </MenuItem>
              {article.source !== "obsidian" && (
                <MenuItem onClick={() => { setMoreAnchor(null); navigate(`/editor/${article.id}`); }}>
                  <ListItemIcon sx={{ color: "text.secondary" }}><EditOutlinedIcon fontSize="small" /></ListItemIcon>
                  <ListItemText sx={{ color: "var(--text-primary)" }}>Edit</ListItemText>
                </MenuItem>
              )}
              {articleQuiz && (
                <MenuItem onClick={(e) => { setMoreAnchor(null); setQuizAnchor(e.currentTarget); }} disabled={quizLoading}>
                  <ListItemIcon sx={{ color: "var(--accent-purple)" }}>
                    <QuizOutlinedIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText sx={{ color: "var(--text-primary)" }}>Regenerate Quiz</ListItemText>
                </MenuItem>
              )}
              <Divider sx={{ borderColor: "var(--border)", my: 0.5 }} />
              <MenuItem onClick={() => { setMoreAnchor(null); setConfirmOpen(true); }}>
                <ListItemIcon><DeleteOutlineIcon fontSize="small" color="error" /></ListItemIcon>
                <ListItemText sx={{ color: "error.main", fontWeight: 600 }}>Delete</ListItemText>
              </MenuItem>
            </Menu>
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

      <StudySessionModal
        open={studyOpen}
        onClose={() => setStudyOpen(false)}
        articleId={article.id}
      />
    </Box>
  );
}
