import { useEffect, useState } from "react";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TablePagination from "@mui/material/TablePagination";
import Chip from "@mui/material/Chip";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import TimerOutlinedIcon from "@mui/icons-material/TimerOutlined";
import TokenOutlinedIcon from "@mui/icons-material/TokenOutlined";
import IconButton from "@mui/material/IconButton";
import Collapse from "@mui/material/Collapse";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import { api } from "../api/client";
import type { LLMStatsResponse, LLMCallLogListResponse, LLMCallLog } from "../api/client";

function StatCard({ title, value, subtitle, icon, color }: { title: string; value: string | number; subtitle?: string; icon: React.ReactNode; color: string }) {
  const isPurple = color === "primary" || color === "var(--accent-purple)";
  const isBlue = color === "info" || color === "var(--accent-blue)";
  const isGreen = color === "success" || color === "var(--accent-success)";
  const isYellow = color === "warning" || color === "var(--accent-warning)";
  const isRed = color === "error" || color === "var(--accent-error)";
  const isPink = color === "secondary" || color === "var(--accent-pink)";

  let borderColor = "var(--border)";
  let iconBg = "rgba(255,255,255,0.05)";
  let iconColor = "text.primary";
  let valueColor = "text.primary";

  if (isPurple) { borderColor = "rgba(139,92,246,0.5)"; iconBg = "rgba(139,92,246,0.15)"; iconColor = "#a78bfa"; valueColor = "#a78bfa"; }
  if (isBlue) { borderColor = "rgba(56,189,248,0.5)"; iconBg = "rgba(56,189,248,0.15)"; iconColor = "#7dd3fc"; valueColor = "#7dd3fc"; }
  if (isGreen) { borderColor = "rgba(34,197,94,0.5)"; iconBg = "rgba(34,197,94,0.15)"; iconColor = "#4ade80"; valueColor = "#4ade80"; }
  if (isYellow) { borderColor = "rgba(245,158,11,0.5)"; iconBg = "rgba(245,158,11,0.15)"; iconColor = "#fcd34d"; valueColor = "#fcd34d"; }
  if (isRed) { borderColor = "rgba(239,68,68,0.5)"; iconBg = "rgba(239,68,68,0.15)"; iconColor = "#f87171"; valueColor = "#f87171"; }
  if (isPink) { borderColor = "rgba(236,72,153,0.5)"; iconBg = "rgba(236,72,153,0.15)"; iconColor = "#f472b6"; valueColor = "#f472b6"; }

  return (
    <Paper className="glass-card" sx={{ flex: "1 1 200px", minWidth: 200, p: 3, borderRadius: "20px", borderBottom: `3px solid ${borderColor}` }}>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2 }}>
        <Box sx={{ p: 1.5, borderRadius: "12px", bgcolor: iconBg, color: iconColor, display: "flex" }}>
          {icon}
        </Box>
        <Box>
          <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.05em", mb: 0.5, display: "block" }}>{title}</Typography>
          <Typography variant="h4" sx={{ fontWeight: 800, color: valueColor }}>{value}</Typography>
          {subtitle && <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 500, mt: 0.5, display: "block" }}>{subtitle}</Typography>}
        </Box>
      </Box>
    </Paper>
  );
}

function formatMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function LogTableRow({ log }: { log: LLMCallLog }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <TableRow sx={{ '& > *': { borderBottom: '1px solid rgba(255,255,255,0.05)' }, transition: "background-color 0.2s", "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
        <TableCell>
          <IconButton
            aria-label="expand row"
            size="small"
            onClick={() => setOpen(!open)}
            sx={{ color: "text.secondary" }}
          >
            {open ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
          </IconButton>
        </TableCell>
        <TableCell sx={{ whiteSpace: "nowrap", color: "text.secondary", fontWeight: 500 }}>{new Date(log.created_at).toLocaleString()}</TableCell>
        <TableCell><Chip label={log.operation} size="small" sx={{ bgcolor: "rgba(139,92,246,0.1)", color: "#a78bfa", fontWeight: 600, border: "none" }} /></TableCell>
        <TableCell sx={{ fontSize: "0.8rem", fontFamily: "monospace", color: "text.secondary" }}>{log.model}</TableCell>
        <TableCell align="right" sx={{ fontWeight: 600 }}>{formatMs(log.latency_ms)}</TableCell>
        <TableCell align="right" sx={{ fontWeight: 600 }}>{log.total_tokens ?? "—"}</TableCell>
        <TableCell>
          {log.success ? (
            <Chip label="OK" size="small" sx={{ bgcolor: "rgba(34,197,94,0.1)", color: "#4ade80", fontWeight: 700, border: "none" }} />
          ) : (
            <Chip label="FAIL" size="small" sx={{ bgcolor: "rgba(239,68,68,0.1)", color: "#f87171", fontWeight: 700, border: "none" }} />
          )}
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell style={{ paddingBottom: 0, paddingTop: 0, border: "none" }} colSpan={7}>
          <Collapse in={open} timeout="auto" unmountOnExit>
            <Box sx={{ p: 3, m: 2, borderRadius: "16px", bgcolor: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.05)" }}>
              <Box sx={{ display: "flex", gap: 3, flexDirection: { xs: "column", md: "row" } }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="subtitle2" gutterBottom component="div" sx={{ fontWeight: 700, color: "var(--accent-blue)", letterSpacing: "0.05em" }}>
                    INPUT
                  </Typography>
                  <Box sx={{ bgcolor: "rgba(0,0,0,0.3)", p: 2, borderRadius: "12px", maxHeight: 400, overflow: "auto", whiteSpace: "pre-wrap", fontSize: "0.85rem", fontFamily: "monospace", color: "text.secondary", border: '1px solid rgba(255,255,255,0.05)' }}>
                    {log.input_text || "No input recorded"}
                  </Box>
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="subtitle2" gutterBottom component="div" sx={{ fontWeight: 700, color: "var(--accent-purple)", letterSpacing: "0.05em" }}>
                    OUTPUT
                  </Typography>
                  <Box sx={{ bgcolor: "rgba(0,0,0,0.3)", p: 2, borderRadius: "12px", maxHeight: 400, overflow: "auto", whiteSpace: "pre-wrap", fontSize: "0.85rem", fontFamily: "monospace", color: "text.primary", border: '1px solid rgba(255,255,255,0.05)' }}>
                    {log.output_text || "No output recorded"}
                  </Box>
                </Box>
              </Box>
              {log.error_message && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle2" gutterBottom component="div" sx={{ fontWeight: 700, color: "var(--accent-error)", letterSpacing: "0.05em" }}>
                    ERROR MESSAGE
                  </Typography>
                  <Box sx={{ bgcolor: "rgba(239,68,68,0.1)", color: "#f87171", p: 2, borderRadius: "12px", whiteSpace: "pre-wrap", fontSize: "0.85rem", fontFamily: "monospace", border: "1px solid rgba(239,68,68,0.2)" }}>
                    {log.error_message}
                  </Box>
                </Box>
              )}
            </Box>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  );
}

export default function LLMDashboardPage() {
  const [stats, setStats] = useState<LLMStatsResponse | null>(null);
  const [logsData, setLogsData] = useState<LLMCallLogListResponse | null>(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [opFilter, setOpFilter] = useState("");

  useEffect(() => {
    api.getLLMStats().then(setStats).catch((err) => console.error("Failed to load LLM stats:", err));
  }, []);

  useEffect(() => {
    api
      .getLLMLogs(page + 1, rowsPerPage, opFilter ? { operation: opFilter } : undefined)
      .then(setLogsData)
      .catch((err) => console.error("Failed to load LLM logs:", err));
  }, [page, rowsPerPage, opFilter]);

  const operations = stats?.operations.map((o) => o.operation) || [];

  return (
    <Box sx={{ maxWidth: 1200, mx: "auto" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 1 }}>
        <InsightsOutlinedIcon sx={{ fontSize: 36, color: "var(--accent-purple)" }} />
        <Typography variant="h4" sx={{ fontWeight: 800, background: "var(--gradient-primary)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
          LLM Observability
        </Typography>
      </Box>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4, ml: 6.5 }}>
        Real-time tracing and performance metrics for all AI operations.
      </Typography>

      {!stats ? (
        <Typography color="text.secondary">Loading metrics...</Typography>
      ) : (
        <>
          <Box sx={{ display: "flex", gap: 3, flexWrap: "wrap", mb: 4 }}>
            <StatCard title="Total Calls" value={stats.total_calls} icon={<TokenOutlinedIcon sx={{ fontSize: 28 }} />} color="primary" />
            <StatCard
              title="Success Rate"
              value={`${stats.success_rate}%`}
              subtitle={`${stats.total_success} OK / ${stats.total_failures} FAILED`}
              icon={<CheckCircleOutlineOutlinedIcon sx={{ fontSize: 28 }} />}
              color={stats.success_rate >= 95 ? "success" : stats.success_rate >= 80 ? "warning" : "error"}
            />
            <StatCard title="Avg Latency" value={formatMs(stats.avg_latency_ms)} icon={<TimerOutlinedIcon sx={{ fontSize: 28 }} />} color="info" />
            <StatCard title="Total Tokens" value={formatTokens(stats.total_tokens)} subtitle={`${formatTokens(stats.total_prompt_tokens)} PROMPT / ${formatTokens(stats.total_completion_tokens)} COMP`} icon={<TokenOutlinedIcon sx={{ fontSize: 28 }} />} color="secondary" />
          </Box>

          {stats.operations.length > 0 && (
            <Paper className="glass-panel" sx={{ mb: 4, borderRadius: "24px", p: 4 }}>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 3 }}>By Operation</Typography>
              <TableContainer>
                <Table size="small" sx={{ minWidth: 650 }}>
                  <TableHead>
                    <TableRow sx={{ "& th": { borderBottom: "1px solid rgba(255,255,255,0.1)", color: "text.secondary", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", fontSize: "0.75rem" } }}>
                      <TableCell>Operation</TableCell>
                      <TableCell align="right">Calls</TableCell>
                      <TableCell align="right">Success Rate</TableCell>
                      <TableCell align="right">Avg Latency</TableCell>
                      <TableCell align="right">Total Tokens</TableCell>
                      <TableCell align="right">Avg Prompt</TableCell>
                      <TableCell align="right">Avg Completion</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {stats.operations.map((op) => (
                      <TableRow key={op.operation} sx={{ "& td": { borderBottom: "1px solid rgba(255,255,255,0.05)", py: 1.5 }, "&:last-child td": { borderBottom: 0 } }}>
                        <TableCell><Chip label={op.operation} size="small" sx={{ bgcolor: "rgba(139,92,246,0.1)", color: "#a78bfa", fontWeight: 600, border: "none" }} /></TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600 }}>{op.call_count}</TableCell>
                        <TableCell align="right">
                          <Typography variant="body2" sx={{ fontWeight: 600, color: (op.success_count / op.call_count) >= 0.95 ? "#4ade80" : "#fbbf24" }}>
                            {Math.round((op.success_count / op.call_count) * 100)}%
                          </Typography>
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600 }}>{formatMs(op.avg_latency_ms)}</TableCell>
                        <TableCell align="right" sx={{ fontFamily: "monospace", color: "text.secondary" }}>{formatTokens(op.total_tokens)}</TableCell>
                        <TableCell align="right" sx={{ fontFamily: "monospace", color: "text.secondary" }}>{formatTokens(op.avg_prompt_tokens)}</TableCell>
                        <TableCell align="right" sx={{ fontFamily: "monospace", color: "text.secondary" }}>{formatTokens(op.avg_completion_tokens)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          )}

          {stats.recent_errors.length > 0 && (
            <Paper className="glass-panel" sx={{ mb: 4, borderRadius: "24px", p: 4, border: "1px solid rgba(239,68,68,0.3)" }}>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 3, display: "flex", alignItems: "center", gap: 1.5, color: "var(--accent-error)" }}>
                <ErrorOutlineOutlinedIcon fontSize="large" /> Recent Errors
              </Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ "& th": { borderBottom: "1px solid rgba(239,68,68,0.2)", color: "text.secondary", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", fontSize: "0.75rem" } }}>
                      <TableCell>Time</TableCell>
                      <TableCell>Operation</TableCell>
                      <TableCell>Model</TableCell>
                      <TableCell>Latency</TableCell>
                      <TableCell>Error</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {stats.recent_errors.map((e) => (
                      <TableRow key={e.id} sx={{ "& td": { borderBottom: "1px solid rgba(255,255,255,0.05)", py: 1.5 }, "&:last-child td": { borderBottom: 0 } }}>
                        <TableCell sx={{ color: "text.secondary", fontWeight: 500 }}>{new Date(e.created_at).toLocaleString()}</TableCell>
                        <TableCell><Chip label={e.operation} size="small" sx={{ bgcolor: "rgba(239,68,68,0.1)", color: "#f87171", fontWeight: 600, border: "none" }} /></TableCell>
                        <TableCell sx={{ fontFamily: "monospace", color: "text.secondary", fontSize: "0.8rem" }}>{e.model}</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>{formatMs(e.latency_ms)}</TableCell>
                        <TableCell sx={{ maxWidth: 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#fca5a5" }}>{e.error_message}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          )}
        </>
      )}

      <Paper className="glass-panel" sx={{ borderRadius: "24px", p: { xs: 2, md: 4 } }}>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 3 }}>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Request Traces</Typography>
          <FormControl size="small" sx={{ minWidth: 200, "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "rgba(255,255,255,0.02)" } }}>
            <InputLabel sx={{ color: "text.secondary" }}>Filter by Operation</InputLabel>
            <Select value={opFilter} label="Filter by Operation" onChange={(e) => { setOpFilter(e.target.value); setPage(0); }}>
              <MenuItem value="">All Operations</MenuItem>
              {operations.map((op) => (
                <MenuItem key={op} value={op}>{op}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
        <TableContainer sx={{ bgcolor: "transparent" }}>
          <Table size="small" sx={{ minWidth: 800 }}>
            <TableHead>
              <TableRow sx={{ "& th": { borderBottom: "1px solid rgba(255,255,255,0.1)", color: "text.secondary", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", fontSize: "0.75rem" } }}>
                <TableCell width={40} />
                <TableCell>Time</TableCell>
                <TableCell>Operation</TableCell>
                <TableCell>Model</TableCell>
                <TableCell align="right">Latency</TableCell>
                <TableCell align="right">Tokens</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {logsData?.logs.map((log) => (
                <LogTableRow key={log.id} log={log} />
              ))}
              {!logsData?.logs.length && (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 8, color: "text.secondary" }}>
                    No LLM traces recorded yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        {logsData && (
          <TablePagination
            component="div"
            count={logsData.total}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
            rowsPerPageOptions={[10, 25, 50, 100]}
            sx={{ borderTop: "1px solid rgba(255,255,255,0.05)", mt: 2 }}
          />
        )}
      </Paper>
    </Box>
  );
}
