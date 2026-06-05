import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, type ChatSessionResponse, type ChatMessageResponse, type ChatFolderResponse } from "../api/client";
import MarkdownPreview from "../components/MarkdownPreview";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import IconButton from "@mui/material/IconButton";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import InputBase from "@mui/material/InputBase";
import Tooltip from "@mui/material/Tooltip";
import Collapse from "@mui/material/Collapse";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import ChatBubbleOutlineOutlinedIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import StarOutlinedIcon from "@mui/icons-material/StarOutlined";
import StarBorderOutlinedIcon from "@mui/icons-material/StarBorderOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import CreateNewFolderOutlinedIcon from "@mui/icons-material/CreateNewFolderOutlined";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import CheckOutlinedIcon from "@mui/icons-material/CheckOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import { useSnackbar } from "notistack";

interface LocalMessage {
  role: "user" | "assistant";
  content: string;
  sources?: { id: string; title: string; score: number }[];
  loading?: boolean;
}

function groupSessionsByDate(sessions: ChatSessionResponse[]): { label: string; sessions: ChatSessionResponse[] }[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const weekAgo = new Date(today.getTime() - 7 * 86400000);

  const groups = { Today: [] as ChatSessionResponse[], Yesterday: [] as ChatSessionResponse[], "This Week": [] as ChatSessionResponse[], Older: [] as ChatSessionResponse[] };
  for (const s of sessions) {
    const d = new Date(s.updated_at);
    if (d >= today) groups.Today.push(s);
    else if (d >= yesterday) groups.Yesterday.push(s);
    else if (d >= weekAgo) groups["This Week"].push(s);
    else groups.Older.push(s);
  }
  return Object.entries(groups)
    .filter(([, v]) => v.length > 0)
    .map(([label, sessions]) => ({ label, sessions }));
}

export default function ChatPage() {
  const { enqueueSnackbar } = useSnackbar();
  const [sessions, setSessions] = useState<ChatSessionResponse[]>([]);
  const [folders, setFolders] = useState<ChatFolderResponse[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [newFolderDialog, setNewFolderDialog] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([api.listChatSessions(), api.listChatFolders()]).then(([s, f]) => {
      setSessions(s);
      setFolders(f);
      setSessionsLoading(false);
      if (s.length > 0 && s[0]) loadSession(s[0].id);
    }).catch(() => setSessionsLoading(false));
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function loadSession(sessionId: string) {
    setActiveSessionId(sessionId);
    const msgs = await api.getChatMessages(sessionId);
    setMessages(msgs.map((m: ChatMessageResponse) => ({
      role: m.role, content: m.content, sources: m.sources || undefined,
    })));
  }

  async function handleNewChat() {
    const cs = await api.createChatSession();
    setSessions(prev => [cs, ...prev]);
    setActiveSessionId(cs.id);
    setMessages([]);
  }

  async function handleSend() {
    const query = input.trim();
    if (!query || loading) return;
    setInput("");

    let sessionId = activeSessionId;
    if (!sessionId) {
      const cs = await api.createChatSession();
      sessionId = cs.id;
      setSessions(prev => [cs, ...prev]);
      setActiveSessionId(sessionId);
    }

    setMessages(prev => [...prev, { role: "user", content: query }, { role: "assistant", content: "", loading: true }]);
    setLoading(true);

    try {
      let fullContent = "";
      let sources: { id: string; title: string; score: number }[] = [];
      for await (const event of api.streamRAG(query, sessionId)) {
        if (event.type === "chunk") {
          fullContent += event.content;
          const current = fullContent;
          setMessages(prev => [...prev.slice(0, -1), { role: "assistant", content: current }]);
        } else if (event.type === "sources") {
          sources = event.sources;
        }
      }
      setMessages(prev => [...prev.slice(0, -1), { role: "assistant", content: fullContent, sources }]);
      setSessions(prev =>
        prev.map(s => (s.id === sessionId ? { ...s, title: s.title === "New Chat" ? query.slice(0, 50) : s.title, updated_at: new Date().toISOString() } : s))
      );
    } catch {
      setMessages(prev => [...prev.slice(0, -1), { role: "assistant", content: "Sorry, something went wrong. Please try again." }]);
      enqueueSnackbar("Failed to get response", { variant: "error" });
    }
    setLoading(false);
  }

  async function handleDeleteSession() {
    if (!deleteTarget) return;
    try {
      await api.deleteChatSession(deleteTarget);
      setSessions(prev => prev.filter(s => s.id !== deleteTarget));
      if (activeSessionId === deleteTarget) { setActiveSessionId(null); setMessages([]); }
    } catch { enqueueSnackbar("Failed to delete session", { variant: "error" }); }
    setDeleteTarget(null);
  }

  async function handleToggleStar(sessionId: string, e: React.MouseEvent) {
    e.stopPropagation();
    try {
      const updated = await api.toggleChatStar(sessionId);
      setSessions(prev => prev.map(s => s.id === sessionId ? updated : s));
    } catch { enqueueSnackbar("Failed to update", { variant: "error" }); }
  }

  async function handleRename(sessionId: string) {
    if (!editTitle.trim()) { setEditingSessionId(null); return; }
    try {
      const updated = await api.renameChatSession(sessionId, editTitle.trim());
      setSessions(prev => prev.map(s => s.id === sessionId ? updated : s));
    } catch { enqueueSnackbar("Failed to rename", { variant: "error" }); }
    setEditingSessionId(null);
  }

  async function handleCreateFolder() {
    if (!newFolderName.trim()) return;
    try {
      const folder = await api.createChatFolder(newFolderName.trim());
      setFolders(prev => [...prev, folder]);
      setNewFolderName("");
      setNewFolderDialog(false);
    } catch { enqueueSnackbar("Failed to create folder", { variant: "error" }); }
  }

  async function handleDeleteFolder(folderId: string) {
    try {
      await api.deleteChatFolder(folderId);
      setFolders(prev => prev.filter(f => f.id !== folderId));
      setSessions(prev => prev.map(s => s.folder_id === folderId ? { ...s, folder_id: null } : s));
    } catch { enqueueSnackbar("Failed to delete folder", { variant: "error" }); }
  }


  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  }

  // Filter sessions
  const filteredSessions = searchQuery
    ? sessions.filter(s => s.title.toLowerCase().includes(searchQuery.toLowerCase()))
    : sessions;

  const starred = filteredSessions.filter(s => s.is_starred && !s.folder_id);
  const unfolderedUnstarred = filteredSessions.filter(s => !s.is_starred && !s.folder_id);
  const dateGroups = groupSessionsByDate(unfolderedUnstarred);

  function renderSession(s: ChatSessionResponse) {
    const isEditing = editingSessionId === s.id;
    return (
      <Box
        key={s.id}
        onClick={() => !isEditing && loadSession(s.id)}
        sx={{
          p: 1.5, mb: 0.5, borderRadius: "12px", cursor: "pointer",
          display: "flex", alignItems: "center", gap: 1,
          bgcolor: activeSessionId === s.id ? "rgba(139,92,246,0.15)" : "transparent",
          border: activeSessionId === s.id ? "1px solid rgba(139,92,246,0.3)" : "1px solid transparent",
          transition: "all 0.2s",
          "&:hover": { bgcolor: activeSessionId === s.id ? "rgba(139,92,246,0.15)" : "rgba(255,255,255,0.05)" },
          "&:hover .session-actions": { opacity: 1 },
        }}
      >
        <ChatBubbleOutlineOutlinedIcon sx={{ fontSize: 18, color: activeSessionId === s.id ? "var(--accent-purple)" : "text.secondary", flexShrink: 0 }} />
        {isEditing ? (
          <Box sx={{ flex: 1, display: "flex", gap: 0.5 }}>
            <InputBase
              value={editTitle}
              onChange={e => setEditTitle(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") handleRename(s.id); if (e.key === "Escape") setEditingSessionId(null); }}
              autoFocus
              sx={{ flex: 1, fontSize: 13, color: "text.primary", px: 1, borderRadius: "6px", bgcolor: "rgba(0,0,0,0.3)" }}
            />
            <IconButton size="small" onClick={() => handleRename(s.id)} sx={{ color: "success.main" }}><CheckOutlinedIcon sx={{ fontSize: 16 }} /></IconButton>
            <IconButton size="small" onClick={() => setEditingSessionId(null)} sx={{ color: "text.secondary" }}><CloseOutlinedIcon sx={{ fontSize: 16 }} /></IconButton>
          </Box>
        ) : (
          <Typography variant="body2" sx={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: activeSessionId === s.id ? 600 : 500, color: activeSessionId === s.id ? "text.primary" : "text.secondary", fontSize: 13 }}>
            {s.title}
          </Typography>
        )}
        <Box className="session-actions" sx={{ display: "flex", gap: 0, opacity: 0, transition: "opacity 0.2s", flexShrink: 0 }}>
          <IconButton size="small" onClick={e => handleToggleStar(s.id, e)} sx={{ color: s.is_starred ? "#fcd34d" : "text.disabled", p: 0.5 }}>
            {s.is_starred ? <StarOutlinedIcon sx={{ fontSize: 16 }} /> : <StarBorderOutlinedIcon sx={{ fontSize: 16 }} />}
          </IconButton>
          <IconButton size="small" onClick={e => { e.stopPropagation(); setEditingSessionId(s.id); setEditTitle(s.title); }} sx={{ color: "text.disabled", p: 0.5 }}>
            <EditOutlinedIcon sx={{ fontSize: 16 }} />
          </IconButton>
          <IconButton size="small" onClick={e => { e.stopPropagation(); setDeleteTarget(s.id); }} sx={{ color: "text.disabled", "&:hover": { color: "error.main" }, p: 0.5 }}>
            <DeleteOutlinedIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", height: "calc(100vh - 64px)", gap: 3, p: 2 }}>
      {/* Sidebar */}
      <Paper className="glass-panel" sx={{ width: 300, display: "flex", flexDirection: "column", borderRadius: "24px", overflow: "hidden" }}>
        <Box sx={{ p: 2, borderBottom: "1px solid var(--border)" }}>
          <Button variant="contained" fullWidth startIcon={<AddOutlinedIcon />} onClick={handleNewChat} size="large"
            sx={{ background: "var(--gradient-primary)", borderRadius: "12px", py: 1.5, fontWeight: 600, mb: 1.5 }}>
            New Chat
          </Button>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Box sx={{ flex: 1, display: "flex", alignItems: "center", bgcolor: "rgba(255,255,255,0.03)", borderRadius: "10px", border: "1px solid var(--border)", px: 1.5 }}>
              <SearchOutlinedIcon sx={{ fontSize: 18, color: "text.disabled", mr: 1 }} />
              <InputBase placeholder="Search chats..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} sx={{ flex: 1, fontSize: 13 }} />
            </Box>
            <Tooltip title="New Folder">
              <IconButton size="small" onClick={() => setNewFolderDialog(true)} sx={{ color: "text.secondary", border: "1px solid var(--border)", borderRadius: "10px" }}>
                <CreateNewFolderOutlinedIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
        <Box sx={{ flex: 1, overflow: "auto", p: 1.5 }}>
          {sessionsLoading && <Box sx={{ textAlign: "center", py: 4 }}><CircularProgress size={32} sx={{ color: "var(--accent-purple)" }} /></Box>}

          {/* Starred */}
          {starred.length > 0 && (
            <>
              <Typography variant="caption" sx={{ color: "text.disabled", fontWeight: 700, letterSpacing: "0.1em", display: "block", mb: 1, px: 1 }}>
                ⭐ STARRED
              </Typography>
              {starred.map(renderSession)}
            </>
          )}

          {/* Folders */}
          {folders.map(folder => {
            const folderSessions = filteredSessions.filter(s => s.folder_id === folder.id);
            const isExpanded = expandedFolders.has(folder.id);
            return (
              <Box key={folder.id} sx={{ mb: 1 }}>
                <Box
                  onClick={() => setExpandedFolders(prev => { const n = new Set(prev); if (n.has(folder.id)) n.delete(folder.id); else n.add(folder.id); return n; })}
                  sx={{
                    display: "flex", alignItems: "center", gap: 1, px: 1, py: 0.75,
                    cursor: "pointer", borderRadius: "8px", "&:hover": { bgcolor: "rgba(255,255,255,0.05)" },
                    "&:hover .folder-delete": { opacity: 1 },
                  }}
                >
                  {isExpanded ? <ExpandMoreIcon sx={{ fontSize: 18, color: "text.secondary" }} /> : <ExpandLessIcon sx={{ fontSize: 18, color: "text.secondary", transform: "rotate(-90deg)" }} />}
                  <FolderOutlinedIcon sx={{ fontSize: 18, color: "var(--accent-purple)" }} />
                  <Typography variant="caption" sx={{ fontWeight: 700, color: "text.secondary", letterSpacing: "0.05em", flex: 1 }}>
                    {folder.name.toUpperCase()} ({folderSessions.length})
                  </Typography>
                  <IconButton className="folder-delete" size="small" onClick={e => { e.stopPropagation(); handleDeleteFolder(folder.id); }}
                    sx={{ opacity: 0, color: "text.disabled", "&:hover": { color: "error.main" }, p: 0.25 }}>
                    <DeleteOutlinedIcon sx={{ fontSize: 14 }} />
                  </IconButton>
                </Box>
                <Collapse in={isExpanded}>
                  <Box sx={{ pl: 1.5 }}>
                    {folderSessions.map(renderSession)}
                  </Box>
                </Collapse>
              </Box>
            );
          })}

          {/* Date-grouped unfoldered sessions */}
          {dateGroups.map(({ label, sessions: groupSessions }) => (
            <Box key={label}>
              <Typography variant="caption" sx={{ color: "text.disabled", fontWeight: 700, letterSpacing: "0.1em", display: "block", mb: 1, mt: 2, px: 1 }}>
                {label.toUpperCase()}
              </Typography>
              {groupSessions.map(renderSession)}
            </Box>
          ))}
        </Box>
      </Paper>

      {/* Main Chat Area */}
      <Paper className="glass-panel" sx={{ flex: 1, display: "flex", flexDirection: "column", borderRadius: "24px", overflow: "hidden" }}>
        {messages.length === 0 && !loading ? (
          <Box sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, color: "text.secondary" }}>
            <Box sx={{ width: 80, height: 80, borderRadius: "50%", background: "var(--gradient-primary)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 0 40px rgba(139,92,246,0.4)" }}>
              <AutoAwesomeOutlinedIcon sx={{ fontSize: 40, color: "#fff" }} />
            </Box>
            <Typography variant="h4" sx={{ fontWeight: 700, color: "text.primary" }}>How can I help you today?</Typography>
            <Typography variant="body1">Ask questions about your knowledge base, and I'll find the answers.</Typography>
            <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", justifyContent: "center", mt: 2, maxWidth: 500 }}>
              {["Summarize my recent notes", "What are the key concepts?", "Compare topics across articles"].map(prompt => (
                <Chip key={prompt} label={prompt} clickable onClick={() => { setInput(prompt); }}
                  sx={{ bgcolor: "rgba(139,92,246,0.1)", color: "#a78bfa", border: "1px solid rgba(139,92,246,0.2)", fontWeight: 500, "&:hover": { bgcolor: "rgba(139,92,246,0.2)" } }} />
              ))}
            </Box>
          </Box>
        ) : (
          <Box sx={{ flex: 1, overflow: "auto", px: { xs: 2, md: 6 }, py: 4 }}>
            {messages.map((msg, i) => (
              <Box key={`${msg.role}-${i}`} sx={{ mb: 4, display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
                <Box sx={{ maxWidth: "80%" }}>
                  {msg.role === "user" ? (
                    <Box sx={{ p: 2.5, borderRadius: "24px 24px 4px 24px", background: "var(--gradient-primary)", color: "#fff", boxShadow: "0 8px 24px rgba(139,92,246,0.25)" }}>
                      <Typography variant="body1" sx={{ whiteSpace: "pre-wrap", fontWeight: 500, lineHeight: 1.6 }}>{msg.content}</Typography>
                    </Box>
                  ) : msg.loading ? (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 2, py: 2, px: 3, bgcolor: "rgba(255,255,255,0.03)", borderRadius: "24px 24px 24px 4px", border: "1px solid var(--border)" }}>
                      <CircularProgress size={24} sx={{ color: "var(--accent-purple)" }} />
                      <Typography variant="body1" sx={{ fontWeight: 500, color: "text.secondary" }}>Analyzing your knowledge base...</Typography>
                    </Box>
                  ) : (
                    <Box sx={{ p: 3, borderRadius: "24px 24px 24px 4px", bgcolor: "rgba(255,255,255,0.03)", border: "1px solid var(--border)", boxShadow: "0 4px 20px rgba(0,0,0,0.1)" }}>
                      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 2 }}>
                        <Box sx={{ flex: 1, "& p": { mt: 0, mb: 2, lineHeight: 1.7 }, "& ul, & ol": { mt: 1, mb: 2, pl: 3 }, "& li": { mb: 1, lineHeight: 1.7 } }}>
                          <MarkdownPreview content={msg.content} />
                        </Box>
                        <Tooltip title="Copy Answer">
                          <IconButton
                            size="small"
                            onClick={() => {
                              navigator.clipboard.writeText(msg.content);
                              enqueueSnackbar("Answer copied to clipboard", { variant: "success", autoHideDuration: 2000 });
                            }}
                            sx={{ color: "text.disabled", "&:hover": { color: "var(--accent-purple)", bgcolor: "rgba(139,92,246,0.1)" } }}
                          >
                            <ContentCopyOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                      {msg.sources && msg.sources.length > 0 && (
                        <Box sx={{ mt: 3, pt: 2, borderTop: "1px dashed var(--border)" }}>
                          <Typography variant="caption" sx={{ mb: 1.5, display: "block", fontWeight: 700, letterSpacing: "0.05em", color: "text.secondary" }}>SOURCES</Typography>
                          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                            {msg.sources.map(s => (
                              <Chip key={s.id} label={s.title} size="small" clickable component={Link} to={`/article/${s.id}`}
                                sx={{ bgcolor: "rgba(139,92,246,0.1)", color: "#a78bfa", fontWeight: 600, border: "1px solid rgba(139,92,246,0.2)", "&:hover": { bgcolor: "rgba(139,92,246,0.2)" } }} />
                            ))}
                          </Box>
                        </Box>
                      )}
                    </Box>
                  )}
                </Box>
              </Box>
            ))}
            <div ref={messagesEndRef} />
          </Box>
        )}

        {/* Input Area */}
        <Box sx={{ p: 3, borderTop: "1px solid var(--border)", bgcolor: "rgba(0,0,0,0.2)" }}>
          <Box sx={{ display: "flex", gap: 2, maxWidth: 900, mx: "auto", width: "100%", position: "relative" }}>
            <TextField fullWidth multiline maxRows={4} placeholder="Ask anything about your notes..."
              value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyDown} disabled={loading}
              sx={{
                "& .MuiOutlinedInput-root": {
                  borderRadius: "24px", bgcolor: "rgba(255,255,255,0.03)", pr: 8, py: 1.5, fontSize: "1.05rem",
                  transition: "all 0.3s", border: "1px solid var(--border)",
                  "&:hover": { borderColor: "rgba(255,255,255,0.2)" },
                  "&.Mui-focused": { borderColor: "var(--accent-purple)", boxShadow: "0 0 20px rgba(139,92,246,0.15)" }
                },
                "& .MuiOutlinedInput-notchedOutline": { border: "none" }
              }}
            />
            <IconButton onClick={handleSend} disabled={loading || !input.trim()}
              sx={{
                position: "absolute", right: 12, bottom: 12,
                background: "var(--gradient-primary)", color: "white",
                "&:hover": { filter: "brightness(1.1)" },
                "&:disabled": { background: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.3)" },
                borderRadius: "16px", width: 44, height: 44,
                boxShadow: loading || !input.trim() ? "none" : "0 4px 14px rgba(139,92,246,0.4)"
              }}
            >
              <SendOutlinedIcon />
            </IconButton>
          </Box>
        </Box>
      </Paper>

      {/* Delete Dialog */}
      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}
        slotProps={{ paper: { sx: { borderRadius: "24px", bgcolor: "var(--bg-card)", backgroundImage: "none", border: "1px solid var(--border)" } } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Chat?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">This will permanently delete this conversation and all its messages.</Typography>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setDeleteTarget(null)} sx={{ borderRadius: "12px", color: "text.secondary" }}>Cancel</Button>
          <Button onClick={handleDeleteSession} color="error" variant="contained" sx={{ borderRadius: "12px", px: 3 }}>Delete</Button>
        </DialogActions>
      </Dialog>

      {/* New Folder Dialog */}
      <Dialog open={newFolderDialog} onClose={() => setNewFolderDialog(false)}
        slotProps={{ paper: { sx: { borderRadius: "24px", bgcolor: "var(--bg-card)", backgroundImage: "none", border: "1px solid var(--border)", minWidth: 360 } } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>New Folder</DialogTitle>
        <DialogContent>
          <TextField fullWidth placeholder="Folder name..." value={newFolderName} onChange={e => setNewFolderName(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") handleCreateFolder(); }}
            autoFocus sx={{ mt: 1, "& .MuiOutlinedInput-root": { borderRadius: "12px" } }} />
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setNewFolderDialog(false)} sx={{ borderRadius: "12px", color: "text.secondary" }}>Cancel</Button>
          <Button onClick={handleCreateFolder} variant="contained" disabled={!newFolderName.trim()}
            sx={{ borderRadius: "12px", px: 3, background: "var(--gradient-primary)" }}>Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
