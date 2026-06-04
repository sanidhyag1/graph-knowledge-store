import { useState, useEffect } from "react";
import MDEditor from "@uiw/react-md-editor";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { useThemeMode } from "./MaterialThemeProvider";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import FormControlLabel from "@mui/material/FormControlLabel";
import Checkbox from "@mui/material/Checkbox";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Tooltip from "@mui/material/Tooltip";
import FunctionsIcon from "@mui/icons-material/Functions";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import SaveIcon from "@mui/icons-material/Save";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import { useSnackbar } from "notistack";

export default function ArticleEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { dark } = useThemeMode();
  const isEditing = Boolean(id);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [fixEquations, setFixEquations] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [fixing, setFixing] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    api.getArticle(id).then(article => {
      if (cancelled) return;
      setTitle(article.title);
      setContent(article.content);
      setLoaded(true);
    }).catch(() => {
      if (!cancelled) setError("Failed to load article");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [id]);

  async function handlePaste(e: React.ClipboardEvent) {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of items) {
      if (item.type.startsWith("image/")) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) continue;

        setUploading(true);
        try {
          const result = await api.uploadImage(file);
          const imageMarkdown = `![image](${result.url})`;
          setContent((prev) => {
            const ta = getTextArea();
            if (ta) {
              const pos = ta.selectionStart;
              return prev.substring(0, pos) + imageMarkdown + prev.substring(pos);
            }
            return prev + "\n" + imageMarkdown;
          });
          enqueueSnackbar("Image uploaded", { variant: "success", autoHideDuration: 2000 });
        } catch {
          enqueueSnackbar("Image upload failed", { variant: "error" });
        }
        setUploading(false);
        break;
      }
    }
  }

  function getTextArea(): HTMLTextAreaElement | null {
    return document.querySelector("textarea.w-md-editor-text-input") || document.querySelector(".w-md-editor textarea") || null;
  }

  async function handleSave() {
    if (!content.trim()) return;
    setLoading(true);
    setError("");
    try {
      if (isEditing) {
        await api.updateArticle(id!, { title, content, fix_equations: fixEquations || undefined });
        enqueueSnackbar("Article updated", { variant: "success" });
        navigate(`/article/${id}`);
      } else {
        const article = await api.createArticle({ content, fix_equations: fixEquations || undefined });
        enqueueSnackbar("Article created", { variant: "success" });
        navigate(`/article/${article.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setLoading(false);
    }
  }

  const canSave = isEditing
    ? loading || !content.trim() || !title.trim()
    : loading || !content.trim();

  async function handleFixEquation() {
    const ta = getTextArea();
    if (!ta) {
      enqueueSnackbar("Could not find editor textarea", { variant: "error" });
      return;
    }
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    if (s === e) {
      enqueueSnackbar("Select an equation in the editor first", { variant: "info", autoHideDuration: 3000 });
      return;
    }
    const selected = content.substring(s, e);
    if (!selected.trim()) return;

    setFixing(true);
    try {
      const res = await api.fixEquation(selected);
      const newContent = content.substring(0, s) + res.fixed + content.substring(e);
      setContent(newContent);
      enqueueSnackbar("Equation fixed", { variant: "success", autoHideDuration: 2000 });
    } catch {
      enqueueSnackbar("Failed to fix equation", { variant: "error" });
    }
    setFixing(false);
  }

  if (isEditing && loading && !loaded) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress sx={{ color: "var(--accent-purple)" }} />
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 1200, mx: "auto" }} data-color-mode={dark ? "dark" : "light"}>
      <Paper className="glass-panel" sx={{ p: 4, borderRadius: "24px", mb: 4, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 4 }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, mb: 2, display: "flex", alignItems: "center", gap: 1.5 }}>
            <EditNoteOutlinedIcon sx={{ fontSize: 32, color: "var(--accent-blue)" }} />
            {isEditing ? "Edit Article" : "New Article"}
          </Typography>

          {isEditing ? (
            <TextField
              fullWidth
              placeholder="Article Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              sx={{ 
                "& .MuiOutlinedInput-root": { 
                  borderRadius: "16px", 
                  bgcolor: "rgba(0,0,0,0.2)",
                  fontSize: "1.2rem",
                  fontWeight: 600,
                  "&.Mui-focused": { bgcolor: "rgba(0,0,0,0.3)" }
                } 
              }}
            />
          ) : (
            <Alert severity="info" icon={<AutoFixHighIcon />} sx={{ borderRadius: "12px", bgcolor: "rgba(56,189,248,0.1)", color: "#7dd3fc", border: "1px solid rgba(56,189,248,0.2)" }}>
              Title will be auto-generated from your content
            </Alert>
          )}

          {error && <Alert severity="error" sx={{ mt: 2, borderRadius: "12px" }}>{error}</Alert>}
        </Box>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, alignItems: "flex-end" }}>
          <Button
            variant="contained"
            size="large"
            startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <SaveIcon />}
            onClick={handleSave}
            disabled={canSave}
            sx={{ background: "var(--gradient-primary)", borderRadius: "16px", px: 4, py: 1.5, fontWeight: 700, fontSize: "1.1rem", boxShadow: "0 8px 20px rgba(139,92,246,0.3)" }}
          >
            {loading ? "Saving..." : "Save"}
          </Button>

          <Box sx={{ display: "flex", alignItems: "center", gap: 2, bgcolor: "rgba(0,0,0,0.2)", p: 1, borderRadius: "16px", border: "1px solid var(--border)" }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={fixEquations}
                  onChange={(e) => setFixEquations(e.target.checked)}
                  icon={<FunctionsIcon sx={{ color: "text.disabled" }} />}
                  checkedIcon={<FunctionsIcon sx={{ color: "var(--accent-purple)" }} />}
                />
              }
              label={
                <Typography variant="body2" sx={{ fontWeight: 600, color: "text.secondary" }}>
                  Auto-fix equations
                </Typography>
              }
              sx={{ m: 0, pl: 1, pr: 2 }}
            />
            <Tooltip title="Select equation text in the editor, then click this to fix it with LLM">
              <Button
                size="small"
                variant="outlined"
                startIcon={fixing ? <CircularProgress size={14} /> : <FunctionsIcon />}
                onClick={handleFixEquation}
                disabled={fixing}
                sx={{ borderRadius: "12px", borderColor: "var(--border)", color: "text.secondary", "&:hover": { borderColor: "var(--accent-blue)", color: "var(--accent-blue)", bgcolor: "rgba(56,189,248,0.1)" } }}
              >
                {fixing ? "Fixing..." : "Fix (Select)"}
              </Button>
            </Tooltip>
          </Box>
        </Box>
      </Paper>

      <Paper className="glass-card" sx={{ borderRadius: "24px", overflow: "hidden", border: "1px solid var(--border)", display: "flex", flexDirection: "column" }} onPaste={handlePaste}>
        {uploading && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, p: 2, borderBottom: "1px solid var(--border)", bgcolor: "rgba(139,92,246,0.1)" }}>
            <CircularProgress size={16} sx={{ color: "var(--accent-purple)" }} />
            <Typography variant="caption" sx={{ fontWeight: 600, color: "var(--accent-purple)" }}>Uploading image...</Typography>
          </Box>
        )}
        <Box sx={{ 
          "& .w-md-editor": { 
            borderRadius: "0 !important", 
            border: "none !important",
            boxShadow: "none !important",
            bgcolor: "transparent !important",
          },
          "& .w-md-editor-toolbar": {
            bgcolor: "rgba(0,0,0,0.3) !important",
            borderBottom: "1px solid var(--border) !important",
          },
          "& .w-md-editor-content": {
            bgcolor: "transparent !important",
          },
          "& .w-md-editor-text-input": {
            color: "text.primary !important",
          },
          "& .wmde-markdown": {
            bgcolor: "transparent !important",
            color: "text.secondary !important",
          }
        }}>
          <MDEditor value={content} onChange={(v) => setContent(v || "")} height={700} />
        </Box>
      </Paper>
    </Box>
  );
}
