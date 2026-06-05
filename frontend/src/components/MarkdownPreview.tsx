import { useState, useCallback, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { useThemeMode } from "./MaterialThemeProvider";
import { IconButton, Tooltip } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import "katex/dist/katex.min.css";
import { api } from "../api/client";

function CodeBlock({
  className,
  children,
  ...props
}: {
  className?: string;
  children?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const text = String(children).replace(/\n$/, "");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="code-block-wrapper">
      <div className="code-block-header">
        {className?.replace("language-", "") && (
          <span className="code-block-lang">
            {className.replace("language-", "")}
          </span>
        )}
        <Tooltip title={copied ? "Copied!" : "Copy code"} arrow placement="top">
          <IconButton
            size="small"
            onClick={handleCopy}
            className="code-copy-btn"
            sx={{
              position: "absolute",
              top: 4,
              right: 4,
              opacity: 0,
              transition: "opacity 0.2s",
              color: copied ? "#4caf50" : "rgba(255,255,255,0.7)",
              "&:hover": {
                color: copied ? "#4caf50" : "#fff",
                backgroundColor: "rgba(255,255,255,0.1)",
              },
            }}
          >
            {copied ? (
              <CheckIcon sx={{ fontSize: 16 }} />
            ) : (
              <ContentCopyIcon sx={{ fontSize: 16 }} />
            )}
          </IconButton>
        </Tooltip>
      </div>
      <code className={className} {...props}>
        {children}
      </code>
    </div>
  );
}

function WikiLink({ href, children, navigate }: { href: string; children: ReactNode; navigate: (path: string) => void }) {
  const [resolving, setResolving] = useState(false);

  const handleClick = useCallback(async (e: React.MouseEvent) => {
    e.preventDefault();
    if (resolving) return;
    setResolving(true);

    // Extract title from href
    let title = "";
    if (href.startsWith("/wikilink/")) {
      title = decodeURIComponent(href.replace("/wikilink/", ""));
    } else if (href.includes("wikilink=")) {
      const url = new URL(href, window.location.origin);
      title = url.searchParams.get("wikilink") || url.searchParams.get("title") || "";
    }

    if (!title) {
      setResolving(false);
      return;
    }

    try {
      const result = await api.resolveWikilink(title);
      navigate(`/article/${result.article_id}`);
    } catch {
      // Article not found — could show a toast here
      console.warn(`Wikilink not found: ${title}`);
    } finally {
      setResolving(false);
    }
  }, [href, navigate, resolving]);

  return (
    <a
      href={href}
      onClick={handleClick}
      style={{
        color: "var(--accent-purple)",
        textDecoration: "none",
        borderBottom: "1.5px dashed rgba(139,92,246,0.5)",
        cursor: resolving ? "wait" : "pointer",
        transition: "border-color 0.2s, color 0.2s",
      }}
      onMouseEnter={(e) => {
        (e.target as HTMLElement).style.borderBottomColor = "rgba(139,92,246,1)";
        (e.target as HTMLElement).style.color = "#c4b5fd";
      }}
      onMouseLeave={(e) => {
        (e.target as HTMLElement).style.borderBottomColor = "rgba(139,92,246,0.5)";
        (e.target as HTMLElement).style.color = "var(--accent-purple)";
      }}
    >
      {children}
    </a>
  );
}

export default function MarkdownPreview({ content }: { content: string }) {
  const { dark } = useThemeMode();
  const navigate = useNavigate();

  return (
    <div className={`prose prose-sm max-w-none markdown-preview${dark ? " prose-invert" : ""}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          code({ className, children, ...props }) {
            const isInline = !className;
            if (isInline) {
              return (
                <code className="inline-code" {...props}>
                  {children}
                </code>
              );
            }
            return (
              <CodeBlock className={className} {...props}>
                {children}
              </CodeBlock>
            );
          },
          pre({ children }) {
            return <pre>{children}</pre>;
          },
          a({ href, children, ...props }) {
            if (!href) return <a {...props}>{children}</a>;
            // Intercept wikilinks (both new and legacy format)
            const isWikilink =
              href.startsWith("/wikilink/") ||
              href.includes("wikilink=") ||
              (href.startsWith("/api/articles") && href.includes("wikilink"));
            if (isWikilink) {
              return <WikiLink href={href} navigate={navigate}>{children}</WikiLink>;
            }
            // Internal links (start with /)
            if (href.startsWith("/") && !href.startsWith("/api/")) {
              return (
                <a
                  href={href}
                  onClick={(e) => { e.preventDefault(); navigate(href); }}
                  style={{ color: "var(--accent-blue)", textDecoration: "none" }}
                  {...props}
                >
                  {children}
                </a>
              );
            }
            // External links
            return (
              <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
                {children}
              </a>
            );
          },
          img({ src, alt, ...props }) {
            return (
              <img
                src={src}
                alt={alt || ""}
                {...props}
                style={{
                  maxWidth: "100%",
                  height: "auto",
                  borderRadius: 8,
                  margin: "8px 0",
                }}
                loading="lazy"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

