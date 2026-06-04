import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useSnackbar } from "notistack";
import { api } from "../api/client";
import Drawer from "@mui/material/Drawer";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import Box from "@mui/material/Box";
import Badge from "@mui/material/Badge";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";

// Icons
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import QuizOutlinedIcon from "@mui/icons-material/QuizOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import FolderSpecialOutlinedIcon from "@mui/icons-material/FolderSpecialOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import PendingActionsOutlinedIcon from "@mui/icons-material/PendingActionsOutlined";
import AddBoxOutlinedIcon from "@mui/icons-material/AddBoxOutlined";
import MonitorHeartOutlinedIcon from "@mui/icons-material/MonitorHeartOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";

import ScrollButtons from "./ScrollButtons";
import SystemQueueDrawer from "./SystemQueueDrawer";

const ACTIVE_QUIZ_KEY = "active-quiz-id";

const PRIMARY_NAV = [
  { to: "/", label: "Dashboard", icon: <HomeOutlinedIcon />, end: true },
  { to: "/articles", label: "Articles", icon: <MenuBookOutlinedIcon />, end: false },
  { to: "/obsidian", label: "Obsidian", icon: <FolderSpecialOutlinedIcon />, end: false },
  { to: "/search", label: "Search", icon: <SearchOutlinedIcon />, end: false },
  { to: "/chat", label: "Ask AI", icon: <SmartToyOutlinedIcon />, end: false },
  { to: "/study", label: "Study", icon: <SchoolOutlinedIcon />, end: false },
  { to: "/quiz", label: "Quiz", icon: <QuizOutlinedIcon />, end: false },
];

const DRAWER_WIDTH = 68;

export default function Layout() {
  const [quizGenerating, setQuizGenerating] = useState(false);
  const [studyDue, setStudyDue] = useState(0);
  const [queueOpen, setQueueOpen] = useState(false);
  const [activeJobsCount, setActiveJobsCount] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const notifiedRef = useRef<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { enqueueSnackbar, closeSnackbar } = useSnackbar();

  // Settings Menu
  const [settingsAnchorEl, setSettingsAnchorEl] = useState<null | HTMLElement>(null);
  const openSettings = Boolean(settingsAnchorEl);

  useEffect(() => {
    let active = true;

    async function poll() {
      const id = localStorage.getItem(ACTIVE_QUIZ_KEY);
      if (!id) {
        setQuizGenerating(false);
        return;
      }

      try {
        const status = await api.getQuizStatus(id);
        if (!active) return;

        if (status.status === "ready" && notifiedRef.current !== id) {
          notifiedRef.current = id;
          setQuizGenerating(false);
          localStorage.removeItem(ACTIVE_QUIZ_KEY);

          if (!location.pathname.startsWith("/quiz")) {
            enqueueSnackbar("Your quiz is ready!", {
              variant: "success",
              autoHideDuration: 8000,
              action: (key) => (
                <Button color="inherit" size="small" onClick={() => { closeSnackbar(key); navigate("/quiz"); }}>
                  Go to Quiz
                </Button>
              ),
            });
          }
        } else if (status.status === "failed") {
          setQuizGenerating(false);
          localStorage.removeItem(ACTIVE_QUIZ_KEY);
        } else if (status.status === "generating") {
          setQuizGenerating(true);
        }
      } catch {
        if (!active) return;
        setQuizGenerating(false);
      }
    }

    poll();
    pollRef.current = setInterval(poll, 5000);

    return () => {
      active = false;
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [location.pathname, enqueueSnackbar, closeSnackbar, navigate]);

  useEffect(() => {
    let active = true;
    async function pollJobsAndDue() {
      try {
        const [jobs, dueRes] = await Promise.all([
          api.listJobs(),
          api.getDueCount(),
        ]);
        if (!active) return;
        const count = jobs.filter(j => j.status === "pending" || j.status === "processing").length;
        setActiveJobsCount(count);
        setStudyDue(dueRes.due_now + dueRes.new);
      } catch (err) {
        console.error("Failed to fetch jobs/due count:", err);
      }
    }
    pollJobsAndDue();
    const interval = setInterval(pollJobsAndDue, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [location.pathname]);

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: DRAWER_WIDTH,
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            py: 2,
            borderRight: "1px solid var(--border)",
            background: "var(--bg-primary)",
          },
        }}
      >
        <List sx={{ width: "100%", px: 1 }}>
          {PRIMARY_NAV.map(({ to, label, icon, end }) => {
            const isQuiz = to === "/quiz";
            const isStudy = to === "/study";
            return (
              <ListItem key={to} disablePadding sx={{ mb: 1 }}>
                <Tooltip title={label} placement="right" arrow>
                  <ListItemButton
                    component={NavLink}
                    to={to}
                    end={end}
                    sx={{
                      justifyContent: "center",
                      borderRadius: "12px",
                      px: 0,
                      py: 1.5,
                      "&.active": {
                        background: "var(--gradient-primary)",
                        color: "#fff",
                        boxShadow: "0 4px 12px rgba(99, 102, 241, 0.3)",
                        "& .MuiListItemIcon-root": { color: "#fff" },
                      },
                      "&:hover:not(.active)": {
                        bgcolor: "rgba(255,255,255,0.05)",
                      }
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 0, justifyContent: "center", color: "text.secondary" }}>
                      {isQuiz ? (
                        <Badge color="warning" variant="dot" invisible={!quizGenerating}>
                          {icon}
                        </Badge>
                      ) : isStudy ? (
                        <Badge color="error" badgeContent={studyDue} invisible={studyDue === 0}>
                          {icon}
                        </Badge>
                      ) : icon}
                    </ListItemIcon>
                  </ListItemButton>
                </Tooltip>
              </ListItem>
            );
          })}
        </List>

        <Box sx={{ mt: "auto", display: "flex", flexDirection: "column", gap: 2, alignItems: "center", pb: 2 }}>
          <Tooltip title="Background Jobs" placement="right" arrow>
            <IconButton aria-label="Background jobs" onClick={() => setQueueOpen(true)} sx={{ color: "text.secondary", "&:hover": { color: "primary.light" } }}>
              <Badge badgeContent={activeJobsCount} color="primary">
                <PendingActionsOutlinedIcon />
              </Badge>
            </IconButton>
          </Tooltip>

          <Tooltip title="Settings" placement="right" arrow>
            <IconButton aria-label="Settings" onClick={(e) => setSettingsAnchorEl(e.currentTarget)} sx={{ color: "text.secondary", "&:hover": { color: "primary.light" } }}>
              <SettingsOutlinedIcon />
            </IconButton>
          </Tooltip>
          <Menu
            anchorEl={settingsAnchorEl}
            open={openSettings}
            onClose={() => setSettingsAnchorEl(null)}
            anchorOrigin={{ vertical: "center", horizontal: "right" }}
            transformOrigin={{ vertical: "center", horizontal: "left" }}
            slotProps={{ paper: { 
              elevation: 8,
              sx: {
                mt: 1.5,
                ml: 2,
                borderRadius: "16px",
                minWidth: 180,
                bgcolor: "var(--bg-card)",
                border: "1px solid var(--border)",
                backgroundImage: "none",
              }
            } }}
          >
            <MenuItem component={NavLink} to="/editor" onClick={() => setSettingsAnchorEl(null)}>
              <ListItemIcon><AddBoxOutlinedIcon fontSize="small" /></ListItemIcon>
              Manual Article
            </MenuItem>
            <MenuItem component={NavLink} to="/llm-monitor" onClick={() => setSettingsAnchorEl(null)}>
              <ListItemIcon><MonitorHeartOutlinedIcon fontSize="small" /></ListItemIcon>
              LLM Dashboard
            </MenuItem>
          </Menu>
        </Box>
      </Drawer>

      <Box component="main" sx={{ flex: 1, overflow: "auto", bgcolor: "background.default" }}>
        <Box sx={location.pathname === "/chat" ? { height: "100%" } : { maxWidth: 1200, mx: "auto", p: 4 }}>
          <Outlet />
        </Box>
      </Box>
      
      <ScrollButtons />
      <SystemQueueDrawer open={queueOpen} onClose={() => setQueueOpen(false)} />
    </Box>
  );
}
