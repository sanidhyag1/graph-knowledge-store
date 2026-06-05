import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import InputBase from "@mui/material/InputBase";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import ArticleOutlined from "@mui/icons-material/ArticleOutlined";
import HomeOutlined from "@mui/icons-material/HomeOutlined";
import SmartToyOutlined from "@mui/icons-material/SmartToyOutlined";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import QuizOutlined from "@mui/icons-material/QuizOutlined";
import AddOutlined from "@mui/icons-material/AddOutlined";
import FolderOutlined from "@mui/icons-material/FolderOutlined";
import { api } from "../api/client";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

interface ResultItem {
  id: string;
  title: string;
  subtitle?: string;
  category: "recent" | "articles" | "pages" | "actions";
  path: string;
  icon: React.ReactNode;
}

const PAGES: ResultItem[] = [
  { id: "page-dashboard", title: "Dashboard", subtitle: "/", path: "/", category: "pages", icon: <HomeOutlined /> },
  { id: "page-library", title: "Library", subtitle: "/library", path: "/library", category: "pages", icon: <FolderOutlined /> },
  { id: "page-obsidian", title: "Obsidian", subtitle: "/obsidian", path: "/obsidian", category: "pages", icon: <FolderOutlined /> },
  { id: "page-search", title: "Search", subtitle: "/search", path: "/search", category: "pages", icon: <SearchOutlined /> },
  { id: "page-chat", title: "Ask AI", subtitle: "/chat", path: "/chat", category: "pages", icon: <SmartToyOutlined /> },
  { id: "page-study", title: "Study", subtitle: "/study", path: "/study", category: "pages", icon: <SchoolOutlined /> },
  { id: "page-quiz", title: "Quiz", subtitle: "/quiz", path: "/quiz", category: "pages", icon: <QuizOutlined /> },

];

const ACTIONS: ResultItem[] = [
  { id: "action-new-article", title: "New Article", subtitle: "Create a new article", path: "/editor", category: "actions", icon: <AddOutlined /> },
  { id: "action-new-chat", title: "New Chat", subtitle: "Start a new conversation", path: "/chat", category: "actions", icon: <SmartToyOutlined /> },
];

const CATEGORY_ORDER: ResultItem["category"][] = ["recent", "articles", "pages", "actions"];

const CATEGORY_LABELS: Record<string, string> = {
  recent: "Recent",
  articles: "Articles",
  pages: "Pages",
  actions: "Actions",
};

function fuzzyMatch(text: string, query: string): boolean {
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  let qi = 0;
  for (let i = 0; i < lower.length && qi < q.length; i++) {
    if (lower[i] === q[qi]) qi++;
  }
  return qi === q.length;
}

export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [articleResults, setArticleResults] = useState<ResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigate = useNavigate();

  // Reset state when opened/closed
  useEffect(() => {
    if (open) {
      setQuery("");
      setArticleResults([]);
      setSelectedIndex(0);
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Debounced article search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!query.trim()) {
      setArticleResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await api.search(query, 5);
        setArticleResults(
          res.results.map((r) => ({
            id: `article-${r.article.id}`,
            title: r.article.title,
            subtitle: r.article.summary?.slice(0, 80) || undefined,
            category: "articles" as const,
            path: `/articles/${r.article.id}`,
            icon: <ArticleOutlined />,
          }))
        );
      } catch {
        setArticleResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  // Build grouped results
  const allResults = useMemo(() => {
    const items: ResultItem[] = [];
    const trimmed = query.trim();

    if (!trimmed) {
      // Show recent articles
      try {
        const raw = localStorage.getItem("recent_articles");
        if (raw) {
          const recent: { id: string; title: string }[] = JSON.parse(raw);
          recent.slice(0, 5).forEach((r) => {
            items.push({
              id: `recent-${r.id}`,
              title: r.title,
              subtitle: "Recently visited",
              category: "recent",
              path: `/articles/${r.id}`,
              icon: <ArticleOutlined />,
            });
          });
        }
      } catch { /* ignore */ }
    } else {
      // Articles from API
      items.push(...articleResults);

      // Pages filtered client-side
      PAGES.filter((p) => fuzzyMatch(p.title, trimmed)).forEach((p) => items.push(p));

      // Actions filtered client-side
      ACTIONS.filter((a) => fuzzyMatch(a.title, trimmed)).forEach((a) => items.push(a));
    }

    return items;
  }, [query, articleResults]);

  // Reset selection when results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [allResults]);

  // Activate a result
  const activateResult = useCallback(
    (item: ResultItem) => {
      onClose();
      if (item.id === "action-new-chat") {
        // Navigate to /chat and trigger new chat via sessionStorage flag
        sessionStorage.setItem("new_chat", "true");
      }
      navigate(item.path);
    },
    [navigate, onClose]
  );

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, allResults.length - 1));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (allResults[selectedIndex]) {
          activateResult(allResults[selectedIndex]);
        }
        return;
      }
    },
    [allResults, selectedIndex, activateResult, onClose]
  );

  // Scroll selected item into view
  useEffect(() => {
    if (!listRef.current) return;
    const selected = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
    selected?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  if (!open) return null;

  // Group results by category in order
  const grouped: { category: string; items: { item: ResultItem; globalIndex: number }[] }[] = [];
  let globalIdx = 0;
  for (const cat of CATEGORY_ORDER) {
    const catItems = allResults
      .map((item, i) => ({ item, globalIndex: i }))
      .filter(({ item }) => item.category === cat);
    if (catItems.length > 0) {
      grouped.push({ category: cat, items: catItems });
    }
    globalIdx += catItems.length;
  }

  return (
    <Box
      onClick={onClose}
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        pt: "15vh",
        bgcolor: "rgba(0,0,0,0.6)",
        backdropFilter: "blur(8px)",
      }}
    >
      <Paper
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        elevation={24}
        sx={{
          width: "100%",
          maxWidth: 600,
          maxHeight: "70vh",
          display: "flex",
          flexDirection: "column",
          bgcolor: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: "16px",
          overflow: "hidden",
          backgroundImage: "none",
        }}
      >
        {/* Search Input */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            px: 2.5,
            py: 2,
            borderBottom: "1px solid var(--border)",
          }}
        >
          <SearchOutlined sx={{ color: "text.secondary", fontSize: 24 }} />
          <InputBase
            inputRef={inputRef}
            placeholder="Search articles, pages, actions…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            fullWidth
            sx={{
              fontSize: "1.1rem",
              color: "text.primary",
              "& input::placeholder": { color: "text.secondary", opacity: 0.7 },
            }}
          />
          {loading && <CircularProgress size={20} sx={{ color: "var(--accent-purple)" }} />}
          <Typography
            variant="caption"
            sx={{
              px: 1,
              py: 0.25,
              borderRadius: "6px",
              border: "1px solid var(--border)",
              color: "text.secondary",
              fontSize: "0.7rem",
              whiteSpace: "nowrap",
            }}
          >
            ESC
          </Typography>
        </Box>

        {/* Results */}
        <Box ref={listRef} sx={{ overflow: "auto", py: 1 }}>
          {allResults.length === 0 && !loading && (
            <Box sx={{ py: 4, textAlign: "center" }}>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {query.trim() ? "No results found" : "Start typing to search…"}
              </Typography>
            </Box>
          )}

          {grouped.map(({ category, items }) => (
            <Box key={category}>
              {/* Section header */}
              <Typography
                variant="overline"
                sx={{
                  display: "block",
                  px: 2.5,
                  pt: 1.5,
                  pb: 0.5,
                  fontSize: "0.65rem",
                  fontWeight: 700,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: "text.secondary",
                  opacity: 0.6,
                }}
              >
                {CATEGORY_LABELS[category]}
              </Typography>

              {items.map(({ item, globalIndex }) => {
                const isSelected = globalIndex === selectedIndex;
                return (
                  <Box
                    key={item.id}
                    data-index={globalIndex}
                    onClick={() => activateResult(item)}
                    onMouseEnter={() => setSelectedIndex(globalIndex)}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.5,
                      px: 2.5,
                      py: 1,
                      mx: 1,
                      borderRadius: "10px",
                      cursor: "pointer",
                      borderLeft: isSelected ? "3px solid var(--accent-purple)" : "3px solid transparent",
                      bgcolor: isSelected ? "rgba(139,92,246,0.15)" : "transparent",
                      "&:hover": {
                        bgcolor: isSelected ? "rgba(139,92,246,0.15)" : "rgba(255,255,255,0.05)",
                      },
                      transition: "background 0.1s, border-color 0.1s",
                    }}
                  >
                    <Box sx={{ color: isSelected ? "var(--accent-purple)" : "text.secondary", display: "flex", fontSize: 20 }}>
                      {item.icon}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 500,
                          color: "text.primary",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {item.title}
                      </Typography>
                      {item.subtitle && (
                        <Typography
                          variant="caption"
                          sx={{
                            color: "text.secondary",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            display: "block",
                          }}
                        >
                          {item.subtitle}
                        </Typography>
                      )}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          ))}
        </Box>
      </Paper>
    </Box>
  );
}
