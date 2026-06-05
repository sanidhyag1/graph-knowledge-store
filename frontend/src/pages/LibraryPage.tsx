import { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, type CollectionResponse, type CollectionArticleItem, type ArticleIndexItem, type ArticleListItem } from "../api/client";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import TextField from "@mui/material/TextField";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Tooltip from "@mui/material/Tooltip";
import CircularProgress from "@mui/material/CircularProgress";
import InputBase from "@mui/material/InputBase";
import Checkbox from "@mui/material/Checkbox";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";

import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import QuizOutlinedIcon from "@mui/icons-material/QuizOutlined";
import CreateNewFolderOutlinedIcon from "@mui/icons-material/CreateNewFolderOutlined";
import CollectionsBookmarkOutlinedIcon from "@mui/icons-material/CollectionsBookmarkOutlined";
import { useSnackbar } from "notistack";
import ArticleCard from "../components/ArticleCard";
import SkeletonCard from "../components/SkeletonCard";

const EMOJI_OPTIONS = ["📁", "📚", "🔬", "💡", "🧠", "⚡", "🎯", "📝", "🌟", "🔥", "💎", "🎨", "🏗️", "📊", "🧪", "🌍"];
const COLOR_OPTIONS = ["#8b5cf6", "#6366f1", "#3b82f6", "#06b6d4", "#22c55e", "#f59e0b", "#ef4444", "#ec4899", "#a855f7", "#14b8a6"];
const DEFAULT_PAGE_SIZE = 20;

interface TreeNode extends CollectionResponse {
  children: TreeNode[];
}

function buildTree(collections: CollectionResponse[]): TreeNode[] {
  const map = new Map<string, TreeNode>();
  const roots: TreeNode[] = [];
  for (const c of collections) map.set(c.id, { ...c, children: [] });
  for (const c of collections) {
    const node = map.get(c.id)!;
    if (c.parent_id && map.has(c.parent_id)) {
      map.get(c.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export default function LibraryPage() {
  const { id: routeId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { enqueueSnackbar } = useSnackbar();

  const [selectedId, setSelectedId] = useState<string | null>(routeId || null);
  const [collections, setCollections] = useState<CollectionResponse[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [treeLoading, setTreeLoading] = useState(true);
  const [allArticlesData, setAllArticlesData] = useState<ArticleListItem[]>([]);
  const [allArticlesTotal, setAllArticlesTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = DEFAULT_PAGE_SIZE;
  const [allArticlesLoading, setAllArticlesLoading] = useState(false);

  const [localSearch, setLocalSearch] = useState("");
  const [localSort, setLocalSort] = useState("newest");

  const topic = searchParams.get("topic") || undefined;
  const keyword = searchParams.get("keyword") || undefined;

  const [collectionArticles, setCollectionArticles] = useState<CollectionArticleItem[]>([]);
  const [collectionLoading, setCollectionLoading] = useState(false);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const currentFiltersRef = useRef({ topic, keyword, selectedId });

  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createIcon, setCreateIcon] = useState("📁");
  const [createColor, setCreateColor] = useState("#8b5cf6");
  const [createParentId, setCreateParentId] = useState<string | null>(null);

  const [editTarget, setEditTarget] = useState<CollectionResponse | null>(null);
  const [editName, setEditName] = useState("");
  const [editIcon, setEditIcon] = useState("");
  const [editColor, setEditColor] = useState("");

  const [addArticlesOpen, setAddArticlesOpen] = useState(false);
  const [searchIndex, setSearchIndex] = useState<ArticleIndexItem[]>([]);
  const [articleSearch, setArticleSearch] = useState("");
  const [selectedArticleIds, setSelectedArticleIds] = useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  useEffect(() => {
    api.getCollectionTree().then(data => {
      setCollections(data);
      setTreeLoading(false);
      if (routeId) setSelectedId(routeId);
    }).catch(() => setTreeLoading(false));
  }, [routeId]);

  const hasMore = allArticlesData.length < allArticlesTotal;

  useEffect(() => {
    const filtersChanged = 
      currentFiltersRef.current.topic !== topic ||
      currentFiltersRef.current.keyword !== keyword ||
      currentFiltersRef.current.selectedId !== selectedId;

    if (filtersChanged) {
      currentFiltersRef.current = { topic, keyword, selectedId };
      if (page !== 1) {
        setPage(1);
        return;
      }
    }

    if (selectedId !== null) return;

    let active = true;
    setAllArticlesLoading(true);

    api.listArticles(page, pageSize, { topic, keyword })
      .then((res) => {
        if (!active) return;
        setAllArticlesData((prev) => {
          if (page === 1) {
            return res.articles;
          } else {
            const existingIds = new Set(prev.map(a => a.id));
            const newArticles = res.articles.filter(a => !existingIds.has(a.id));
            return [...prev, ...newArticles];
          }
        });
        setAllArticlesTotal(res.total);
      })
      .finally(() => {
        if (active) setAllArticlesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedId, page, pageSize, topic, keyword]);

  useEffect(() => {
    if (selectedId !== null || !hasMore || allArticlesLoading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0] && entries[0].isIntersecting) {
          setPage((prev) => prev + 1);
        }
      },
      { threshold: 0.1 }
    );

    const currentSentinel = sentinelRef.current;
    if (currentSentinel) {
      observer.observe(currentSentinel);
    }

    return () => {
      if (currentSentinel) {
        observer.unobserve(currentSentinel);
      }
    };
  }, [hasMore, allArticlesLoading, selectedId]);

  useEffect(() => {
    if (!selectedId) { setCollectionArticles([]); return; }
    setCollectionLoading(true);
    api.getCollectionArticles(selectedId)
      .then(setCollectionArticles)
      .catch(() => {})
      .finally(() => setCollectionLoading(false));
  }, [selectedId]);

  const tree = useMemo(() => buildTree(collections), [collections]);
  const selectedCollection = useMemo(() => collections.find(c => c.id === selectedId), [collections, selectedId]);

  const processedArticles = useMemo(() => {
    let list = [...allArticlesData];
    if (localSearch.trim()) {
      const q = localSearch.toLowerCase();
      list = list.filter(a => a.title.toLowerCase().includes(q) || (a.summary && a.summary.toLowerCase().includes(q)));
    }
    list.sort((a, b) => {
      if (localSort === "newest") return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      if (localSort === "oldest") return new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
      if (localSort === "title-asc") return a.title.localeCompare(b.title);
      if (localSort === "title-desc") return b.title.localeCompare(a.title);
      return 0;
    });
    return list;
  }, [allArticlesData, localSearch, localSort]);

  const processedCollectionArticles = useMemo(() => {
    let list = [...collectionArticles];
    if (localSearch.trim()) {
      const q = localSearch.toLowerCase();
      list = list.filter(a => a.title.toLowerCase().includes(q) || (a.summary && a.summary.toLowerCase().includes(q)));
    }
    list.sort((a, b) => {
      if (localSort === "newest") return new Date(b.added_at).getTime() - new Date(a.added_at).getTime();
      if (localSort === "oldest") return new Date(a.added_at).getTime() - new Date(b.added_at).getTime();
      if (localSort === "title-asc") return a.title.localeCompare(b.title);
      if (localSort === "title-desc") return b.title.localeCompare(a.title);
      return 0;
    });
    return list;
  }, [collectionArticles, localSearch, localSort]);

  async function handleCreate() {
    if (!createName.trim()) return;
    try {
      const c = await api.createCollection({ name: createName.trim(), icon: createIcon, color: createColor, parent_id: createParentId || undefined });
      setCollections(prev => [...prev, c]);
      setCreateOpen(false); setCreateName(""); setCreateParentId(null);
      setSelectedId(c.id);
      navigate(`/library/${c.id}`, { replace: true });
      if (c.parent_id) {
        setExpanded(prev => { const n = new Set(prev); n.add(c.parent_id!); return n; });
      }
    } catch { enqueueSnackbar("Failed to create collection", { variant: "error" }); }
  }

  async function handleEdit() {
    if (!editTarget || !editName.trim()) return;
    try {
      const updated = await api.updateCollection(editTarget.id, { name: editName.trim(), icon: editIcon, color: editColor });
      setCollections(prev => prev.map(c => c.id === editTarget.id ? updated : c));
      setEditTarget(null);
    } catch { enqueueSnackbar("Failed to update", { variant: "error" }); }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await api.deleteCollection(deleteTarget);
      setCollections(prev => prev.filter(c => c.id !== deleteTarget));
      if (selectedId === deleteTarget) { setSelectedId(null); navigate("/library", { replace: true }); }
      setDeleteTarget(null);
    } catch { enqueueSnackbar("Failed to delete", { variant: "error" }); }
  }

  async function handleAddArticles() {
    if (!selectedId || selectedArticleIds.size === 0) return;
    try {
      await api.addArticlesToCollection(selectedId, Array.from(selectedArticleIds));
      const refreshed = await api.getCollectionArticles(selectedId);
      setCollectionArticles(refreshed);
      const treeData = await api.getCollectionTree();
      setCollections(treeData);
      setAddArticlesOpen(false);
      setSelectedArticleIds(new Set());
      enqueueSnackbar(`Added ${selectedArticleIds.size} articles`, { variant: "success" });
    } catch { enqueueSnackbar("Failed to add articles", { variant: "error" }); }
  }

  async function handleRemoveArticle(articleId: string) {
    if (!selectedId) return;
    try {
      await api.removeArticleFromCollection(selectedId, articleId);
      setCollectionArticles(prev => prev.filter(a => a.id !== articleId));
      setCollections(prev => prev.map(c => c.id === selectedId ? { ...c, article_count: c.article_count - 1 } : c));
    } catch { enqueueSnackbar("Failed to remove", { variant: "error" }); }
  }

  function openAddArticles() {
    setAddArticlesOpen(true); setArticleSearch(""); setSelectedArticleIds(new Set());
    api.getArticlesIndex().then(data => setSearchIndex(data.articles)).catch(() => {});
  }

  function renderTreeNode(node: TreeNode, depth = 0) {
    const isExpanded = expanded.has(node.id);
    const isSelected = selectedId === node.id;
    const hasChildren = node.children.length > 0;
    const canNest = depth < 2;

    return (
      <Box key={node.id}>
        <Box
          onClick={() => { setSelectedId(node.id); navigate(`/library/${node.id}`, { replace: true }); }}
          sx={{
            display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 1,
            pl: 1.5 + depth * 2, cursor: "pointer", borderRadius: "10px",
            bgcolor: isSelected ? "rgba(139,92,246,0.15)" : "transparent",
            border: isSelected ? "1px solid rgba(139,92,246,0.3)" : "1px solid transparent",
            transition: "all 0.2s",
            "&:hover": { bgcolor: isSelected ? "rgba(139,92,246,0.15)" : "rgba(255,255,255,0.05)" },
            "&:hover .tree-actions": { opacity: 1 },
          }}
        >
          {hasChildren ? (
            <IconButton size="small" onClick={e => { e.stopPropagation(); setExpanded(prev => { const n = new Set(prev); n.has(node.id) ? n.delete(node.id) : n.add(node.id); return n; }); }} sx={{ p: 0, color: "text.secondary" }}>
              {isExpanded ? <ExpandMoreIcon sx={{ fontSize: 18 }} /> : <ChevronRightIcon sx={{ fontSize: 18 }} />}
            </IconButton>
          ) : <Box sx={{ width: 22 }} />}

          <Typography sx={{ fontSize: 16 }}>{node.icon || "📁"}</Typography>
          <Typography variant="body2" sx={{
            flex: 1, fontWeight: isSelected ? 700 : 500,
            color: isSelected ? "text.primary" : "text.secondary",
            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          }}>
            {node.name}
          </Typography>
          <Chip label={node.article_count} size="small" sx={{
            height: 20, fontSize: 11, fontWeight: 700,
            bgcolor: isSelected ? "rgba(139,92,246,0.3)" : "rgba(255,255,255,0.05)",
            color: isSelected ? "#c4b5fd" : "text.disabled",
          }} />

          <Box className="tree-actions" sx={{ display: "flex", gap: 0, opacity: 0, transition: "opacity 0.2s" }}>
            {canNest && (
              <Tooltip title="Add sub-collection">
                <IconButton size="small" onClick={e => { e.stopPropagation(); setCreateParentId(node.id); setCreateOpen(true); }} sx={{ color: "text.disabled", p: 0.25 }}>
                  <CreateNewFolderOutlinedIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title="Edit">
              <IconButton size="small" onClick={e => { e.stopPropagation(); setEditTarget(node); setEditName(node.name); setEditIcon(node.icon || "📁"); setEditColor(node.color || "#8b5cf6"); }} sx={{ color: "text.disabled", p: 0.25 }}>
                <EditOutlinedIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete">
              <IconButton size="small" onClick={e => { e.stopPropagation(); setDeleteTarget(node.id); }} sx={{ color: "text.disabled", "&:hover": { color: "error.main" }, p: 0.25 }}>
                <DeleteOutlinedIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
        {isExpanded && node.children.map(child => renderTreeNode(child, depth + 1))}
      </Box>
    );
  }

  const filteredSearchIndex = articleSearch
    ? searchIndex.filter(a => a.title.toLowerCase().includes(articleSearch.toLowerCase()))
    : searchIndex;
  const existingIdsInCollection = new Set(collectionArticles.map(a => a.id));

  return (
    <Box sx={{ display: "flex", gap: 3, height: "calc(100vh - 120px)", minHeight: 500 }} className="animate-fade-in">
      
      {/* LEFT SIDEBAR: Navigation Tree */}
      <Paper className="glass-panel" sx={{ width: 340, display: "flex", flexDirection: "column", borderRadius: "24px", overflow: "hidden", flexShrink: 0 }}>
        <Box sx={{ p: 2.5, borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Library</Typography>
          <Tooltip title="New Collection">
            <IconButton size="small" onClick={() => { setCreateParentId(null); setCreateOpen(true); }}
              sx={{ bgcolor: "rgba(139,92,246,0.1)", color: "var(--accent-purple)", "&:hover": { bgcolor: "rgba(139,92,246,0.2)" } }}>
              <AddOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
        
        <Box sx={{ flex: 1, overflow: "auto", p: 1.5 }}>
          {/* Root Item: All Articles */}
          <Box
            onClick={() => { setSelectedId(null); navigate("/library", { replace: true }); }}
            sx={{
              display: "flex", alignItems: "center", gap: 1.5, px: 1.5, py: 1.5, mb: 2,
              cursor: "pointer", borderRadius: "12px",
              bgcolor: selectedId === null ? "rgba(139,92,246,0.15)" : "rgba(255,255,255,0.02)",
              border: selectedId === null ? "1px solid rgba(139,92,246,0.3)" : "1px solid var(--border)",
              transition: "all 0.2s",
              "&:hover": { bgcolor: selectedId === null ? "rgba(139,92,246,0.15)" : "rgba(255,255,255,0.05)" },
            }}
          >
            <CollectionsBookmarkOutlinedIcon sx={{ color: selectedId === null ? "var(--accent-purple)" : "text.secondary" }} />
            <Typography variant="subtitle2" sx={{ flex: 1, fontWeight: selectedId === null ? 700 : 600, color: selectedId === null ? "text.primary" : "text.secondary" }}>
              All Articles
            </Typography>
          </Box>

          <Typography variant="caption" sx={{ pl: 1.5, color: "text.disabled", fontWeight: 700, letterSpacing: "0.05em", mb: 1, display: "block" }}>
            COLLECTIONS
          </Typography>

          {treeLoading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}><CircularProgress size={24} sx={{ color: "var(--accent-purple)" }} /></Box>
          ) : tree.length === 0 ? (
            <Typography color="text.secondary" sx={{ pl: 1.5, fontStyle: "italic", fontSize: 14 }}>No collections yet.</Typography>
          ) : tree.map(node => renderTreeNode(node))}
        </Box>
      </Paper>

      {/* RIGHT PANEL: Articles View */}
      <Box sx={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        
        {/* VIEW 1: All Articles */}
        {selectedId === null && (
          <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
              <Typography variant="h4" sx={{ fontWeight: 800, color: "text.primary" }}>
                {topic ? `Tagged "${topic}"` : keyword ? `Keyword "${keyword}"` : "All Articles"}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700, bgcolor: "rgba(255,255,255,0.05)", px: 2, py: 0.5, borderRadius: 8 }}>
                {allArticlesTotal} articles
              </Typography>
            </Box>

            {/* Filter and Search Bar */}
            <Box sx={{ display: "flex", gap: 2, mb: 3, flexWrap: "wrap", alignItems: "center" }}>
              <Box sx={{ display: "flex", alignItems: "center", bgcolor: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", borderRadius: "12px", px: 2, flex: 1, minWidth: 200 }}>
                <SearchOutlinedIcon sx={{ color: "text.disabled", mr: 1.5 }} />
                <InputBase
                  placeholder="Filter by title or summary..."
                  value={localSearch}
                  onChange={e => setLocalSearch(e.target.value)}
                  sx={{ flex: 1, py: 1 }}
                />
                {localSearch && (
                  <IconButton size="small" onClick={() => setLocalSearch("")} sx={{ color: "text.disabled" }}>
                    <CloseOutlinedIcon fontSize="small" />
                  </IconButton>
                )}
              </Box>

              <FormControl size="small" sx={{ minWidth: 160 }}>
                <Select
                  value={localSort}
                  onChange={e => setLocalSort(e.target.value)}
                  sx={{ borderRadius: "12px", bgcolor: "rgba(255,255,255,0.02)", borderColor: "var(--border)", height: 42, fontSize: "0.9rem", fontWeight: 600 }}
                >
                  <MenuItem value="newest">Newest First</MenuItem>
                  <MenuItem value="oldest">Oldest First</MenuItem>
                  <MenuItem value="title-asc">Title A–Z</MenuItem>
                  <MenuItem value="title-desc">Title Z–A</MenuItem>
                </Select>
              </FormControl>
            </Box>

            {(topic || keyword) && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 3, p: 2, borderRadius: "16px", bgcolor: "rgba(255,255,255,0.02)", border: "1px dashed var(--border)" }}>
                <Chip label={topic ? `Topic: ${topic}` : `Keyword: ${keyword}`} color="primary" onDelete={() => setSearchParams({})} sx={{ fontWeight: 600 }} />
                <Button variant="contained" size="small" startIcon={<QuizOutlinedIcon />} onClick={() => navigate(`/quiz?${topic ? `topics=${encodeURIComponent(topic)}` : `keywords=${encodeURIComponent(keyword!)}`}`)} sx={{ ml: 1, background: "var(--gradient-primary)", borderRadius: 8 }}>
                  Take Quiz
                </Button>
                <IconButton size="small" onClick={() => setSearchParams({})} sx={{ ml: "auto", color: "text.secondary" }}>
                  <CloseOutlinedIcon fontSize="small" />
                </IconButton>
              </Box>
            )}

            <Box sx={{ flex: 1, overflow: "auto", pr: 1 }}>
              {allArticlesLoading && page === 1 ? (
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 3 }}>
                  {[1, 2, 3, 4].map(i => <SkeletonCard key={i} />)}
                </Box>
              ) : processedArticles.length === 0 ? (
                <Box sx={{ textAlign: "center", py: 10 }}>
                  <ArticleOutlinedIcon sx={{ fontSize: 64, color: "text.disabled", mb: 2 }} />
                  <Typography color="text.secondary" sx={{ fontSize: 18 }}>No articles found.</Typography>
                </Box>
              ) : (
                <>
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 3, mb: 3 }}>
                    {processedArticles.map((a) => (
                      <ArticleCard key={a.id} article={a} />
                    ))}
                    {allArticlesLoading && page > 1 && (
                      <>
                        <SkeletonCard />
                        <SkeletonCard />
                      </>
                    )}
                  </Box>
                  {hasMore && !allArticlesLoading && (
                    <Box ref={sentinelRef} sx={{ height: 50, display: "flex", justifyContent: "center", alignItems: "center", my: 2 }}>
                      <CircularProgress size={28} sx={{ color: "var(--accent-purple)" }} />
                    </Box>
                  )}
                </>
              )}
            </Box>
          </Box>
        )}

        {/* VIEW 2: Collection Articles */}
        {selectedId !== null && selectedCollection && (
          <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                <Box sx={{ width: 48, height: 48, borderRadius: "12px", bgcolor: "rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>
                  {selectedCollection.icon || "📁"}
                </Box>
                <Box>
                  <Typography variant="h4" sx={{ fontWeight: 800 }}>{selectedCollection.name}</Typography>
                  <Typography variant="body2" color="text.secondary">{selectedCollection.article_count} articles</Typography>
                </Box>
              </Box>
              <Button variant="contained" startIcon={<AddOutlinedIcon />} onClick={openAddArticles} sx={{ background: "var(--gradient-primary)", borderRadius: "12px", textTransform: "none", fontWeight: 600 }}>
                Add Articles
              </Button>
            </Box>

            {/* Filter and Search Bar for Collections */}
            <Box sx={{ display: "flex", gap: 2, mb: 3, flexWrap: "wrap", alignItems: "center" }}>
              <Box sx={{ display: "flex", alignItems: "center", bgcolor: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", borderRadius: "12px", px: 2, flex: 1, minWidth: 200 }}>
                <SearchOutlinedIcon sx={{ color: "text.disabled", mr: 1.5 }} />
                <InputBase
                  placeholder="Filter by title or summary..."
                  value={localSearch}
                  onChange={e => setLocalSearch(e.target.value)}
                  sx={{ flex: 1, py: 1 }}
                />
                {localSearch && (
                  <IconButton size="small" onClick={() => setLocalSearch("")} sx={{ color: "text.disabled" }}>
                    <CloseOutlinedIcon fontSize="small" />
                  </IconButton>
                )}
              </Box>

              <FormControl size="small" sx={{ minWidth: 160 }}>
                <Select
                  value={localSort}
                  onChange={e => setLocalSort(e.target.value)}
                  sx={{ borderRadius: "12px", bgcolor: "rgba(255,255,255,0.02)", borderColor: "var(--border)", height: 42, fontSize: "0.9rem", fontWeight: 600 }}
                >
                  <MenuItem value="newest">Newest First</MenuItem>
                  <MenuItem value="oldest">Oldest First</MenuItem>
                  <MenuItem value="title-asc">Title A–Z</MenuItem>
                  <MenuItem value="title-desc">Title Z–A</MenuItem>
                </Select>
              </FormControl>
            </Box>

            <Box sx={{ flex: 1, overflow: "auto", pr: 1 }}>
              {collectionLoading ? (
                <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}><CircularProgress sx={{ color: "var(--accent-purple)" }} /></Box>
              ) : processedCollectionArticles.length === 0 ? (
                <Box sx={{ textAlign: "center", py: 10 }}>
                  <FolderOutlinedIcon sx={{ fontSize: 64, color: "text.disabled", mb: 2 }} />
                  <Typography color="text.secondary" sx={{ fontSize: 18 }}>No articles found matching criteria.</Typography>
                  {collectionArticles.length === 0 && (
                    <Button onClick={openAddArticles} sx={{ mt: 2, color: "var(--accent-purple)", fontWeight: 600 }}>Add your first article</Button>
                  )}
                </Box>
              ) : (
                <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  {processedCollectionArticles.map(a => (
                    <Paper key={a.id} className="glass-card" onClick={() => navigate(`/article/${a.id}`)} sx={{
                      p: 2.5, borderRadius: "16px", cursor: "pointer", display: "flex", alignItems: "center", gap: 2,
                      borderLeft: `4px solid ${selectedCollection.color || "var(--accent-purple)"}`,
                      transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                      "&:hover": { transform: "translateX(4px)", boxShadow: "0 8px 24px rgba(0,0,0,0.2)" },
                      "&:hover .remove-btn": { opacity: 1 },
                    }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>{a.title}</Typography>
                        {a.summary && (
                          <Typography variant="body2" color="text.secondary" sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", mb: 1.5, lineHeight: 1.5 }}>{a.summary}</Typography>
                        )}
                        <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
                          {a.topics.slice(0, 3).map(t => (
                            <Chip key={t} label={t} size="small" sx={{ fontSize: 10, bgcolor: "rgba(255,255,255,0.05)", color: "text.secondary", fontWeight: 600 }} />
                          ))}
                          {a.source === "obsidian" && <Chip label="Obsidian" size="small" sx={{ fontSize: 10, bgcolor: "rgba(139,92,246,0.15)", color: "#a78bfa" }} />}
                        </Box>
                      </Box>
                      <Tooltip title="Remove from collection">
                        <IconButton className="remove-btn" size="small"
                          onClick={e => { e.stopPropagation(); handleRemoveArticle(a.id); }}
                          sx={{ opacity: 0, color: "text.disabled", "&:hover": { color: "error.main", bgcolor: "rgba(239,68,68,0.1)" }, transition: "opacity 0.2s" }}>
                          <DeleteOutlinedIcon sx={{ fontSize: 20 }} />
                        </IconButton>
                      </Tooltip>
                    </Paper>
                  ))}
                </Box>
              )}
            </Box>
          </Box>
        )}
      </Box>

      {/* ── DIALOGS ── */}

      {/* Create Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="xs" fullWidth
        slotProps={{ paper: { sx: { borderRadius: "24px", bgcolor: "var(--bg-card)", backgroundImage: "none", border: "1px solid var(--border)" } } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>{createParentId ? "New Sub-collection" : "New Collection"}</DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 3, pt: "16px !important" }}>
          <TextField fullWidth placeholder="Collection name..." value={createName} onChange={e => setCreateName(e.target.value)} autoFocus sx={{ "& .MuiOutlinedInput-root": { borderRadius: "12px" } }} />
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: "block", fontWeight: 600 }}>ICON</Typography>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              {EMOJI_OPTIONS.map(e => (
                <Box key={e} onClick={() => setCreateIcon(e)} sx={{ width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "10px", cursor: "pointer", fontSize: 20, bgcolor: createIcon === e ? "rgba(139,92,246,0.2)" : "rgba(255,255,255,0.03)", border: createIcon === e ? "2px solid var(--accent-purple)" : "2px solid transparent", "&:hover": { bgcolor: "rgba(255,255,255,0.08)" } }}>{e}</Box>
              ))}
            </Box>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: "block", fontWeight: 600 }}>COLOR ACCENT</Typography>
            <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
              {COLOR_OPTIONS.map(c => (
                <Box key={c} onClick={() => setCreateColor(c)} sx={{ width: 32, height: 32, borderRadius: "50%", bgcolor: c, cursor: "pointer", border: createColor === c ? "3px solid white" : "3px solid transparent", boxShadow: createColor === c ? `0 0 0 2px ${c}` : "none", transition: "transform 0.1s", "&:hover": { transform: "scale(1.1)" } }} />
              ))}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 1 }}>
          <Button onClick={() => setCreateOpen(false)} sx={{ borderRadius: "12px", color: "text.secondary" }}>Cancel</Button>
          <Button onClick={handleCreate} variant="contained" disabled={!createName.trim()} sx={{ borderRadius: "12px", px: 4, background: "var(--gradient-primary)" }}>Create</Button>
        </DialogActions>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editTarget} onClose={() => setEditTarget(null)} maxWidth="xs" fullWidth
        slotProps={{ paper: { sx: { borderRadius: "24px", bgcolor: "var(--bg-card)", backgroundImage: "none", border: "1px solid var(--border)" } } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Edit Collection</DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 3, pt: "16px !important" }}>
          <TextField fullWidth value={editName} onChange={e => setEditName(e.target.value)} autoFocus sx={{ "& .MuiOutlinedInput-root": { borderRadius: "12px" } }} />
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: "block", fontWeight: 600 }}>ICON</Typography>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              {EMOJI_OPTIONS.map(e => (
                <Box key={e} onClick={() => setEditIcon(e)} sx={{ width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "10px", cursor: "pointer", fontSize: 20, bgcolor: editIcon === e ? "rgba(139,92,246,0.2)" : "rgba(255,255,255,0.03)", border: editIcon === e ? "2px solid var(--accent-purple)" : "2px solid transparent", "&:hover": { bgcolor: "rgba(255,255,255,0.08)" } }}>{e}</Box>
              ))}
            </Box>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: "block", fontWeight: 600 }}>COLOR ACCENT</Typography>
            <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
              {COLOR_OPTIONS.map(c => (
                <Box key={c} onClick={() => setEditColor(c)} sx={{ width: 32, height: 32, borderRadius: "50%", bgcolor: c, cursor: "pointer", border: editColor === c ? "3px solid white" : "3px solid transparent", boxShadow: editColor === c ? `0 0 0 2px ${c}` : "none", transition: "transform 0.1s", "&:hover": { transform: "scale(1.1)" } }} />
              ))}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 1 }}>
          <Button onClick={() => setEditTarget(null)} sx={{ borderRadius: "12px", color: "text.secondary" }}>Cancel</Button>
          <Button onClick={handleEdit} variant="contained" disabled={!editName.trim()} sx={{ borderRadius: "12px", px: 4, background: "var(--gradient-primary)" }}>Save</Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}
        slotProps={{ paper: { sx: { borderRadius: "24px", bgcolor: "var(--bg-card)", backgroundImage: "none", border: "1px solid var(--border)" } } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Collection?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">This will delete the collection and all its sub-collections. Your articles will NOT be deleted from the system.</Typography>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 1 }}>
          <Button onClick={() => setDeleteTarget(null)} sx={{ borderRadius: "12px", color: "text.secondary" }}>Cancel</Button>
          <Button onClick={handleDelete} color="error" variant="contained" sx={{ borderRadius: "12px", px: 4 }}>Delete</Button>
        </DialogActions>
      </Dialog>

      {/* Add Articles Dialog */}
      <Dialog open={addArticlesOpen} onClose={() => setAddArticlesOpen(false)} maxWidth="sm" fullWidth
        slotProps={{ paper: { sx: { borderRadius: "24px", bgcolor: "var(--bg-card)", backgroundImage: "none", border: "1px solid var(--border)", maxHeight: "80vh" } } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Add to {selectedCollection?.name}</DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px", border: "1px solid var(--border)", px: 2 }}>
            <SearchOutlinedIcon sx={{ color: "text.disabled", mr: 1.5 }} />
            <InputBase placeholder="Search articles by title..." value={articleSearch} onChange={e => setArticleSearch(e.target.value)} sx={{ flex: 1, py: 1.5 }} autoFocus />
          </Box>
          <Box sx={{ overflow: "auto", maxHeight: "50vh", pr: 1 }}>
            {filteredSearchIndex.map(a => {
              const isExisting = existingIdsInCollection.has(a.id);
              const isSelected = selectedArticleIds.has(a.id);
              return (
                <Box key={a.id} onClick={() => {
                  if (isExisting) return;
                  setSelectedArticleIds(prev => { const n = new Set(prev); n.has(a.id) ? n.delete(a.id) : n.add(a.id); return n; });
                }} sx={{
                  display: "flex", alignItems: "center", gap: 2, px: 2, py: 1.5, mb: 1, borderRadius: "12px",
                  cursor: isExisting ? "default" : "pointer", opacity: isExisting ? 0.5 : 1,
                  bgcolor: isSelected ? "rgba(139,92,246,0.1)" : "rgba(255,255,255,0.02)",
                  border: isSelected ? "1px solid rgba(139,92,246,0.3)" : "1px solid transparent",
                  transition: "all 0.1s",
                  "&:hover": { bgcolor: isExisting ? "rgba(255,255,255,0.02)" : isSelected ? "rgba(139,92,246,0.15)" : "rgba(255,255,255,0.05)" },
                }}>
                  <Checkbox checked={isSelected || isExisting} disabled={isExisting} size="small"
                    sx={{ p: 0, color: "text.disabled", "&.Mui-checked": { color: "var(--accent-purple)" } }} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body1" sx={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.title}</Typography>
                    {a.summary && <Typography variant="caption" color="text.secondary" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>{a.summary}</Typography>}
                  </Box>
                  {isExisting && <Chip label="Already Added" size="small" sx={{ fontSize: 10, height: 20, bgcolor: "rgba(255,255,255,0.05)" }} />}
                </Box>
              );
            })}
            {filteredSearchIndex.length === 0 && (
              <Typography color="text.secondary" sx={{ textAlign: "center", py: 4, fontStyle: "italic" }}>No articles found.</Typography>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 1, borderTop: "1px solid var(--border)" }}>
          <Typography variant="body2" color="text.secondary" sx={{ flex: 1, fontWeight: 600 }}>{selectedArticleIds.size} selected</Typography>
          <Button onClick={() => setAddArticlesOpen(false)} sx={{ borderRadius: "12px", color: "text.secondary" }}>Cancel</Button>
          <Button onClick={handleAddArticles} variant="contained" disabled={selectedArticleIds.size === 0}
            sx={{ borderRadius: "12px", px: 4, background: "var(--gradient-primary)" }}>
            Add Selected
          </Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
}
