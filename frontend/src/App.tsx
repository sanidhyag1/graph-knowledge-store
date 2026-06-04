import React, { Suspense, Component, type ReactNode } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import MaterialThemeProvider from "./components/MaterialThemeProvider";
import Layout from "./components/Layout";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

const HomePage = React.lazy(() => import("./pages/HomePage"));
const ArticlesBrowsePage = React.lazy(() => import("./pages/ArticlesBrowsePage"));
const BookmarksPage = React.lazy(() => import("./pages/BookmarksPage"));
const EditorPage = React.lazy(() => import("./pages/EditorPage"));
const ArticlePage = React.lazy(() => import("./pages/ArticlePage"));
const SearchPage = React.lazy(() => import("./pages/SearchPage"));
const QuizPage = React.lazy(() => import("./pages/QuizPage"));
const StudyPage = React.lazy(() => import("./pages/StudyPage"));
const ChatPage = React.lazy(() => import("./pages/ChatPage"));
const LLMDashboardPage = React.lazy(() => import("./pages/LLMDashboardPage"));
const ObsidianPage = React.lazy(() => import("./pages/ObsidianPage"));
const NotFoundPage = React.lazy(() => import("./pages/NotFoundPage"));

function LoadingFallback() {
  return (
    <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", py: 8 }}>
      <CircularProgress sx={{ color: "var(--accent-purple)" }} />
    </Box>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", py: 10, gap: 2 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, color: "error.main" }}>
            Something went wrong
          </Typography>
          <Typography variant="body1" sx={{ color: "text.secondary" }}>
            {this.state.error?.message || "An unexpected error occurred."}
          </Typography>
          <Typography
            component="a"
            href="/"
            variant="body2"
            sx={{ color: "var(--accent-blue)", cursor: "pointer", "&:hover": { textDecoration: "underline" } }}
          >
            Go back home
          </Typography>
        </Box>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <MaterialThemeProvider>
      <BrowserRouter>
        <ErrorBoundary>
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/articles" element={<ArticlesBrowsePage />} />
                <Route path="/bookmarks" element={<BookmarksPage />} />
                <Route path="/editor" element={<EditorPage />} />
                <Route path="/editor/:id" element={<EditorPage />} />
                <Route path="/article/:id" element={<ArticlePage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/quiz" element={<QuizPage />} />
                <Route path="/study" element={<StudyPage />} />
                <Route path="/chat" element={<ChatPage />} />
                <Route path="/llm-monitor" element={<LLMDashboardPage />} />
                <Route path="/obsidian" element={<ObsidianPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </BrowserRouter>
    </MaterialThemeProvider>
  );
}
