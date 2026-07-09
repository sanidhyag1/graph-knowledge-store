import { useCallback, useEffect, useState } from "react";
import { useSnackbar } from "notistack";
import { api, type VaultEntry, type TrackedFile, type TrackedFolder, type ObsidianStatus } from "../api/client";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import Tooltip from "@mui/material/Tooltip";
import Link from "@mui/material/Link";

import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import SyncOutlinedIcon from "@mui/icons-material/SyncOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import LinkOutlinedIcon from "@mui/icons-material/LinkOutlined";
import DiamondOutlinedIcon from "@mui/icons-material/DiamondOutlined";
import NavigateNextOutlinedIcon from "@mui/icons-material/NavigateNextOutlined";

function statusChip(status: string) {
  switch (status) {
    case "synced":
      return <Chip label="Synced" size="small" icon={<CheckCircleOutlinedIcon />} sx={{ bgcolor: "rgba(34,197,94,0.15)", color: "#4ade80", border: "none", fontWeight: 600 }} />;
    case "pending":
      return <Chip label="Pending" size="small" icon={<SyncOutlinedIcon />} sx={{ bgcolor: "rgba(56,189,248,0.15)", color: "#38bdf8", border: "none", fontWeight: 600 }} />;
    case "missing":
      return <Chip label="Missing" size="small" icon={<WarningAmberOutlinedIcon />} sx={{ bgcolor: "rgba(251,191,36,0.15)", color: "#fbbf24", border: "none", fontWeight: 600 }} />;
    case "error":
      return <Chip label="Error" size="small" icon={<ErrorOutlineOutlinedIcon />} sx={{ bgcolor: "rgba(248,113,113,0.15)", color: "#f87171", border: "none", fontWeight: 600 }} />;
    default:
      return <Chip label={status} size="small" variant="outlined" />;
  }
}

export default function ObsidianPage() {
  const { enqueueSnackbar } = useSnackbar();

  const [status, setStatus] = useState<ObsidianStatus | null>(null);
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [currentPath, setCurrentPath] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [tracked, setTracked] = useState<TrackedFile[]>([]);
  const [trackedFolders, setTrackedFolders] = useState<TrackedFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [attachmentPath, setAttachmentPath] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const s = await api.obsidianStatus();
      setStatus(s);
      setAttachmentPath(s.attachment_path || "");
    } catch {
      setStatus(null);
    }
  }, []);

  const loadEntries = useCallback(async (path: string) => {
    try {
      const data = await api.obsidianBrowse(path);
      setEntries(data.entries);
      setCurrentPath(data.current_path);
      setSelected(new Set());
    } catch {
      enqueueSnackbar("Failed to browse vault", { variant: "error" });
    }
  }, [enqueueSnackbar]);

  const loadTracked = useCallback(async () => {
    try {
      const data = await api.obsidianTracked();
      setTracked(data.files);
      setTrackedFolders(data.folders);
    } catch {
      enqueueSnackbar("Failed to load tracked items", { variant: "error" });
    }
  }, [enqueueSnackbar]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await Promise.all([loadStatus(), loadEntries(""), loadTracked()]);
      setLoading(false);
    })();
  }, [loadStatus, loadEntries, loadTracked]);

  function navigateTo(path: string) {
    loadEntries(path);
  }

  function toggleSelect(path: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function selectAllUntracked() {
    const untracked = entries.filter((e) => !e.is_dir && e.name.endsWith(".md") && !e.is_tracked);
    if (untracked.length === selected.size && untracked.every((e) => selected.has(e.path))) {
      setSelected(new Set());
    } else {
      setSelected(new Set(untracked.map((e) => e.path)));
    }
  }

  async function handleTrack() {
    if (selected.size === 0) return;
    setTracking(true);
    try {
      const paths = Array.from(selected);
      const files = paths.filter((p) => !entries.find((e) => e.path === p)?.is_dir);
      const folders = paths.filter((p) => entries.find((e) => e.path === p)?.is_dir);

      const res = await api.obsidianTrack(files, folders);
      enqueueSnackbar(`Tracked ${res.tracked} file(s) and ${res.tracked_folders} folder(s)`, { variant: "success" });
      setSelected(new Set());
      await Promise.all([loadEntries(currentPath), loadTracked(), loadStatus()]);
    } catch {
      enqueueSnackbar("Failed to track items", { variant: "error" });
    }
    setTracking(false);
  }

  async function handleUntrack(paths: string[], folders: string[] = []) {
    try {
      const res = await api.obsidianUntrack(paths, folders);
      enqueueSnackbar(`Untracked ${res.untracked} file(s) and ${res.untracked_folders} folder(s)`, { variant: "success" });
      await Promise.all([loadEntries(currentPath), loadTracked(), loadStatus()]);
    } catch {
      enqueueSnackbar("Failed to untrack items", { variant: "error" });
    }
  }

  async function handleSync() {
    setSyncing(true);
    try {
      const res = await api.obsidianSync();
      if (res.queued) {
        enqueueSnackbar("Vault sync queued — check the background jobs panel for progress", {
          variant: "info",
          autoHideDuration: 6000,
        });
      } else {
        enqueueSnackbar(res.message, { variant: "warning" });
      }
    } catch {
      enqueueSnackbar("Failed to queue vault sync", { variant: "error" });
    }
    setSyncing(false);
  }

  async function handleSaveSettings() {
    setSavingSettings(true);
    try {
      await api.obsidianUpdateSettings({ attachment_path: attachmentPath });
      enqueueSnackbar("Settings saved", { variant: "success" });
      await loadStatus();
    } catch {
      enqueueSnackbar("Failed to save settings", { variant: "error" });
    }
    setSavingSettings(false);
  }

  const breadcrumbParts = currentPath ? currentPath.split("/").filter(Boolean) : [];

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress sx={{ color: "var(--accent-purple)" }} />
      </Box>
    );
  }

  if (!status?.configured) {
    return (
      <Box sx={{ maxWidth: 700, mx: "auto", mt: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 3, display: "flex", alignItems: "center", gap: 1.5 }}>
          <DiamondOutlinedIcon sx={{ color: "var(--accent-purple)", fontSize: 32 }} />
          Obsidian Vault
        </Typography>
        <Alert severity="info" sx={{ mb: 2, borderRadius: "12px", background: "rgba(56, 189, 248, 0.1)", color: "#38bdf8", border: "1px solid rgba(56, 189, 248, 0.2)" }}>
          Obsidian vault is not configured. Set the <strong>OBSIDIAN_VAULT_PATH</strong> environment variable on the server to enable this feature.
        </Alert>
      </Box>
    );
  }

  const untrackedMdFiles = entries.filter((e) => !e.is_dir && e.name.endsWith(".md") && !e.is_tracked);

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 4, display: "flex", alignItems: "center", gap: 1.5 }}>
        <DiamondOutlinedIcon sx={{ color: "var(--accent-purple)", fontSize: 32 }} />
        Obsidian Vault
      </Typography>

      {/* Settings Strip */}
      <Box className="glass-panel" sx={{ p: 2, mb: 4, borderRadius: "16px", display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>Vault Path</Typography>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>{status.vault_path}</Typography>
        </Box>
        <Box>
          <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>Sync Interval</Typography>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>{status.sync_interval_minutes} min</Typography>
        </Box>
        <Box>
          <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>Last Sync</Typography>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {status.last_sync_at ? new Date(status.last_sync_at).toLocaleString() : "Never"}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "flex-end", gap: 1, ml: "auto" }}>
          <TextField
            label="Attachment Path"
            size="small"
            value={attachmentPath}
            onChange={(e) => setAttachmentPath(e.target.value)}
            placeholder="attachments"
            sx={{ width: 180 }}
            slotProps={{ input: { sx: { borderRadius: "8px" } } }}
          />
          <Button
            size="small"
            variant="outlined"
            onClick={handleSaveSettings}
            disabled={savingSettings}
            sx={{ height: 40, borderRadius: "8px" }}
          >
            {savingSettings ? "Saving..." : "Save"}
          </Button>
        </Box>
      </Box>

      {/* Two-Panel Layout */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 4 }}>
        {/* Left Panel — Vault Browser */}
        <Paper className="glass-card" elevation={0} sx={{ p: 3, borderRadius: "20px", display: "flex", flexDirection: "column", height: 600 }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>Vault Browser</Typography>
            <Button
              size="small"
              variant="contained"
              onClick={handleTrack}
              disabled={selected.size === 0 || tracking}
              sx={{ background: "var(--gradient-primary)", borderRadius: "8px", fontWeight: 600 }}
              startIcon={tracking ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {tracking ? "Tracking..." : `Track Selected (${selected.size})`}
            </Button>
          </Box>

          <Breadcrumbs separator={<NavigateNextOutlinedIcon fontSize="small" sx={{ color: "text.disabled" }} />} sx={{ mb: 2 }}>
            <Link
              component="button"
              underline="hover"
              color={currentPath ? "text.secondary" : "text.primary"}
              sx={{ fontWeight: currentPath ? 500 : 700, fontSize: "0.85rem", cursor: "pointer" }}
              onClick={() => navigateTo("")}
            >
              Vault Root
            </Link>
            {breadcrumbParts.map((part, idx) => {
              const path = breadcrumbParts.slice(0, idx + 1).join("/");
              const isLast = idx === breadcrumbParts.length - 1;
              return (
                <Link
                  key={path}
                  component="button"
                  underline="hover"
                  color={isLast ? "text.primary" : "text.secondary"}
                  sx={{ fontWeight: isLast ? 700 : 500, fontSize: "0.85rem", cursor: "pointer" }}
                  onClick={() => navigateTo(path)}
                >
                  {part}
                </Link>
              );
            })}
          </Breadcrumbs>

          {untrackedMdFiles.length > 0 && (
            <Box sx={{ display: "flex", alignItems: "center", mb: 2, ml: -0.5, bgcolor: "rgba(255,255,255,0.02)", p: 0.5, borderRadius: 2 }}>
              <Checkbox
                size="small"
                checked={untrackedMdFiles.length > 0 && untrackedMdFiles.every((e) => selected.has(e.path))}
                indeterminate={selected.size > 0 && selected.size < untrackedMdFiles.length}
                onChange={selectAllUntracked}
              />
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
                Select all .md files ({untrackedMdFiles.length})
              </Typography>
            </Box>
          )}

          <Box sx={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 0.5, pr: 1 }}>
            {entries.length === 0 ? (
              <Box sx={{ m: "auto", textAlign: "center" }}>
                <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic" }}>This folder is empty</Typography>
              </Box>
            ) : (
              entries.map((entry) => (
                <Box
                  key={entry.path}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    px: 1.5,
                    py: 1,
                    borderRadius: "10px",
                    cursor: entry.is_dir ? "pointer" : "default",
                    "&:hover": { bgcolor: "rgba(255,255,255,0.03)" },
                    transition: "background-color 0.15s",
                  }}
                  onClick={entry.is_dir ? () => navigateTo(entry.path) : undefined}
                >
                  <Box sx={{ display: "flex", alignItems: "center", width: 24, justifyContent: "center", mr: 1 }}>
                    {entry.is_tracked ? (
                      <CheckCircleOutlinedIcon sx={{ color: "success.main", fontSize: 20 }} />
                    ) : (entry.is_dir || entry.name.endsWith(".md")) ? (
                      <Checkbox
                        size="small"
                        checked={selected.has(entry.path)}
                        onChange={(e) => { e.stopPropagation(); toggleSelect(entry.path); }}
                        onClick={(e) => e.stopPropagation()}
                        sx={{ p: 0 }}
                      />
                    ) : null}
                  </Box>

                  {entry.is_dir ? (
                    <FolderOutlinedIcon sx={{ color: "warning.main", fontSize: 22 }} />
                  ) : entry.name.endsWith(".md") ? (
                    <InsertDriveFileOutlinedIcon sx={{ color: "text.primary", fontSize: 22 }} />
                  ) : (
                    <InsertDriveFileOutlinedIcon sx={{ color: "text.disabled", fontSize: 22 }} />
                  )}
                  <Typography
                    variant="body2"
                    sx={{
                      flex: 1,
                      fontWeight: entry.is_dir ? 500 : 400,
                      color: entry.is_dir ? "text.primary" : entry.name.endsWith(".md") ? "text.primary" : "text.disabled",
                    }}
                  >
                    {entry.name}
                  </Typography>
                  {entry.is_dir && (
                    <NavigateNextOutlinedIcon sx={{ fontSize: 18, color: "text.disabled" }} />
                  )}
                </Box>
              ))
            )}
          </Box>
        </Paper>

        {/* Right Panel — Tracked Files */}
        <Paper className="glass-card" elevation={0} sx={{ p: 3, borderRadius: "20px", display: "flex", flexDirection: "column", height: 600 }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Tracked Items</Typography>
              <Typography variant="body2" color="text.secondary">{status.tracked_count} files, {trackedFolders.length} folders</Typography>
            </Box>
            <Button
              size="small"
              variant="contained"
              startIcon={syncing ? <CircularProgress size={14} color="inherit" /> : <SyncOutlinedIcon />}
              onClick={handleSync}
              disabled={syncing || tracked.length === 0}
              sx={{ background: "var(--gradient-primary)", borderRadius: "8px", fontWeight: 600 }}
            >
              {syncing ? "Syncing..." : "Sync Now"}
            </Button>
          </Box>

          <Box sx={{ flex: 1, overflowY: "auto", mt: 1 }}>
            {(tracked.length === 0 && trackedFolders.length === 0) ? (
              <Box sx={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center" }}>
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center", maxWidth: 250 }}>
                  No tracked items yet. Use the vault browser to select and track files or folders.
                </Typography>
              </Box>
            ) : (
              <TableContainer sx={{ "&::-webkit-scrollbar": { width: 6 } }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600, bgcolor: "var(--bg-card)", borderBottom: "1px solid var(--border)" }}>Item</TableCell>
                      <TableCell sx={{ fontWeight: 600, bgcolor: "var(--bg-card)", borderBottom: "1px solid var(--border)" }}>Status</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600, bgcolor: "var(--bg-card)", borderBottom: "1px solid var(--border)" }}>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {trackedFolders.map((folder) => {
                      const foldername = folder.path.split("/").pop() || folder.path;
                      return (
                        <TableRow key={folder.id} hover sx={{ "& td": { borderBottom: "1px solid rgba(255,255,255,0.03)" } }}>
                          <TableCell sx={{ py: 1.5, display: "flex", alignItems: "center", gap: 1 }}>
                            <FolderOutlinedIcon sx={{ color: "warning.main", fontSize: 20 }} />
                            <Tooltip title={folder.path} arrow>
                              <Typography variant="body2" sx={{ fontWeight: 600, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {foldername}
                              </Typography>
                            </Tooltip>
                          </TableCell>
                          <TableCell sx={{ py: 1.5 }}><Chip label="Folder Sync" size="small" variant="outlined" sx={{ color: "warning.main", borderColor: "warning.main" }} /></TableCell>
                          <TableCell align="right" sx={{ py: 1.5 }}>
                            <Box sx={{ display: "flex", gap: 0.5, justifyContent: "flex-end" }}>
                              <Tooltip title="Untrack Folder" arrow>
                                <IconButton
                                  size="small"
                                  onClick={() => handleUntrack([], [folder.path])}
                                  sx={{ color: "error.main", opacity: 0.6, "&:hover": { opacity: 1, bgcolor: "rgba(244,63,94,0.1)" } }}
                                >
                                  <DeleteOutlinedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </Box>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {tracked.map((file) => {
                      const filename = file.relative_path.split("/").pop() || file.relative_path;
                      return (
                        <TableRow key={file.id} hover sx={{ "& td": { borderBottom: "1px solid rgba(255,255,255,0.03)" } }}>
                          <TableCell sx={{ py: 1.5 }}>
                            <Tooltip title={file.relative_path} arrow>
                              <Typography variant="body2" sx={{ fontWeight: 600, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {filename}
                              </Typography>
                            </Tooltip>
                            {file.last_synced_at && (
                              <Typography variant="caption" color="text.disabled" sx={{ display: "block", mt: 0.5 }}>
                                {new Date(file.last_synced_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell sx={{ py: 1.5 }}>{statusChip(file.status)}</TableCell>
                          <TableCell align="right" sx={{ py: 1.5 }}>
                            <Box sx={{ display: "flex", gap: 0.5, justifyContent: "flex-end" }}>
                              {file.article_id && (
                                <Tooltip title="View article" arrow>
                                  <IconButton
                                    size="small"
                                    onClick={() => window.open(`/article/${file.article_id}`, "_blank")}
                                    sx={{ color: "primary.main", "&:hover": { bgcolor: "rgba(139,92,246,0.1)" } }}
                                  >
                                    <LinkOutlinedIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              )}
                              <Tooltip title="Untrack File" arrow>
                                <IconButton
                                  size="small"
                                  onClick={() => handleUntrack([file.relative_path])}
                                  sx={{ color: "error.main", opacity: 0.6, "&:hover": { opacity: 1, bgcolor: "rgba(244,63,94,0.1)" } }}
                                >
                                  <DeleteOutlinedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </Box>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}
