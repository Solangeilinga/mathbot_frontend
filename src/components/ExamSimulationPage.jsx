import { useState, useEffect, useRef, useCallback } from "react";
import { subjectAPI, examAPI } from "../utils/api";
import { parseExamSubject } from "../utils/examParser";
import RichText from "./RichText";

const DEFAULT_DURATION = 2 * 60 * 60;

const formatTime = (seconds) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
};

export default function ExamSimulationPage({ chapter, session = "2025", onExit, showToast }) {
  const [timeLeft, setTimeLeft] = useState(DEFAULT_DURATION);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [subject, setSubject] = useState(null);
  const [exam, setExam] = useState(null);
  const [answers, setAnswers] = useState({});
  const [freeText, setFreeText] = useState("");
  const [phase, setPhase] = useState("exam");
  const [aiNote, setAiNote] = useState(null);
  const [aiCorrecting, setAiCorrecting] = useState(false);
  const [submissionError, setSubmissionError] = useState(null);

  const timerRef = useRef(null);
  const submittedRef = useRef(false);
  const timeLeftRef = useRef(timeLeft);
  const answersRef = useRef(answers);
  const freeTextRef = useRef(freeText);
  const submitRef = useRef(null);

  // Keep the timer's submit callback synchronized with the latest student answers.
  timeLeftRef.current = timeLeft;
  answersRef.current = answers;
  freeTextRef.current = freeText;

  useEffect(() => {
    let cancelled = false;
    async function loadSubject() {
      try {
        setLoading(true);
        setError(null);
        const data = await subjectAPI.getSubject(session, chapter);
        if (cancelled) return;
        const parsed = parseExamSubject(data.sujet);
        setSubject(data);
        setExam(parsed);
        setTimeLeft(parsed.durationSeconds || DEFAULT_DURATION);
        timeLeftRef.current = parsed.durationSeconds || DEFAULT_DURATION;
      } catch (err) {
        if (!cancelled) {
          setError(err.message || `Le sujet BEPC ${session} n'est pas disponible pour le moment.`);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadSubject();
    return () => { cancelled = true; };
  }, [chapter, session]);

  const doSubmit = useCallback(async (timedOut = false) => {
    if (submittedRef.current || !subject || !exam) return;

    const latestAnswers = { ...answersRef.current };
    const latestFreeText = freeTextRef.current;
    const questions = exam.questions || [];
    const answeredCount = questions.length
      ? questions.filter((q) => String(latestAnswers[q.id] || "").trim()).length
      : (latestFreeText.trim() ? 1 : 0);

    if (!timedOut && answeredCount === 0) {
      showToast?.("Réponds à au moins une question avant de soumettre.");
      return;
    }

    submittedRef.current = true;
    clearInterval(timerRef.current);
    setPhase("results");
    setSubmissionError(null);

    const responseText = questions.length
      ? questions.map((q) => {
          const answer = String(latestAnswers[q.id] || "").trim();
          if (!answer) return `Question ${q.number} : Non répondu.`;
          if (q.type === "choice") {
            const option = q.options.find((item) => item.letter === answer);
            return `Question ${q.number} : ${answer}. ${option?.text || ""}`;
          }
          return `Question ${q.number} :\n${answer}`;
        }).join("\n\n")
      : latestFreeText;

    setAiCorrecting(true);
    try {
      const correction = await subjectAPI.correctSubject(subject.sujet, responseText);
      setAiNote(correction);
      await examAPI.logResults(chapter, Math.round(Number(correction.note)), 20, Math.max(0, timeLeftRef.current));
    } catch (err) {
      setSubmissionError(err.message || "La correction ou l'enregistrement de ton résultat a échoué.");
      showToast?.("La correction n'a pas pu être terminée. Vérifie ta connexion puis réessaie.");
    } finally {
      setAiCorrecting(false);
    }
  }, [subject, exam, chapter, showToast]);

  submitRef.current = doSubmit;

  useEffect(() => {
    if (!subject || phase !== "exam") return undefined;
    timerRef.current = setInterval(() => {
      const remaining = timeLeftRef.current;
      if (remaining <= 1) {
        timeLeftRef.current = 0;
        setTimeLeft(0);
        clearInterval(timerRef.current);
        submitRef.current?.(true);
      } else {
        timeLeftRef.current = remaining - 1;
        setTimeLeft(remaining - 1);
      }
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [subject, phase]);

  const setAnswer = useCallback((questionId, value) => {
    setAnswers((previous) => ({ ...previous, [questionId]: value }));
  }, []);

  const retry = () => {
    submittedRef.current = false;
    setPhase("exam");
    setAnswers({});
    setFreeText("");
    setAiNote(null);
    setSubmissionError(null);
    const duration = exam?.durationSeconds || DEFAULT_DURATION;
    timeLeftRef.current = duration;
    setTimeLeft(duration);
  };

  if (loading) {
    return <div className="exam-loading"><div className="loading-spinner">⏳</div><p>Chargement du sujet BEPC…</p></div>;
  }

  if (error || !subject || !exam) {
    return (
      <div className="exam-error">
        <p>❌ {error || "Sujet introuvable."}</p>
        <button className="btn-secondary" onClick={onExit}>← Retour</button>
      </div>
    );
  }

  if (phase === "results") {
    return (
      <ResultsPage
        exam={exam}
        answers={answers}
        aiNote={aiNote}
        aiCorrecting={aiCorrecting}
        submissionError={submissionError}
        onRetry={retry}
        onExit={onExit}
      />
    );
  }

  const questions = exam.questions || [];
  const answered = questions.filter((q) => String(answers[q.id] || "").trim()).length;
  const total = questions.length;
  const duration = exam.durationSeconds || DEFAULT_DURATION;
  const timerColor = timeLeft < 600 ? "#ef4444" : timeLeft < 1800 ? "#f97316" : "#22c55e";
  let previousPart = "";
  let previousGroup = "";

  return (
    <div className="exam-root">
      <div className="exam-header">
        <div>
          <div className="exam-header-title">BURKINA FASO · BEPC {session}</div>
          <div className="exam-header-sub">
            Épreuve de mathématiques
            {exam.coefficient ? ` · Coefficient ${exam.coefficient}` : ""}
            {total ? ` · ${answered}/${total} questions traitées` : ""}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="exam-timer" style={{ color: timerColor }}>{formatTime(timeLeft)}</div>
          <div className="exam-timer-bar">
            <div className="exam-timer-fill" style={{ width: `${Math.max(0, (timeLeft / duration) * 100)}%`, background: timerColor }} />
          </div>
        </div>
      </div>

      <div className="exam-progress-bar">
        <div className="exam-progress-fill" style={{ width: `${total ? (answered / total) * 100 : (freeText.trim() ? 100 : 0)}%` }} />
      </div>

      <div className="exam-paper">
        <div className="exam-paper-heading">
          <div className="exam-paper-country">BURKINA FASO</div>
          <h2>EXAMEN DU B.E.P.C</h2>
          <h3>SESSION DE {session}</h3>
          <p>ÉPREUVE DE MATHÉMATIQUES</p>
          <div className="exam-paper-meta">
            <span>Durée : {Math.round(duration / 3600 * 10) / 10} heure(s)</span>
            {exam.coefficient && <span>Coefficient : {exam.coefficient}</span>}
          </div>
          <p className="exam-paper-instruction">Lis attentivement les consignes et traite les différentes parties du sujet.</p>
          {(exam.preamble || "").split("\n").filter((line) => /calculatrice|usage|figure|solution|copie|parties indépendantes|consignes/i.test(line)).length > 0 && (
            <div className="exam-paper-preamble">
              {(exam.preamble || "").split("\n").filter((line) => /calculatrice|usage|figure|solution|copie|parties indépendantes|consignes/i.test(line)).map((line, index) => (
                <p key={index}>{line}</p>
              ))}
            </div>
          )}
        </div>

        {total ? (
          <div className="exam-paper-questions">
            {questions.map((question, index) => {
              const newPart = question.partTitle && question.partTitle !== previousPart;
              if (newPart) {
                previousPart = question.partTitle;
                previousGroup = "";
              }
              const newGroup = question.groupTitle && question.groupTitle !== previousGroup;
              if (newGroup) previousGroup = question.groupTitle;
              return (
                <div key={question.id}>
                  {newPart && (
                    <>
                      <h3 className="exam-part-heading">{question.partTitle}</h3>
                      {question.partInstructions?.length > 0 && (
                        <p className="exam-part-instructions">{question.partInstructions.join(" ")}</p>
                      )}
                    </>
                  )}
                  {newGroup && (
                    <>
                      <h4 className="exam-exercise-heading">{question.groupTitle}</h4>
                      {question.groupInstructions?.length > 0 && (
                        <p className="exam-part-instructions">{question.groupInstructions.join(" ")}</p>
                      )}
                    </>
                  )}
                  <section className="exam-written-question">
                    <div className="exam-written-question-title">
                      <strong>{question.number}.</strong>
                      {question.points !== null && <span className="exam-question-points">({question.points} pt{question.points > 1 ? "s" : ""})</span>}
                    </div>
                    <p className="exam-written-question-text">{question.text || "Consigne à consulter dans le sujet original."}</p>
                    {question.type === "choice" ? (
                      <div className="exam-written-options">
                        {question.options.map((option) => (
                          <button
                            type="button"
                            key={option.letter}
                            className={`option-card ${answers[question.id] === option.letter ? "selected" : ""}`}
                            onClick={() => setAnswer(question.id, option.letter)}
                          >
                            <span className="option-badge">{option.letter}</span>
                            <span className="option-txt">{option.text}</span>
                            {answers[question.id] === option.letter && <span className="option-tick">✓</span>}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <textarea
                        className="answer-textarea exam-answer-field"
                        value={answers[question.id] || ""}
                        onChange={(event) => setAnswer(question.id, event.target.value)}
                        placeholder="Rédige ici ton raisonnement et ta réponse…"
                        rows={4}
                      />
                    )}
                  </section>
                </div>
              );
            })}
            <details className="exam-original-reference">
              <summary>Consulter le texte intégral du sujet</summary>
              <pre>{exam.originalText}</pre>
            </details>
          </div>
        ) : (
          <div className="exam-freetext-body">
            <div className="exam-freetext-subject">
              <h3>Sujet original</h3>
              <div className="subject-scroll">{exam.originalText}</div>
            </div>
            <div className="exam-freetext-answer">
              <h3>Ta copie</h3>
              <textarea
                className="answer-textarea"
                value={freeText}
                onChange={(event) => setFreeText(event.target.value)}
                placeholder="Rédige tes réponses ici…"
              />
            </div>
          </div>
        )}
      </div>

      <div className="exam-footer">
        <button className="btn-secondary" onClick={onExit}>← Quitter</button>
        <span className="exam-status">
          {total ? `${total - answered} question(s) restante(s)` : "Sujet à réponse rédigée"}
        </span>
        <button className="btn-finish" onClick={() => doSubmit(false)} disabled={aiCorrecting}>
          Soumettre ma copie
        </button>
      </div>
    </div>
  );
}

function ResultsPage({ exam, answers, aiNote, aiCorrecting, submissionError, onRetry, onExit }) {
  const note = aiNote?.note ?? null;
  const percentage = aiNote?.percentage ?? null;
  const color = percentage === null ? "var(--text-muted)" : percentage >= 60 ? "#22c55e" : "#ef4444";

  return (
    <div className="results-page">
      <div className="results-inner">
        <div className="results-score-card">
          <div className="rsc-left">
            {aiCorrecting ? (
              <div className="rsc-grade loading"><div className="rsc-spinner">⏳</div><p>Correction en cours…</p></div>
            ) : note !== null ? (
              <div className="rsc-grade">
                <div className="rsc-note" style={{ color }}>{note}<span className="rsc-denom">/20</span></div>
                <div className="rsc-pct" style={{ color }}>{percentage}%</div>
              </div>
            ) : (
              <div className="rsc-grade"><div className="rsc-note">–</div></div>
            )}
          </div>
          <div className="rsc-right">
            <div className="rsc-verdict">{percentage === null ? "Résultat en attente" : percentage >= 80 ? "Excellent travail !" : percentage >= 60 ? "Bon travail, continue !" : "Continue tes efforts !"}</div>
            <p>BEPC · Sujet d'entraînement</p>
          </div>
        </div>

        {submissionError && <div className="exam-submission-error">{submissionError}</div>}

        {aiCorrecting && (
          <div className="results-section">
            <h3 className="results-section-title">🦉 Correction de MathBot</h3>
            <div className="ai-correcting-card">
              <div className="typing-indicator">
                <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
                <span className="typing-text">MathBot analyse ta copie…</span>
              </div>
            </div>
          </div>
        )}

        {aiNote && !aiCorrecting && (
          <div className="results-section">
            <h3 className="results-section-title">🦉 Correction de MathBot</h3>
            <div className="ai-correction-card"><RichText text={aiNote.correction} /></div>
          </div>
        )}

        <div className="results-actions">
          <button className="btn-retry" onClick={onRetry}>🔄 Recommencer</button>
          <button className="btn-back" onClick={onExit}>← Retour aux annales</button>
        </div>
      </div>
    </div>
  );
}
