import { useEffect, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import Fuse from "fuse.js";
import { api, type ArticleIndexItem, type SearchResult } from "../api/client";
import PaginationControls from "../components/PaginationControls";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import Button from "@mui/material/Button";
import CardActionArea from "@mui/material/CardActionArea";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";

import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import StorageOutlinedIcon from "@mui/icons-material/StorageOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";

const DEFAULT_PAGE_SIZE = 10;

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const initialMode = (searchParams.get("mode") as "semantic" | "hybrid") || "semantic";

  const [query, setQuery] = useState(initialQuery);
  const [mode, setMode] = useState<"semantic" | "hybrid">(initialMode);
  const [suggestions, setSuggestions] = useState<ArticleIndexItem[]>([]);
  const [allResults, setAllResults] = useState<SearchResult[]>([]);
  const [indexLoading, setIndexLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [fuse, setFuse] = useState<InstanceType<typeof Fuse<ArticleIndexItem>> | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const initialSearchDone = useRef(false);

  useEffect(() => {
    api.getArticlesIndex().then((data) => {
      setFuse(
        new Fuse(data.articles, {
          keys: [
            { name: "title", weight: 0.6 },
            { name: "summary", weight: 0.25 },
            { name: "keywords", weight: 0.15 },
          ],
          threshold: 0.4,
          includeScore: true,
          minMatchCharLength: 2,
        })
      );
      setIndexLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!initialSearchDone.current && initialQuery && fuse) {
      initialSearchDone.current = true;
      handleSearch();
    }
  }, [fuse]);

  function handleInputChange(value: string) {
    setQuery(value);
    setSearched(false);
    setAllResults([]);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!fuse || value.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    debounceRef.current = setTimeout(() => {
      setSuggestions(fuse.search(value.trim(), { limit: 8 }).map((r) => r.item));
    }, 150);
  }

  async function handleSearch(e?: React.FormEvent) {
    e?.preventDefault();
    if (!query.trim()) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setSuggestions([]);
    setSearching(true);
    setPage(1);
    setSearchParams({ q: query, mode });
    try {
      const res = await api.search(query, 100, mode);
      setAllResults(res.results);
    } catch {
      setAllResults([]);
    } finally {
      setSearching(false);
      setSearched(true);
    }
  }

  useEffect(() => {
    setPage(1);
  }, [pageSize]);

  const total = allResults.length;
  const offset = (page - 1) * pageSize;
  const pagedResults = allResults.slice(offset, offset + pageSize);

  return (
    <Box sx={{ maxWidth: 800, mx: "auto" }}>
      <Box sx={{ mb: 6, textAlign: "center", pt: 4 }}>
        <Typography variant="h3" sx={{ fontWeight: 800, mb: 2, background: "var(--gradient-primary)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
          Knowledge Search
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 500, mx: "auto", mb: 4 }}>
          Search across all your notes, articles, and concepts.
        </Typography>

        <Box component="form" onSubmit={handleSearch} sx={{ position: "relative", maxWidth: 600, mx: "auto" }}>
          <TextField
            fullWidth
            value={query}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="Search for anything..."
            autoFocus
            sx={{
              "& .MuiOutlinedInput-root": { 
                borderRadius: "24px", 
                bgcolor: "rgba(255,255,255,0.03)", 
                backdropFilter: "blur(12px)",
                border: "1px solid var(--border)",
                pr: 1,
                pl: 2,
                py: 1,
                fontSize: "1.1rem",
                transition: "all 0.3s",
                "&:hover": { borderColor: "rgba(255,255,255,0.2)" },
                "&.Mui-focused": { borderColor: "var(--accent-purple)", boxShadow: "0 0 20px rgba(139, 92, 246, 0.2)" },
              },
              "& .MuiOutlinedInput-notchedOutline": { border: "none" }
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchOutlinedIcon sx={{ color: "text.secondary", fontSize: 28 }} />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <Button 
                      type="submit" 
                      variant="contained" 
                      disabled={searching || !query.trim()}
                      sx={{ borderRadius: "16px", px: 3, py: 1, background: "var(--gradient-primary)", textTransform: "none", fontSize: "1rem" }}
                    >
                      {searching ? <CircularProgress size={24} color="inherit" /> : "Search"}
                    </Button>
                  </InputAdornment>
                ),
              },
            }}
          />

          <Box sx={{ display: "flex", justifyContent: "center", gap: 2, mt: 3 }}>
            <Button
              variant={mode === "semantic" ? "contained" : "outlined"}
              size="small"
              onClick={() => setMode("semantic")}
              startIcon={<StorageOutlinedIcon />}
              sx={{ 
                borderRadius: "20px", px: 2,
                bgcolor: mode === "semantic" ? "rgba(139,92,246,0.2)" : "transparent",
                color: mode === "semantic" ? "#a78bfa" : "text.secondary",
                borderColor: mode === "semantic" ? "rgba(139,92,246,0.5)" : "var(--border)",
                "&:hover": { bgcolor: "rgba(139,92,246,0.1)", borderColor: "rgba(139,92,246,0.5)" }
              }}
            >
              Semantic Search
            </Button>
            <Button
              variant={mode === "hybrid" ? "contained" : "outlined"}
              size="small"
              onClick={() => setMode("hybrid")}
              startIcon={<AutoAwesomeOutlinedIcon />}
              sx={{ 
                borderRadius: "20px", px: 2,
                bgcolor: mode === "hybrid" ? "rgba(56,189,248,0.2)" : "transparent",
                color: mode === "hybrid" ? "#38bdf8" : "text.secondary",
                borderColor: mode === "hybrid" ? "rgba(56,189,248,0.5)" : "var(--border)",
                "&:hover": { bgcolor: "rgba(56,189,248,0.1)", borderColor: "rgba(56,189,248,0.5)" }
              }}
            >
              Hybrid (Semantic + Graph)
            </Button>
          </Box>

          {suggestions.length > 0 && !searched && (
            <Paper
              className="glass-card"
              sx={{
                position: "absolute", zIndex: 20, top: "100%", left: 0, right: 0, mt: 2,
                overflow: "hidden", borderRadius: "16px",
                maxHeight: 400, overflowY: "auto", textAlign: "left",
                border: "1px solid var(--border)",
                boxShadow: "0 10px 40px rgba(0,0,0,0.5)",
              }}
            >
              <Box sx={{ p: 2, display: "flex", alignItems: "center", gap: 1, borderBottom: "1px solid var(--border)", bgcolor: "rgba(255,255,255,0.02)" }}>
                <BoltOutlinedIcon sx={{ fontSize: 18 }} color="warning" />
                <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: "0.1em", color: "text.secondary" }}>
                  QUICK MATCHES
                </Typography>
              </Box>
              <Box sx={{ display: "flex", flexDirection: "column" }}>
                {suggestions.map((s) => (
                  <CardActionArea 
                    key={s.id} 
                    component={Link} 
                    to={`/article/${s.id}`} 
                    sx={{ p: 2, borderBottom: "1px solid rgba(255,255,255,0.05)", "&:last-child": { borderBottom: "none" }, "&:hover": { bgcolor: "rgba(255,255,255,0.03)" } }}
                  >
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>{s.title}</Typography>
                    {s.summary && (
                      <Typography variant="body2" color="text.secondary" sx={{ display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden", mb: 1 }}>
                        {s.summary}
                      </Typography>
                    )}
                    {s.keywords.length > 0 && (
                      <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
                        {s.keywords.slice(0, 4).map((k) => (
                          <Chip key={k} label={k} size="small" sx={{ fontSize: "0.65rem", height: 20, bgcolor: "rgba(99,102,241,0.1)", color: "#818cf8" }} />
                        ))}
                      </Box>
                    )}
                  </CardActionArea>
                ))}
              </Box>
            </Paper>
          )}
        </Box>
      </Box>

      {indexLoading && (
        <Typography variant="body2" color="text.disabled" sx={{ textAlign: "center" }}>
          Loading search index...
        </Typography>
      )}

      {searching && (
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, py: 8 }}>
          <CircularProgress sx={{ color: "var(--accent-purple)" }} />
          <Typography variant="body1" color="text.secondary">Searching your knowledge base...</Typography>
        </Box>
      )}

      {searched && allResults.length === 0 && !searching && (
        <Paper className="glass-panel" sx={{ p: 6, textAlign: "center", borderRadius: "24px" }}>
          <SearchOutlinedIcon sx={{ fontSize: 48, color: "text.disabled", mb: 2 }} />
          <Typography variant="h6" color="text.secondary">No results found.</Typography>
          <Typography variant="body2" color="text.disabled" sx={{ mt: 1 }}>Try adjusting your search terms or using a different search mode.</Typography>
        </Paper>
      )}

      {pagedResults.length > 0 && (
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 3, display: "flex", alignItems: "center", gap: 1 }}>
            <SearchOutlinedIcon sx={{ color: "var(--accent-purple)" }} />
            Search Results ({total})
          </Typography>
          
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mb: 4 }}>
            {pagedResults.map((r) => (
              <Paper 
                key={r.article.id} 
                className="glass-card" 
                sx={{ 
                  borderRadius: "16px", 
                  overflow: "hidden", 
                  transition: "all 0.3s", 
                  "&:hover": { transform: "translateX(4px)", borderColor: "rgba(139,92,246,0.4)" } 
                }}
              >
                <CardActionArea component={Link} to={"/article/" + r.article.id} sx={{ p: 3 }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 1 }}>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: "text.primary", lineHeight: 1.3 }}>{r.article.title}</Typography>
                    <Chip
                      label={`${(r.score * 100).toFixed(1)}% Match`}
                      size="small"
                      sx={{ fontWeight: 700, bgcolor: "rgba(34,197,94,0.15)", color: "#4ade80", border: "1px solid rgba(34,197,94,0.3)" }}
                    />
                  </Box>
                  {r.article.summary && (
                    <Typography variant="body1" color="text.secondary" sx={{ mb: 2, lineHeight: 1.6 }}>
                      {r.article.summary}
                    </Typography>
                  )}
                  <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                    {r.article.topics.map((t) => (
                      <Chip key={t} label={t} size="small" sx={{ bgcolor: "rgba(99,102,241,0.1)", color: "#818cf8", fontWeight: 600, border: "none" }} />
                    ))}
                  </Box>
                </CardActionArea>
              </Paper>
            ))}
          </Box>

          <PaginationControls
            total={total}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </Box>
      )}
    </Box>
  );
}
