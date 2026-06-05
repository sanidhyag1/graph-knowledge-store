import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Fuse from "fuse.js";
import { useSnackbar } from "notistack";
import {
  api,
  type QuizResponse,
  type QuizType,
  type QuizHistoryItem,
  type ArticleIndexItem,
} from "../api/client";
import QuizRunner, { type QuizAnswer } from "../components/QuizRunner";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import IconButton from "@mui/material/IconButton";
import Checkbox from "@mui/material/Checkbox";
import CircularProgress from "@mui/material/CircularProgress";
import LinearProgress from "@mui/material/LinearProgress";
import InputAdornment from "@mui/material/InputAdornment";
import Slider from "@mui/material/Slider";
import Alert from "@mui/material/Alert";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Tooltip from "@mui/material/Tooltip";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import QuizOutlinedIcon from "@mui/icons-material/QuizOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import DeleteSweepOutlinedIcon from "@mui/icons-material/DeleteSweepOutlined";
import DoneAllOutlinedIcon from "@mui/icons-material/DoneAllOutlined";
import Autocomplete from "@mui/material/Autocomplete";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import FormControlLabel from "@mui/material/FormControlLabel";
import ReplayOutlinedIcon from "@mui/icons-material/ReplayOutlined";

const POLL_INTERVAL_MS = 3000;
const ACTIVE_QUIZ_KEY = "active-quiz-id";

const QUIZ_TYPES: { value: QuizType; label: string; description: string }[] = [
  { value: "mcq", label: "Multiple Choice", description: "4 options, immediate feedback with explanations" },
  { value: "short_answer", label: "Short Answer", description: "Type your answer, compare with model answer" },
  { value: "flashcard", label: "Flashcards", description: "Flip to reveal, self-rate your recall" },
];

function ChipInput({
  label,
  available,
  selected,
  onChange,
}: {
  label: string;
  available: string[];
  selected: string[];
  onChange: (items: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const fuseRef = useRef<Fuse<string> | null>(null);

  useEffect(() => {
    fuseRef.current = new Fuse(available, { threshold: 0.4, ignoreLocation: true });
  }, [available]);

  function handleInput(value: string) {
    setQuery(value);
    setShowSuggestions(true);
    const lowerSelected = selected.map((s) => s.toLowerCase());
    if (!fuseRef.current || value.trim().length < 1) {
      setSuggestions(available.filter((a) => !lowerSelected.includes(a.toLowerCase())).slice(0, 8));
      return;
    }
    const matches = fuseRef.current.search(value.trim(), { limit: 8 }).map((r) => r.item);
    setSuggestions(matches.filter((m) => !lowerSelected.includes(m.toLowerCase())));
  }

  function select(item: string) {
    const lowerSelected = selected.map((s) => s.toLowerCase());
    if (!lowerSelected.includes(item.toLowerCase())) {
      onChange([...selected, item]);
    }
    setQuery("");
    setShowSuggestions(false);
    inputRef.current?.focus();
  }

  function remove(item: string) {
    onChange(selected.filter((s) => s !== item));
  }

  return (
    <Box>
      <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5, color: "text.primary" }}>
        {label}
        {selected.length > 0 && (
          <Typography component="span" variant="caption" sx={{ ml: 1, color: "text.secondary", fontWeight: 500 }}>
            ({selected.length} selected)
          </Typography>
        )}
      </Typography>

      {selected.length > 0 && (
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
          {selected.map((s) => (
            <Chip
              key={s}
              label={s}
              size="small"
              onDelete={() => remove(s)}
              sx={{ 
                fontWeight: 600,
                bgcolor: label === "Topics" ? "rgba(99,102,241,0.15)" : "rgba(139,92,246,0.15)", 
                color: label === "Topics" ? "#818cf8" : "#a78bfa",
                border: "none",
                "& .MuiChip-deleteIcon": { color: label === "Topics" ? "#818cf8" : "#a78bfa" }
              }}
            />
          ))}
        </Box>
      )}

      <Box sx={{ position: "relative" }}>
        <TextField
          inputRef={inputRef}
          fullWidth
          size="small"
          value={query}
          onChange={(e) => handleInput(e.target.value)}
          onFocus={() => { setShowSuggestions(true); handleInput(query); }}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
          placeholder={`Search ${label.toLowerCase()}...`}
          sx={{ "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "rgba(255,255,255,0.02)" } }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlinedIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
        {showSuggestions && suggestions.length > 0 && (
          <Paper
            className="glass-card"
            elevation={8}
            sx={{
              position: "absolute", zIndex: 20, top: "100%", mt: 1,
              width: "100%", overflow: "hidden", borderRadius: "12px",
              maxHeight: 240, overflowY: "auto",
            }}
          >
            {suggestions.map((s) => (
              <Box
                key={s}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => select(s)}
                sx={{
                  px: 2, py: 1.5, cursor: "pointer",
                  borderBottom: "1px solid var(--border)",
                  "&:last-child": { borderBottom: "none" },
                  "&:hover": { bgcolor: "rgba(255,255,255,0.05)" },
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 500 }}>{s}</Typography>
              </Box>
            ))}
          </Paper>
        )}
      </Box>
    </Box>
  );
}

function formatDate(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function QuizTypeLabel({ type }: { type: QuizType }) {
  const map: Record<QuizType, string> = { mcq: "Multiple Choice", short_answer: "Short Answer", flashcard: "Flashcards" };
  return <>{map[type]}</>;
}

function StepperHeader({ activeStep }: { activeStep: number }) {
  return (
    <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", mb: 4, gap: 1.5, flexWrap: "wrap" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Box sx={{ width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: activeStep === 0 ? "var(--accent-purple)" : "rgba(255,255,255,0.05)", color: "#fff", fontWeight: 700, fontSize: "0.85rem" }}>1</Box>
        <Typography variant="body2" sx={{ fontWeight: 700, color: activeStep === 0 ? "text.primary" : "text.secondary" }}>Configure</Typography>
      </Box>
      <Box sx={{ width: 40, height: 2, bgcolor: activeStep >= 1 ? "var(--accent-purple)" : "var(--border)" }} />
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Box sx={{ width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: activeStep === 1 ? "var(--accent-purple)" : (activeStep > 1 ? "rgba(52,211,153,0.15)" : "rgba(255,255,255,0.05)"), color: activeStep > 1 ? "#34D399" : "#fff", fontWeight: 700, fontSize: "0.85rem" }}>2</Box>
        <Typography variant="body2" sx={{ fontWeight: 700, color: activeStep === 1 ? "text.primary" : "text.secondary" }}>Take Quiz</Typography>
      </Box>
      <Box sx={{ width: 40, height: 2, bgcolor: activeStep >= 2 ? "var(--accent-purple)" : "var(--border)" }} />
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Box sx={{ width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: activeStep === 2 ? "var(--accent-purple)" : "rgba(255,255,255,0.05)", color: "#fff", fontWeight: 700, fontSize: "0.85rem" }}>3</Box>
        <Typography variant="body2" sx={{ fontWeight: 700, color: activeStep === 2 ? "text.primary" : "text.secondary" }}>Results</Typography>
      </Box>
    </Box>
  );
}

export default function QuizPage() {
  const [searchParams] = useSearchParams();
  const initialTopics = searchParams.get("topics")?.split(",").filter(Boolean) ||
    (searchParams.get("topic") ? [searchParams.get("topic")!] : []);
  const initialKeywords = searchParams.get("keywords")?.split(",").filter(Boolean) ||
    (searchParams.get("keyword") ? [searchParams.get("keyword")!] : []);

  const [tab, setTab] = useState(0);
  const [sourceType, setSourceType] = useState<"tags" | "articles">("tags");
  const [allArticles, setAllArticles] = useState<ArticleIndexItem[]>([]);
  const [selectedArticles, setSelectedArticles] = useState<ArticleIndexItem[]>([]);
  const [selectedTopics, setSelectedTopics] = useState<string[]>(initialTopics);
  const [selectedKeywords, setSelectedKeywords] = useState<string[]>(initialKeywords);
  const [quizType, setQuizType] = useState<QuizType>("mcq");
  const [numQuestions, setNumQuestions] = useState(5);
  const [quiz, setQuiz] = useState<QuizResponse | null>(null);
  const [error, setError] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [indexLoading, setIndexLoading] = useState(true);

  const [, setQuizId] = useState<string | null>(() => localStorage.getItem(ACTIVE_QUIZ_KEY));
  const [status, setStatus] = useState<string | null>(() => localStorage.getItem(ACTIVE_QUIZ_KEY) ? "generating" : null);
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { enqueueSnackbar } = useSnackbar();

  const [history, setHistory] = useState<QuizHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [reviewQuiz, setReviewQuiz] = useState<QuizResponse | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteTarget, setBulkDeleteTarget] = useState<"selected" | "all" | null>(null);

  const allSelected = history.length > 0 && selectedIds.size === history.length;

  useEffect(() => {
    api.getArticlesIndex().then((data) => {
      setAllArticles(data.articles);
      const topicSet = new Set<string>();
      const keywordSet = new Set<string>();
      for (const a of data.articles) {
        for (const t of a.topics) topicSet.add(t);
        for (const k of a.keywords) keywordSet.add(k);
      }
      setTopics(Array.from(topicSet).sort());
      setKeywords(Array.from(keywordSet).sort());
      setIndexLoading(false);
    });
  }, []);

  useEffect(() => {
    if (tab === 1) loadHistory();
  }, [tab]);

  function loadHistory() {
    setHistoryLoading(true);
    api.getQuizHistory().then((data) => {
      setHistory(data);
      setHistoryLoading(false);
    }).catch(() => setHistoryLoading(false));
  }

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const startPolling = useCallback((id: string) => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const res = await api.getQuizStatus(id);
        setStatus(res.status);
        setProgress(res.progress);
        setTotal(res.total);

        if (res.status === "ready") {
          stopPolling();
          localStorage.removeItem(ACTIVE_QUIZ_KEY);
          const fullQuiz = await api.getQuizResult(id);
          setQuiz(fullQuiz);
          setQuizId(null);
          setStatus(null);
          enqueueSnackbar("Your quiz is ready!", { variant: "success", autoHideDuration: 4000 });
        } else if (res.status === "failed") {
          stopPolling();
          localStorage.removeItem(ACTIVE_QUIZ_KEY);
          setError(res.error || "Quiz generation failed");
          setQuizId(null);
          setStatus(null);
        }
      } catch {
        stopPolling();
        localStorage.removeItem(ACTIVE_QUIZ_KEY);
        setError("Lost connection to quiz generator");
        setQuizId(null);
        setStatus(null);
      }
    }, POLL_INTERVAL_MS);
  }, [stopPolling, enqueueSnackbar]);

  useEffect(() => {
    const savedId = localStorage.getItem(ACTIVE_QUIZ_KEY);
    if (savedId) {
      startPolling(savedId);
    }
  }, [startPolling]);

  async function handleGenerate() {
    if (sourceType === "tags" && !selectedTopics.length && !selectedKeywords.length) {
      setError("Select at least one topic or keyword");
      return;
    }
    if (sourceType === "articles" && !selectedArticles.length) {
      setError("Select at least one article");
      return;
    }
    setError("");
    setQuiz(null);
    setQuizId(null);
    setStatus(null);
    setProgress(0);
    setTotal(0);
    setReviewQuiz(null);

    try {
      const res = await api.generateQuiz({
        topics: sourceType === "tags" ? selectedTopics : [],
        keywords: sourceType === "tags" ? selectedKeywords : [],
        article_ids: sourceType === "articles" ? selectedArticles.map(a => a.id) : [],
        quiz_type: quizType,
        num_questions: numQuestions,
      });
      setQuizId(res.quiz_id);
      setStatus(res.status);
      setProgress(0);
      setTotal(numQuestions);
      localStorage.setItem(ACTIVE_QUIZ_KEY, res.quiz_id);
      startPolling(res.quiz_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start quiz generation");
    }
  }

  async function handleWeakAreas() {
    setError("");
    setQuiz(null);
    setQuizId(null);
    setStatus(null);
    setProgress(0);
    setTotal(0);
    setReviewQuiz(null);

    try {
      const res = await api.generateWeakAreasQuiz("mcq", numQuestions);
      setQuizId(res.quiz_id);
      setStatus(res.status);
      setProgress(0);
      setTotal(numQuestions);
      localStorage.setItem(ACTIVE_QUIZ_KEY, res.quiz_id);
      startPolling(res.quiz_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start weak areas quiz");
    }
  }

  async function handleComplete(answers: QuizAnswer[], score: number) {
    if (!quiz) return;
    try {
      await api.submitQuiz(quiz.quiz_id, { answers, score, total: quiz.questions.length });
      enqueueSnackbar("Quiz results saved!", { variant: "success", autoHideDuration: 3000 });
    } catch {
      enqueueSnackbar("Failed to save quiz results", { variant: "error", autoHideDuration: 3000 });
    }
  }

  function handleRestart() {
    setQuiz(null);
    setQuizId(null);
    setStatus(null);
    setProgress(0);
    setTotal(0);
    setReviewQuiz(null);
    localStorage.removeItem(ACTIVE_QUIZ_KEY);
  }

  async function handleReview(item: QuizHistoryItem) {
    try {
      const data = await api.getQuiz(item.quiz_id);
      setReviewQuiz(data);
      setQuiz(null);
    } catch {
      enqueueSnackbar("Failed to load quiz", { variant: "error" });
    }
  }

  async function handleRetake(item: QuizHistoryItem, e: React.MouseEvent) {
    e.stopPropagation();
    try {
      const res = await api.retakeQuiz(item.quiz_id);
      setQuizId(res.quiz_id);
      setStatus(res.status);
      setProgress(0);
      setTotal(item.num_questions);
      localStorage.setItem(ACTIVE_QUIZ_KEY, res.quiz_id);
      startPolling(res.quiz_id);
      setTab(0);
    } catch {
      enqueueSnackbar("Failed to retake quiz", { variant: "error" });
    }
  }

  async function handleBulkDelete() {
    try {
      if (bulkDeleteTarget === "all") {
        const res = await api.deleteAllQuizzes();
        enqueueSnackbar(`Deleted ${res.deleted} quiz(zes)`, { variant: "success", autoHideDuration: 2000 });
      } else {
        const ids = Array.from(selectedIds);
        if (!ids.length) return;
        const res = await api.deleteQuizzesBatch(ids);
        enqueueSnackbar(`Deleted ${res.deleted} quiz(zes)`, { variant: "success", autoHideDuration: 2000 });
      }
      setSelectedIds(new Set());
      loadHistory();
    } catch {
      enqueueSnackbar("Failed to delete quizzes", { variant: "error" });
    }
    setBulkDeleteTarget(null);
  }

  const isGenerating = status === "generating" || status === "pending";

  if (quiz) {
    const filterLabel = [
      ...quiz.topics.map((t) => `topic: ${t}`),
      ...quiz.keywords.map((k) => `keyword: ${k}`),
    ].join(", ");
    return (
      <Box sx={{ maxWidth: 800, mx: "auto" }}>
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1, color: "text.primary" }}>
            {quiz.quiz_type === "mcq" ? "Multiple Choice" : quiz.quiz_type === "short_answer" ? "Short Answer" : "Flashcard"} Quiz
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Based on {quiz.article_count} articles — {filterLabel}
          </Typography>
          {quiz.source_articles && quiz.source_articles.length > 0 && (
            <Box sx={{ mt: 2, display: "flex", gap: 1, flexWrap: "wrap" }}>
              {quiz.source_articles.map((a) => (
                <Chip
                  key={a.id}
                  label={a.title}
                  size="small"
                  variant="outlined"
                  onClick={() => window.open(`/article/${a.id}`, "_blank")}
                  sx={{ cursor: "pointer", borderRadius: "8px" }}
                />
              ))}
            </Box>
          )}
        </Box>
        <QuizRunner quiz={quiz} onRestart={handleRestart} onComplete={handleComplete} />
      </Box>
    );
  }

  if (reviewQuiz) {
    return (
      <Box sx={{ maxWidth: 800, mx: "auto" }}>
        <StepperHeader activeStep={2} />
        <Box sx={{ mb: 4, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
              Quiz Review
            </Typography>
            <Typography variant="body1" color="text.secondary">
              {formatDate(reviewQuiz.completed_at || reviewQuiz.created_at)}
              {reviewQuiz.score !== null && reviewQuiz.score !== undefined && (
                <> — Score: {reviewQuiz.score}/{reviewQuiz.total}</>
              )}
            </Typography>
          </Box>
          <Button variant="outlined" onClick={() => setReviewQuiz(null)} sx={{ borderRadius: "12px" }}>Back to History</Button>
        </Box>
        <QuizRunner
          quiz={reviewQuiz}
          onRestart={() => setReviewQuiz(null)}
          readOnly
          onComplete={async () => {}}
        />
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 800, mx: "auto" }}>
      <StepperHeader activeStep={0} />
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
        <QuizOutlinedIcon sx={{ fontSize: 32, color: "var(--accent-purple)" }} />
        <Typography variant="h4" sx={{ fontWeight: 700 }}>Quiz Generator</Typography>
      </Box>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4, ml: 5.5 }}>
        Test your understanding with AI-generated questions from your articles
      </Typography>

      <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 4 }}>
        <Tabs 
          value={tab} 
          onChange={(_, v) => setTab(v)}
          sx={{ "& .MuiTab-root": { fontWeight: 600, fontSize: "1rem", textTransform: "none" } }}
        >
          <Tab icon={<QuizOutlinedIcon />} iconPosition="start" label="New Quiz" />
          <Tab icon={<HistoryOutlinedIcon />} iconPosition="start" label={`History${history.length ? ` (${history.length})` : ""}`} />
        </Tabs>
      </Box>

      {tab === 0 && (
        <>
          {isGenerating && (
            <Paper className="glass-card" sx={{ p: 5, borderRadius: "24px", mb: 4, textAlign: "center", border: "1px solid var(--accent-purple)" }}>
              <CircularProgress size={48} sx={{ mb: 3, color: "var(--accent-purple)" }} />
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                Generating your custom quiz...
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
                Question {progress} of {total} ready
              </Typography>
              <Box sx={{ width: "100%", maxWidth: 500, mx: "auto" }}>
                <LinearProgress
                  variant="determinate"
                  value={total > 0 ? (progress / total) * 100 : 0}
                  sx={{ borderRadius: 4, height: 10, bgcolor: "rgba(255,255,255,0.05)", "& .MuiLinearProgress-bar": { background: "var(--gradient-primary)" } }}
                />
              </Box>
              <Typography variant="caption" color="text.disabled" sx={{ display: "block", mt: 2, fontWeight: 500 }}>
                You can navigate away — generation continues in the background.
              </Typography>
            </Paper>
          )}

          <Paper className="glass-panel" sx={{ p: 4, borderRadius: "24px", mb: 4 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
              1. Select Source Material
            </Typography>
            <RadioGroup
              row
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as "tags" | "articles")}
              sx={{ mb: 3 }}
            >
              <FormControlLabel value="tags" control={<Radio />} label={<Typography variant="body1" sx={{ fontWeight: 500 }}>Topics & Keywords</Typography>} />
              <FormControlLabel value="articles" control={<Radio />} label={<Typography variant="body1" sx={{ fontWeight: 500 }}>Select Specific Articles</Typography>} sx={{ ml: 2 }} />
            </RadioGroup>

            {sourceType === "tags" && (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
                <ChipInput label="Topics" available={topics} selected={selectedTopics} onChange={setSelectedTopics} />
                <ChipInput label="Keywords" available={keywords} selected={selectedKeywords} onChange={setSelectedKeywords} />
                {!selectedTopics.length && !selectedKeywords.length && !indexLoading && (
                  <Typography variant="caption" sx={{ color: "warning.main", fontWeight: 500, display: "flex", alignItems: "center", gap: 0.5 }}>
                    <Alert severity="warning" sx={{ py: 0, bgcolor: "transparent", color: "inherit", ".MuiAlert-icon": { color: "inherit" } }}>
                      Select at least one topic or keyword to generate a quiz
                    </Alert>
                  </Typography>
                )}
              </Box>
            )}

            {sourceType === "articles" && (
              <Box>
                <Autocomplete
                  multiple
                  options={allArticles}
                  getOptionLabel={(option) => option.title}
                  value={selectedArticles}
                  onChange={(_, newValue) => setSelectedArticles(newValue)}
                  isOptionEqualToValue={(option, value) => option.id === value.id}
                  renderInput={(params) => (
                    <TextField {...params} placeholder="Search articles..." sx={{ "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "rgba(255,255,255,0.02)" } }} />
                  )}
                  sx={{ "& .MuiChip-root": { borderRadius: "8px", fontWeight: 600 } }}
                />
              </Box>
            )}
          </Paper>

          <Paper className="glass-panel" sx={{ p: 4, borderRadius: "24px", mb: 4 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
              2. Quiz Format
            </Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr 1fr" }, gap: 2 }}>
              {QUIZ_TYPES.map((qt) => (
                <Paper
                  key={qt.value}
                  variant="outlined"
                  onClick={() => setQuizType(qt.value)}
                  sx={{
                    p: 3, cursor: "pointer", borderRadius: "16px",
                    border: quizType === qt.value ? "2px solid var(--accent-purple)" : "1px solid var(--border)",
                    bgcolor: quizType === qt.value ? "rgba(139,92,246,0.1)" : "rgba(255,255,255,0.02)",
                    transition: "all 0.2s",
                    "&:hover": { borderColor: "primary.main", transform: "translateY(-2px)" },
                  }}
                >
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>{qt.label}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.5 }}>{qt.description}</Typography>
                </Paper>
              ))}
            </Box>
          </Paper>

          <Paper className="glass-panel" sx={{ p: 4, borderRadius: "24px", mb: 4 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
              3. Number of questions: {numQuestions}
            </Typography>
            <Box sx={{ px: 2 }}>
              <Slider
                value={numQuestions}
                onChange={(_, v) => setNumQuestions(v as number)}
                min={3} max={15} step={1}
                marks={[{ value: 3, label: "3" }, { value: 5, label: "5" }, { value: 10, label: "10" }, { value: 15, label: "15" }]}
                valueLabelDisplay="auto"
                sx={{ mt: 2, color: "var(--accent-blue)" }}
              />
            </Box>
          </Paper>

          {error && <Alert severity="error" sx={{ mb: 3, borderRadius: "12px" }}>{error}</Alert>}

          <Box sx={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
            <Button
              variant="contained"
              size="large"
              startIcon={isGenerating ? <CircularProgress size={18} color="inherit" /> : <QuizOutlinedIcon />}
              onClick={handleGenerate}
              disabled={isGenerating || (sourceType === "tags" && !selectedTopics.length && !selectedKeywords.length) || (sourceType === "articles" && !selectedArticles.length)}
              sx={{ flex: 1, minWidth: 250, py: 2, borderRadius: "16px", fontSize: "1.1rem", background: "var(--gradient-primary)", boxShadow: "0 8px 24px rgba(139,92,246,0.3)" }}
            >
              {isGenerating ? `Generating (${progress}/${total})...` : "Generate Quiz"}
            </Button>

            <Button
              variant="outlined"
              size="large"
              startIcon={isGenerating ? <CircularProgress size={18} /> : <SchoolOutlinedIcon />}
              onClick={handleWeakAreas}
              disabled={isGenerating}
              sx={{ flex: 1, minWidth: 250, py: 2, borderRadius: "16px", fontSize: "1.1rem", border: "2px solid var(--border)", "&:hover": { borderWidth: 2, borderColor: "var(--accent-purple)" } }}
            >
              {isGenerating ? "Generating..." : "Quiz Weak Areas"}
            </Button>
          </Box>
        </>
      )}

      {tab === 1 && (
        <Box>
          {historyLoading && <Box sx={{ textAlign: "center", py: 8 }}><CircularProgress color="primary" /></Box>}
          {!historyLoading && history.length === 0 && (
            <Paper className="glass-panel" sx={{ p: 6, textAlign: "center", borderRadius: "24px" }}>
              <HistoryOutlinedIcon sx={{ fontSize: 48, color: "text.disabled", mb: 2 }} />
              <Typography color="text.secondary" sx={{ fontSize: "1.1rem" }}>No quiz history yet. Generate your first quiz!</Typography>
            </Paper>
          )}
          {!historyLoading && history.length > 0 && (
            <>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 3, p: 2, borderRadius: "16px", bgcolor: "rgba(255,255,255,0.02)" }}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<DoneAllOutlinedIcon />}
                  onClick={() => {
                    if (allSelected) setSelectedIds(new Set());
                    else setSelectedIds(new Set(history.map((h) => h.quiz_id)));
                  }}
                  sx={{ borderRadius: "8px" }}
                >
                  {allSelected ? "Deselect All" : "Select All"}
                </Button>
                {selectedIds.size > 0 && (
                  <Button
                    size="small"
                    variant="contained"
                    color="error"
                    startIcon={<DeleteOutlinedIcon />}
                    onClick={() => handleBulkDelete()}
                    sx={{ borderRadius: "8px" }}
                  >
                    Delete ({selectedIds.size})
                  </Button>
                )}
                <Box sx={{ flex: 1 }} />
                <Tooltip title="Delete all quizzes">
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    startIcon={<DeleteSweepOutlinedIcon />}
                    onClick={() => handleBulkDelete()}
                    sx={{ borderRadius: "8px" }}
                  >
                    Delete All
                  </Button>
                </Tooltip>
              </Box>

              <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {history.map((item) => {
                  const checked = selectedIds.has(item.quiz_id);
                  return (
                    <Paper
                      key={item.quiz_id}
                      className="glass-card"
                      sx={{
                        p: 3, borderRadius: "16px",
                        border: checked ? "2px solid var(--accent-purple)" : "1px solid var(--border)",
                        bgcolor: checked ? "rgba(139,92,246,0.05)" : "transparent",
                        transition: "all 0.2s",
                        "&:hover": { borderColor: "primary.main", transform: "translateY(-2px)" },
                      }}
                    >
                      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2 }}>
                        <Checkbox
                          checked={checked}
                          onChange={() => {
                            setSelectedIds((prev) => {
                              const n = new Set(prev);
                              if (n.has(item.quiz_id)) n.delete(item.quiz_id);
                              else n.add(item.quiz_id);
                              return n;
                            });
                          }}
                          sx={{ mt: -0.5, p: 0.5 }}
                        />
                        <Box sx={{ flex: 1, cursor: "pointer" }} onClick={() => handleReview(item)}>
                          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                            <Box>
                              <Typography variant="h6" sx={{ fontWeight: 700, mb: 1, display: "flex", alignItems: "center", gap: 1 }}>
                                <QuizTypeLabel type={item.quiz_type} />
                                <Typography component="span" variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
                                  • {item.num_questions} Qs • {item.article_count} Articles
                                </Typography>
                              </Typography>
                              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1 }}>
                                {item.topics[0] === "weak-areas" ? (
                                  <Chip label="Weak Areas" size="small" sx={{ bgcolor: "rgba(245,158,11,0.15)", color: "#fbbf24", fontWeight: 600, border: "none" }} />
                                ) : (
                                  <>
                                    {item.topics.slice(0, 3).map((t) => (
                                      <Chip key={t} label={t} size="small" sx={{ bgcolor: "rgba(99,102,241,0.15)", color: "#818cf8", fontWeight: 600, border: "none" }} />
                                    ))}
                                    {item.topics.length > 3 && (
                                      <Chip label={`+${item.topics.length - 3}`} size="small" variant="outlined" sx={{ fontWeight: 600 }} />
                                    )}
                                  </>
                                )}
                              </Box>
                            </Box>
                            <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 1 }}>
                              {item.status === "completed" && item.score !== null ? (
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                  <Typography variant="h5" sx={{ fontWeight: 800, color: (item.score / item.num_questions) >= 0.8 ? "#4ade80" : (item.score / item.num_questions) >= 0.5 ? "#fbbf24" : "#f87171" }}>
                                    {item.score}<span style={{ fontSize: "0.7em", opacity: 0.7 }}>/{item.total}</span>
                                  </Typography>
                                </Box>
                              ) : (
                                <Chip label="Not taken" size="small" sx={{ bgcolor: "rgba(255,255,255,0.1)", fontWeight: 600, border: "none" }} />
                              )}
                              <Typography variant="caption" sx={{ color: "text.disabled", display: "flex", alignItems: "center", gap: 0.5, fontWeight: 500 }}>
                                <AccessTimeOutlinedIcon sx={{ fontSize: 14 }} />
                                {formatDate(item.created_at)}
                              </Typography>
                              <Box sx={{ display: "flex", gap: 1, mt: 1 }}>
                                <Tooltip title="Retake Quiz">
                                  <IconButton size="small" onClick={(e) => handleRetake(item, e)} sx={{ color: "primary.main", bgcolor: "rgba(99,102,241,0.1)" }}>
                                    <ReplayOutlinedIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </Box>
                            </Box>
                          </Box>
                        </Box>
                      </Box>
                    </Paper>
                  );
                })}
              </Box>
            </>
          )}
        </Box>
      )}
    </Box>
  );
}
