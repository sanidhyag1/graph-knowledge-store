import { useRef, useState, useEffect } from "react";
import confetti from "canvas-confetti";
import {
  type QuizResponse,
  type McqQuestion,
  type ShortAnswerQuestion,
  type FlashcardItem,
} from "../api/client";
import LatexText from "./LatexText";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import LinearProgress from "@mui/material/LinearProgress";
import CircularProgress from "@mui/material/CircularProgress";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import EmojiObjectsOutlinedIcon from "@mui/icons-material/EmojiObjectsOutlined";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined";
import WorkspacePremiumOutlinedIcon from "@mui/icons-material/WorkspacePremiumOutlined";

export interface QuizAnswer {
  [key: string]: unknown;
}

interface Props {
  quiz: QuizResponse;
  onRestart: () => void;
  onComplete?: (answers: QuizAnswer[], score: number) => Promise<void>;
  readOnly?: boolean;
}

function StepperHeader({ activeStep }: { activeStep: number }) {
  return (
    <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", mb: 4, gap: 1.5, flexWrap: "wrap" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Box sx={{ width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: activeStep === 0 ? "var(--accent-purple)" : "rgba(255,255,255,0.05)", color: "#fff", fontWeight: 700, fontSize: "0.85rem" }}>1</Box>
        <Typography variant="body2" sx={{ fontWeight: 700, color: activeStep === 0 ? "text.primary" : "text.secondary" }}>Configure</Typography>
      </Box>
      <Box sx={{ width: 40, height: 2, bgcolor: activeStep >= 1 ? "var(--accent-purple)" : "var(--border)" }} />
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Box sx={{ width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: activeStep === 1 ? "var(--accent-purple)" : (activeStep > 1 ? "rgba(52,211,153,0.15)" : "rgba(255,255,255,0.05)"), color: activeStep > 1 ? "#34D399" : "#fff", fontWeight: 700, fontSize: "0.85rem" }}>2</Box>
        <Typography variant="body2" sx={{ fontWeight: 700, color: activeStep === 1 ? "text.primary" : "text.secondary" }}>Take Quiz</Typography>
      </Box>
      <Box sx={{ width: 40, height: 2, bgcolor: activeStep >= 2 ? "var(--accent-purple)" : "var(--border)" }} />
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Box sx={{ width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: activeStep === 2 ? "var(--accent-purple)" : "rgba(255,255,255,0.05)", color: "#fff", fontWeight: 700, fontSize: "0.85rem" }}>3</Box>
        <Typography variant="body2" sx={{ fontWeight: 700, color: activeStep === 2 ? "text.primary" : "text.secondary" }}>Results</Typography>
      </Box>
    </Box>
  );
}

export default function QuizRunner({ quiz, onRestart, onComplete, readOnly }: Props) {
  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const scoreRef = useRef(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  function handleFinish(finalScore: number, finalAnswers: QuizAnswer[]) {
    if (onCompleteRef.current) {
      setSaving(true);
      onCompleteRef.current(finalAnswers, finalScore)
        .catch(() => {})
        .finally(() => {
          setSaving(false);
          setFinished(true);
        });
    } else {
      setFinished(true);
    }
  }

  if (!quiz.questions || quiz.questions.length === 0) {
    return (
      <Paper className="glass-card" sx={{ p: 4, textAlign: "center", borderRadius: "16px" }}>
        <Typography variant="h6" color="error" sx={{ fontWeight: 600, mb: 1 }}>
          No Questions Available
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          This quiz failed to generate questions. Please delete it and try again.
        </Typography>
        <Button variant="outlined" onClick={onRestart}>
          Go Back
        </Button>
      </Paper>
    );
  }

  return (
    <Box className="animate-fade-in">
      <StepperHeader activeStep={finished ? 2 : 1} />
      {quiz.quiz_type === "mcq" && (
        <McqRunner
          questions={quiz.questions as McqQuestion[]}
          current={current}
          score={score}
          answers={answers}
          readOnly={readOnly}
          savedAnswers={(quiz.answers || []) as QuizAnswer[]}
          onNext={(ans) => {
            const newAnswers = [...answers, ans];
            setAnswers(newAnswers);
            if (current + 1 >= (quiz.questions as McqQuestion[]).length) {
              handleFinish(scoreRef.current, newAnswers);
            } else {
              setCurrent(current + 1);
            }
          }}
          onCorrect={() => {
            scoreRef.current += 1;
            setScore((s) => s + 1);
          }}
          finished={finished}
          saving={saving}
          onRestart={onRestart}
        />
      )}

      {quiz.quiz_type === "short_answer" && (
        <ShortAnswerRunner
          questions={quiz.questions as ShortAnswerQuestion[]}
          current={current}
          score={score}
          answers={answers}
          readOnly={readOnly}
          savedAnswers={(quiz.answers || []) as QuizAnswer[]}
          onNext={(ans) => {
            const newAnswers = [...answers, ans];
            setAnswers(newAnswers);
            if (current + 1 >= (quiz.questions as ShortAnswerQuestion[]).length) {
              handleFinish(scoreRef.current, newAnswers);
            } else {
              setCurrent(current + 1);
            }
          }}
          onCorrect={() => {
            scoreRef.current += 1;
            setScore((s) => s + 1);
          }}
          finished={finished}
          saving={saving}
          onRestart={onRestart}
        />
      )}

      {quiz.quiz_type === "flashcard" && (
        <FlashcardRunner
          items={quiz.questions as FlashcardItem[]}
          current={current}
          score={score}
          answers={answers}
          readOnly={readOnly}
          savedAnswers={(quiz.answers || []) as QuizAnswer[]}
          onNext={(ans) => {
            const newAnswers = [...answers, ans];
            setAnswers(newAnswers);
            if (current + 1 >= (quiz.questions as FlashcardItem[]).length) {
              handleFinish(scoreRef.current, newAnswers);
            } else {
              setCurrent(current + 1);
            }
          }}
          onGotIt={() => {
            scoreRef.current += 1;
            setScore((s) => s + 1);
          }}
          finished={finished}
          saving={saving}
          onRestart={onRestart}
        />
      )}
    </Box>
  );
}

function ProgressBar({ current, total }: { current: number; total: number }) {
  return (
    <Box sx={{ mb: 4 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
        <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 700 }}>
          Question {current + 1} of {total}
        </Typography>
        <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 700 }}>
          {Math.round(((current) / total) * 100)}%
        </Typography>
      </Box>
      <LinearProgress 
        variant="determinate" 
        value={(current / total) * 100} 
        sx={{ 
          borderRadius: 4, 
          height: 10, 
          bgcolor: "rgba(255,255,255,0.05)",
          "& .MuiLinearProgress-bar": { background: "var(--gradient-primary)" } 
        }} 
      />
    </Box>
  );
}

function ScoreCard({
  score,
  total,
  onRestart,
  readOnly,
  saving,
}: {
  score: number;
  total: number;
  onRestart: () => void;
  readOnly?: boolean;
  saving?: boolean;
}) {
  const pct = Math.round((score / total) * 100);

  useEffect(() => {
    if (pct >= 80 && !readOnly && !saving) {
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.6 }
      });
    }
  }, [pct, readOnly, saving]);

  if (saving) {
    return (
      <Paper className="glass-card" sx={{ p: 6, textAlign: "center", borderRadius: "24px" }}>
        <CircularProgress size={48} sx={{ mb: 3, color: "var(--accent-purple)" }} />
        <Typography variant="h6" color="text.secondary" sx={{ fontWeight: 600 }}>
          Saving your results...
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper className="glass-card animate-scale-up" sx={{ p: 6, textAlign: "center", borderRadius: "24px", position: "relative", overflow: "hidden" }}>
      <Box sx={{ position: "absolute", top: -50, left: -50, width: 200, height: 200, background: "radial-gradient(circle, rgba(139,92,246,0.15) 0%, transparent 70%)" }} />
      <Box sx={{ position: "absolute", bottom: -50, right: -50, width: 200, height: 200, background: "radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%)" }} />
      
      <WorkspacePremiumOutlinedIcon sx={{ fontSize: 72, color: "var(--accent-purple)", mb: 2 }} />
      
      <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, background: "var(--gradient-primary)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
        {pct >= 80 ? "Outstanding!" : pct >= 50 ? "Good Effort!" : "Keep Practicing!"}
      </Typography>
      
      <Typography variant="h1" sx={{ fontWeight: 800, color: "text.primary", my: 3 }}>
        {score}<span style={{ color: "var(--text-disabled)", fontSize: "0.6em" }}>/{total}</span>
      </Typography>
      
      <Typography variant="h6" color="text.secondary" sx={{ mb: 5, fontWeight: 400 }}>
        You scored <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>{pct}%</span> correctly
      </Typography>
      
      {!readOnly && (
        <Button 
          variant="contained" 
          startIcon={<RestartAltIcon />} 
          onClick={onRestart} 
          size="large"
          sx={{ background: "var(--gradient-primary)", borderRadius: "12px", px: 4, py: 1.5, fontWeight: 700 }}
        >
          Try Again
        </Button>
      )}
    </Paper>
  );
}

function McqRunner({
  questions,
  current,
  score,
  answers,
  readOnly,
  savedAnswers,
  onNext,
  onCorrect,
  finished,
  saving,
  onRestart,
}: {
  questions: McqQuestion[];
  current: number;
  score: number;
  answers: QuizAnswer[];
  readOnly?: boolean;
  savedAnswers: QuizAnswer[];
  onNext: (answer: QuizAnswer) => void;
  onCorrect: () => void;
  finished: boolean;
  saving?: boolean;
  onRestart: () => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);

  const q = questions[current];
  const savedAnswer = savedAnswers[current] as { selected_index: number } | undefined;
  const isReview = readOnly && savedAnswer;
  const activeSelected = isReview ? savedAnswer.selected_index : selected;
  const correctIdx = q ? (typeof q.correct_index === "number" ? q.correct_index : parseInt(String(q.correct_index || "0"), 10) || 0) : 0;
  const isCorrect = activeSelected === correctIdx;

  // Keyboard Navigation MCQ
  useEffect(() => {
    if (finished || saving || readOnly) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (selected !== null) {
        if (e.key === "Enter") {
          const answer: QuizAnswer = { selected_index: selected, correct: isCorrect };
          if (isCorrect) onCorrect();
          setSelected(null);
          onNext(answer);
        }
        return;
      }
      if (e.key === "1" && q && q.options && q.options.length > 0) setSelected(0);
      if (e.key === "2" && q && q.options && q.options.length > 1) setSelected(1);
      if (e.key === "3" && q && q.options && q.options.length > 2) setSelected(2);
      if (e.key === "4" && q && q.options && q.options.length > 3) setSelected(3);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selected, correctIdx, current, q, isCorrect, onCorrect, onNext, finished, saving, readOnly]);

  if (finished || saving) return <ScoreCard score={score} total={questions.length} onRestart={onRestart} readOnly={readOnly} saving={saving} />;
  if (!q) return null;

  if (isReview && activeSelected !== null && activeSelected !== undefined) {
    const answer: QuizAnswer = { selected_index: activeSelected, correct: isCorrect };
    if (current >= answers.length) {
      return (
        <Box>
          <ProgressBar current={current} total={questions.length} />
          <Paper className="glass-card" sx={{ p: 4, borderRadius: "24px", mb: 3 }}>
            <Typography variant="h5" sx={{ fontWeight: 600, mb: 4, lineHeight: 1.4 }}><LatexText text={q.question} /></Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              {(q.options || []).map((opt, i) => {
                let borderColor = "var(--border)";
                let bgColor = "rgba(255,255,255,0.02)";
                if (i === correctIdx) { borderColor = "#34D399"; bgColor = "rgba(52,211,153,0.1)"; }
                else if (i === activeSelected) { borderColor = "#F87171"; bgColor = "rgba(248,113,113,0.1)"; }
                return (
                  <Paper key={opt.label} sx={{ p: 2, border: `2px solid ${borderColor}`, backgroundColor: bgColor, borderRadius: "12px", display: "flex", alignItems: "center", gap: 2 }}>
                    <Chip label={opt.label} size="small" sx={{ fontWeight: 700, minWidth: 32, bgcolor: i === correctIdx ? "#34D399" : i === activeSelected ? "#F87171" : "rgba(255,255,255,0.1)", color: i === correctIdx || i === activeSelected ? "#fff" : "inherit" }} />
                    <Typography variant="body1" sx={{ fontWeight: 500 }}><LatexText text={opt.text} /></Typography>
                    {i === correctIdx && <CheckCircleOutlineOutlinedIcon sx={{ ml: "auto", color: "#34D399", fontSize: 24 }} />}
                    {i === activeSelected && !isCorrect && i !== correctIdx && <CancelOutlinedIcon sx={{ ml: "auto", color: "#F87171", fontSize: 24 }} />}
                  </Paper>
                );
              })}
            </Box>
          </Paper>
          <Paper className="glass-card" sx={{ p: 3, mb: 3, borderRadius: "16px", borderLeft: `4px solid ${isCorrect ? "#34D399" : "#F87171"}`, bgcolor: isCorrect ? "rgba(52,211,153,0.05)" : "rgba(248,113,113,0.05)" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
              {isCorrect ? <CheckCircleOutlineOutlinedIcon sx={{ color: "#34D399", fontSize: 28 }} /> : <CancelOutlinedIcon sx={{ color: "#F87171", fontSize: 28 }} />}
              <Typography variant="h6" sx={{ fontWeight: 700, color: isCorrect ? "#34D399" : "#F87171" }}>
                {isCorrect ? "Correct!" : "Incorrect"}
              </Typography>
            </Box>
            <Typography variant="body1" color="text.secondary" sx={{ pl: 5, lineHeight: 1.6 }}><LatexText text={q.explanation} /></Typography>
          </Paper>
          <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
            <Button variant="contained" endIcon={<ArrowForwardOutlinedIcon />} onClick={() => onNext(answer)} sx={{ background: "var(--gradient-primary)", borderRadius: "8px", px: 3 }}>
              {current + 1 >= questions.length ? "See Results" : "Next Question"}
            </Button>
          </Box>
        </Box>
      );
    }
  }

  return (
    <Box>
      <ProgressBar current={current} total={questions.length} />
      <Paper className="glass-card" sx={{ p: 4, borderRadius: "24px", mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 600, mb: 4, lineHeight: 1.4 }}><LatexText text={q.question} /></Typography>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          {(q.options || []).map((opt, i) => {
            let borderColor = "var(--border)";
            let bgColor = "rgba(255,255,255,0.02)";
            if (selected !== null) {
              if (i === correctIdx) { borderColor = "#34D399"; bgColor = "rgba(52,211,153,0.15)"; }
              else if (i === selected && !isCorrect) { borderColor = "#F87171"; bgColor = "rgba(248,113,113,0.15)"; }
            }
            return (
              <Paper
                key={opt.label}
                onClick={() => selected === null && setSelected(i)}
                sx={{
                  p: 2, cursor: selected === null ? "pointer" : "default",
                  border: `2px solid ${borderColor}`, backgroundColor: bgColor,
                  transition: "all 0.2s",
                  borderRadius: "12px",
                  display: "flex", alignItems: "center", gap: 2,
                  "&:hover": selected === null ? { borderColor: "var(--accent-purple)", bgcolor: "rgba(139,92,246,0.05)", transform: "translateX(4px)" } : {},
                }}
              >
                <Chip label={opt.label} size="small" sx={{ fontWeight: 700, minWidth: 32, bgcolor: selected !== null && i === correctIdx ? "#34D399" : selected !== null && i === selected ? "#F87171" : "rgba(255,255,255,0.1)", color: selected !== null && (i === correctIdx || i === selected) ? "#fff" : "inherit" }} />
                <Typography variant="body1" sx={{ fontWeight: 500 }}><LatexText text={opt.text} /></Typography>
                {selected !== null && i === correctIdx && <CheckCircleOutlineOutlinedIcon sx={{ ml: "auto", color: "#34D399", fontSize: 24 }} />}
                {selected !== null && i === selected && !isCorrect && i !== correctIdx && <CancelOutlinedIcon sx={{ ml: "auto", color: "#F87171", fontSize: 24 }} />}
              </Paper>
            );
          })}
        </Box>
      </Paper>

      {selected !== null && (
        <Paper className="glass-card" sx={{ p: 3, mb: 3, borderRadius: "16px", borderLeft: `4px solid ${isCorrect ? "#34D399" : "#F87171"}`, bgcolor: isCorrect ? "rgba(52,211,153,0.05)" : "rgba(248,113,113,0.05)" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
            {isCorrect ? <CheckCircleOutlineOutlinedIcon sx={{ color: "#34D399", fontSize: 28 }} /> : <CancelOutlinedIcon sx={{ color: "#F87171", fontSize: 28 }} />}
            <Typography variant="h6" sx={{ fontWeight: 700, color: isCorrect ? "#34D399" : "#F87171" }}>
              {isCorrect ? "Correct!" : "Incorrect"}
            </Typography>
          </Box>
          <Typography variant="body1" color="text.secondary" sx={{ pl: 5, lineHeight: 1.6 }}><LatexText text={q.explanation} /></Typography>
        </Paper>
      )}

      {selected !== null && (
        <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
          <Button
            variant="contained"
            endIcon={<ArrowForwardOutlinedIcon />}
            onClick={() => {
              const answer: QuizAnswer = { selected_index: selected, correct: isCorrect };
              if (isCorrect) onCorrect();
              setSelected(null);
              onNext(answer);
            }}
            sx={{ background: "var(--gradient-primary)", borderRadius: "12px", px: 4, py: 1.5, fontSize: "1.05rem", fontWeight: 700 }}
          >
            {current + 1 >= questions.length ? "See Results" : "Next Question"}
          </Button>
        </Box>
      )}
    </Box>
  );
}

function ShortAnswerRunner({
  questions,
  current,
  score,
  answers,
  readOnly,
  savedAnswers,
  onNext,
  onCorrect,
  finished,
  saving,
  onRestart,
}: {
  questions: ShortAnswerQuestion[];
  current: number;
  score: number;
  answers: QuizAnswer[];
  readOnly?: boolean;
  savedAnswers: QuizAnswer[];
  onNext: (answer: QuizAnswer) => void;
  onCorrect: () => void;
  finished: boolean;
  saving?: boolean;
  onRestart: () => void;
}) {
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [selfScored, setSelfScored] = useState(false);

  // Keyboard Navigation Short Answer
  useEffect(() => {
    if (finished || saving || readOnly) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey && e.key === "Enter" && !revealed && answer.trim()) {
        setRevealed(true);
      } else if (revealed && !selfScored) {
        if (e.key === "c" || e.key === "g") {
          onCorrect();
          setSelfScored(true);
        } else if (e.key === "i" || e.key === "m") {
          setSelfScored(true);
        }
      } else if (selfScored && e.key === "Enter") {
        const ans: QuizAnswer = { answer, self_scored: selfScored };
        onNext(ans);
        setAnswer("");
        setRevealed(false);
        setSelfScored(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [answer, revealed, selfScored, onCorrect, onNext, finished, saving, readOnly]);

  if (finished || saving) return <ScoreCard score={score} total={questions.length} onRestart={onRestart} readOnly={readOnly} saving={saving} />;

  const q = questions[current];
  if (!q) return null;
  const saved = savedAnswers[current] as { answer: string; self_scored: boolean } | undefined;

  if (readOnly && saved) {
    const isCorrect = saved.self_scored;
    const reviewAnswer: QuizAnswer = { answer: saved.answer, self_scored: saved.self_scored };
    if (current >= answers.length) {
      return (
        <Box>
          <ProgressBar current={current} total={questions.length} />
          <Paper className="glass-card" sx={{ p: 4, borderRadius: "24px", mb: 3 }}>
            <Typography variant="h5" sx={{ fontWeight: 600, mb: 3 }}><LatexText text={q.question} /></Typography>
            <Box sx={{ p: 2.5, borderRadius: "12px", bgcolor: "rgba(255,255,255,0.03)", border: "1px dashed var(--border)", mb: 2 }}>
              <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600, mb: 1, display: "block" }}>Your Answer</Typography>
              <Typography variant="body1" sx={{ fontStyle: "italic" }}>{saved.answer}</Typography>
            </Box>
          </Paper>
          <Paper className="glass-card" sx={{ p: 4, mb: 3, borderRadius: "16px", border: "1px solid rgba(99,102,241,0.3)" }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, color: "primary.main", display: "flex", alignItems: "center", gap: 1 }}>
              <EmojiObjectsOutlinedIcon /> Model Answer
            </Typography>
            <Typography variant="body1" sx={{ mb: 3, lineHeight: 1.6 }}><LatexText text={q.model_answer} /></Typography>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: "text.secondary", textTransform: "uppercase" }}>Key Points:</Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, pl: 1 }}>
              {(q.key_points || []).map((pt, i) => (
                <Box key={i} sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, p: 1.5, borderRadius: "8px", bgcolor: "rgba(255,255,255,0.02)" }}>
                  <CheckCircleOutlineOutlinedIcon sx={{ fontSize: 20, color: "success.main", mt: 0.25 }} />
                  <Typography variant="body2" sx={{ fontWeight: 500 }}><LatexText text={pt} /></Typography>
                </Box>
              ))}
            </Box>
          </Paper>
          <Paper className="glass-card" sx={{ p: 3, mb: 3, borderRadius: "16px", borderLeft: `4px solid ${isCorrect ? "#34D399" : "#F87171"}`, bgcolor: isCorrect ? "rgba(52,211,153,0.05)" : "rgba(248,113,113,0.05)" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              {isCorrect ? <CheckCircleOutlineOutlinedIcon sx={{ color: "#34D399", fontSize: 28 }} /> : <CancelOutlinedIcon sx={{ color: "#F87171", fontSize: 28 }} />}
              <Typography variant="h6" sx={{ fontWeight: 700, color: isCorrect ? "#34D399" : "#F87171" }}>
                {isCorrect ? "Self-scored: Correct" : "Self-scored: Incorrect"}
              </Typography>
            </Box>
          </Paper>
          <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
            <Button variant="contained" endIcon={<ArrowForwardOutlinedIcon />} onClick={() => onNext(reviewAnswer)} sx={{ background: "var(--gradient-primary)", borderRadius: "8px", px: 3 }}>
              {current + 1 >= questions.length ? "See Results" : "Next Question"}
            </Button>
          </Box>
        </Box>
      );
    }
  }

  return (
    <Box>
      <ProgressBar current={current} total={questions.length} />
      <Paper className="glass-card" sx={{ p: 4, borderRadius: "24px", mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 600, mb: 4, lineHeight: 1.4 }}><LatexText text={q.question} /></Typography>
        <TextField
          fullWidth
          multiline
          minRows={3}
          maxRows={6}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Type your answer... (Ctrl+Enter to submit)"
          disabled={revealed}
          sx={{ mb: 3, "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "rgba(255,255,255,0.02)" } }}
        />
        {!revealed && (
          <Button 
            variant="contained" 
            onClick={() => setRevealed(true)} 
            disabled={!answer.trim()}
            sx={{ background: "var(--gradient-primary)", borderRadius: "12px", px: 4, py: 1.5, fontSize: "1.05rem", fontWeight: 700 }}
          >
            Submit Answer
          </Button>
        )}
      </Paper>

      {revealed && (
        <>
          <Paper className="glass-card" sx={{ p: 4, mb: 3, borderRadius: "16px", border: "1px solid rgba(99,102,241,0.3)" }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, color: "primary.main", display: "flex", alignItems: "center", gap: 1 }}>
              <EmojiObjectsOutlinedIcon /> Model Answer
            </Typography>
            <Typography variant="body1" sx={{ mb: 3, lineHeight: 1.6 }}><LatexText text={q.model_answer} /></Typography>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: "text.secondary", textTransform: "uppercase" }}>
              Key Points:
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, pl: 1 }}>
              {(q.key_points || []).map((pt, i) => (
                <Box key={i} sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, p: 1.5, borderRadius: "8px", bgcolor: "rgba(255,255,255,0.02)" }}>
                  <CheckCircleOutlineOutlinedIcon sx={{ fontSize: 20, color: "success.main", mt: 0.25 }} />
                  <Typography variant="body2" sx={{ fontWeight: 500 }}><LatexText text={pt} /></Typography>
                </Box>
              ))}
            </Box>
          </Paper>

          {!selfScored && (
            <Paper className="glass-card" sx={{ p: 4, mb: 3, borderRadius: "16px", textAlign: "center", borderTop: "3px solid var(--accent-blue)" }}>
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 3 }}>
                Did you cover the key points?
              </Typography>
              <Box sx={{ display: "flex", justifyContent: "center", gap: 2 }}>
                <Button
                  variant="outlined"
                  size="large"
                  color="error"
                  startIcon={<CancelOutlinedIcon />}
                  onClick={() => setSelfScored(true)}
                  sx={{ borderRadius: "12px", px: 4, borderWidth: 2, fontWeight: 700, "&:hover": { borderWidth: 2 } }}
                >
                  Missed It
                </Button>
                <Button
                  variant="contained"
                  size="large"
                  color="success"
                  startIcon={<CheckCircleOutlineOutlinedIcon />}
                  onClick={() => { onCorrect(); setSelfScored(true); }}
                  sx={{ borderRadius: "12px", px: 4, background: "var(--gradient-success)", boxShadow: "0 4px 14px rgba(34,197,94,0.3)", fontWeight: 700 }}
                >
                  I Got It
                </Button>
              </Box>
            </Paper>
          )}

          {selfScored && (
            <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
              <Button
                variant="contained"
                endIcon={<ArrowForwardOutlinedIcon />}
                onClick={() => {
                  const ans: QuizAnswer = { answer, self_scored: selfScored };
                  onNext(ans);
                  setAnswer("");
                  setRevealed(false);
                  setSelfScored(false);
                }}
                sx={{ background: "var(--gradient-primary)", borderRadius: "12px", px: 4, py: 1.5, fontSize: "1.05rem", fontWeight: 700 }}
              >
                {current + 1 >= questions.length ? "See Results" : "Next Question"}
              </Button>
            </Box>
          )}
        </>
      )}
    </Box>
  );
}

function FlashcardRunner({
  items,
  current,
  score,
  answers,
  readOnly,
  savedAnswers,
  onNext,
  onGotIt,
  finished,
  saving,
  onRestart,
}: {
  items: FlashcardItem[];
  current: number;
  score: number;
  answers: QuizAnswer[];
  readOnly?: boolean;
  savedAnswers: QuizAnswer[];
  onNext: (answer: QuizAnswer) => void;
  onGotIt: () => void;
  finished: boolean;
  saving?: boolean;
  onRestart: () => void;
}) {
  const [flipped, setFlipped] = useState(false);

  // Keyboard Navigation Flashcards
  useEffect(() => {
    if (finished || saving || readOnly) return;
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.key === " " || e.key === "Enter") && !flipped) {
        e.preventDefault();
        setFlipped(true);
      } else if (flipped) {
        if (e.key === "c" || e.key === "g") {
          const ans: QuizAnswer = { got_it: true };
          onGotIt();
          setFlipped(false);
          onNext(ans);
        } else if (e.key === "i" || e.key === "m") {
          const ans: QuizAnswer = { got_it: false };
          setFlipped(false);
          onNext(ans);
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [flipped, onGotIt, onNext, finished, saving, readOnly]);

  if (finished || saving) return <ScoreCard score={score} total={items.length} onRestart={onRestart} readOnly={readOnly} saving={saving} />;

  const card = items[current];
  if (!card) return null;
  const saved = savedAnswers[current] as { got_it: boolean } | undefined;

  if (readOnly && saved) {
    const isCorrect = saved.got_it;
    const reviewAnswer: QuizAnswer = { got_it: saved.got_it };
    if (current >= answers.length) {
      return (
        <Box>
          <ProgressBar current={current} total={items.length} />
          <Paper
            className="glass-card"
            sx={{
              p: 6, borderRadius: "24px", minHeight: 300,
              display: "flex", flexDirection: "column", justifyContent: "center",
              border: "1px solid var(--accent-purple)",
              mb: 3,
            }}
          >
            <Typography variant="caption" sx={{ color: "text.disabled", mb: 2, textAlign: "center", fontWeight: 700, letterSpacing: "0.1em" }}>QUESTION</Typography>
            <Typography variant="h5" sx={{ fontWeight: 600, textAlign: "center", mb: 4 }}><LatexText text={card.front} /></Typography>
            <Box sx={{ width: "100%", height: "1px", bgcolor: "rgba(255,255,255,0.1)", mb: 4 }} />
            <Typography variant="caption" sx={{ color: "text.disabled", mb: 2, textAlign: "center", fontWeight: 700, letterSpacing: "0.1em" }}>ANSWER</Typography>
            <Typography variant="h6" sx={{ textAlign: "center", fontWeight: 400, color: "text.secondary" }}><LatexText text={card.back} /></Typography>
          </Paper>
          <Paper className="glass-card" sx={{ p: 3, mb: 3, borderRadius: "16px", borderLeft: `4px solid ${isCorrect ? "#34D399" : "#F87171"}`, bgcolor: isCorrect ? "rgba(52,211,153,0.05)" : "rgba(248,113,113,0.05)" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              {isCorrect ? <CheckCircleOutlineOutlinedIcon sx={{ color: "#34D399", fontSize: 28 }} /> : <CancelOutlinedIcon sx={{ color: "#F87171", fontSize: 28 }} />}
              <Typography variant="h6" sx={{ fontWeight: 700, color: isCorrect ? "#34D399" : "#F87171" }}>
                {isCorrect ? "Self-scored: Got it" : "Self-scored: Missed it"}
              </Typography>
            </Box>
          </Paper>
          <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
            <Button variant="contained" endIcon={<ArrowForwardOutlinedIcon />} onClick={() => onNext(reviewAnswer)} sx={{ background: "var(--gradient-primary)", borderRadius: "8px", px: 4, py: 1.5, fontSize: "1.05rem" }}>
              {current + 1 >= items.length ? "See Results" : "Next Card"}
            </Button>
          </Box>
        </Box>
      );
    }
  }

  return (
    <Box>
      <ProgressBar current={current} total={items.length} />
      
      {/* 3D Flip Card Container */}
      <Box className="flashcard-container" sx={{ mb: 4 }}>
        <Box className={`flashcard-inner ${flipped ? "flashcard-flipped" : ""}`}>
          
          {/* Front Face */}
          <Paper
            className="flashcard-front glass-card"
            onClick={() => !flipped && setFlipped(true)}
            sx={{
              p: 6,
              borderRadius: "24px",
              cursor: flipped ? "default" : "pointer",
              boxShadow: "none",
              border: "1px solid var(--border)",
              "&:hover": flipped ? {} : { transform: "translateY(-4px)", boxShadow: "0 12px 32px rgba(0,0,0,0.2)", borderColor: "rgba(255,255,255,0.2)" },
              transition: "transform 0.2s"
            }}
          >
            <Typography variant="caption" sx={{ color: "text.disabled", mb: 3, textAlign: "center", fontWeight: 700, letterSpacing: "0.1em" }}>
              QUESTION — CLICK OR PRESS SPACE TO REVEAL
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, textAlign: "center", lineHeight: 1.4 }}>
              <LatexText text={card.front} />
            </Typography>
            {card.hint && (
              <Typography variant="body2" sx={{ mt: 4, textAlign: "center", fontStyle: "italic", color: "text.secondary", p: 2, bgcolor: "rgba(255,255,255,0.02)", borderRadius: "12px", border: "1px dashed var(--border)" }}>
                Hint: <LatexText text={card.hint} />
              </Typography>
            )}
          </Paper>

          {/* Back Face */}
          <Paper
            className="flashcard-back glass-card"
            sx={{
              p: 6,
              borderRadius: "24px",
              border: "1px solid var(--accent-purple)",
              boxShadow: "0 0 40px rgba(139, 92, 246, 0.15)",
            }}
          >
            <Typography variant="caption" sx={{ color: "text.disabled", mb: 3, textAlign: "center", fontWeight: 700, letterSpacing: "0.1em" }}>
              ANSWER
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, textAlign: "center", lineHeight: 1.4, mb: 4 }}>
              <LatexText text={card.back} />
            </Typography>
          </Paper>

        </Box>
      </Box>

      {flipped && (
        <Box sx={{ display: "flex", justifyContent: "center", gap: 3, mt: 4 }} className="animate-fade-in">
          <Button
            variant="outlined"
            size="large"
            color="error"
            startIcon={<CancelOutlinedIcon />}
            onClick={() => {
              const ans: QuizAnswer = { got_it: false };
              setFlipped(false);
              onNext(ans);
            }}
            sx={{ borderRadius: "12px", px: 5, py: 2, borderWidth: 2, fontSize: "1.1rem", fontWeight: 700, "&:hover": { borderWidth: 2 } }}
          >
            Missed It
          </Button>
          <Button
            variant="contained"
            size="large"
            color="success"
            startIcon={<CheckCircleOutlineOutlinedIcon />}
            onClick={() => {
              const ans: QuizAnswer = { got_it: true };
              onGotIt();
              setFlipped(false);
              onNext(ans);
            }}
            sx={{ borderRadius: "12px", px: 5, py: 2, background: "var(--gradient-success)", boxShadow: "0 8px 24px rgba(34,197,94,0.3)", fontSize: "1.1rem", fontWeight: 700 }}
          >
            Got It
          </Button>
        </Box>
      )}
    </Box>
  );
}
