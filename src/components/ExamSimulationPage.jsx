import { useState, useEffect, useRef, useCallback } from "react";
import { subjectAPI, examAPI } from "../utils/api";
import RichText from "./RichText";

const EXAM_DURATION = 2 * 60 * 60;

// ── Parser robuste a/b/c/d et A/B/C/D ────────────────────────────────────────
function parseSujet(sujetText) {
  const lines     = sujetText.split("\n").map(l => l.trim());
  const questions = [];
  let current     = null;

  const optReg  = /^([a-dA-D])[.)]\s+(.+)/;
  const qNumReg = /^(\d+\.\d+)\)\s*(.*)/;

  for (const line of lines) {
    if (!line || line.startsWith("━") || line.startsWith("═") || line.startsWith("─")) continue;

    const optMatch = line.match(optReg);
    if (optMatch && current) {
      current.options.push({
        letter:  optMatch[1].toUpperCase(),
        text:    optMatch[2].trim(),
        correct: false,
      });
      continue;
    }

    const qMatch = line.match(qNumReg);
    if (qMatch) {
      if (current && current.options.length >= 2) questions.push(current);
      const qText = qMatch[2].trim();
      current = {
        id:      questions.length + 1,
        numStr:  qMatch[1],
        text:    qText,
        options: [],
        pendingText: qText.length <= 3,
      };
      continue;
    }

    if (current?.pendingText && !optReg.test(line) && line.length > 5) {
      current.text       += (current.text ? " " : "") + line;
      current.pendingText = false;
    }
  }
  if (current && current.options.length >= 2) questions.push(current);

  return questions.filter(q => q.text.length > 3);
}

const fmt = s => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`;
};

export default function ExamSimulationPage({ chapter, session = "2025", mode = "annale", onExit, showToast }) {
  const [timeLeft, setTimeLeft]   = useState(EXAM_DURATION);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [subject, setSubject]     = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers]     = useState({});
  const [currentQ, setCurrentQ]   = useState(0);
  const [phase, setPhase]         = useState("exam"); // "exam" | "results"
  const [results, setResults]     = useState(null);
  const [aiNote, setAiNote]       = useState(null);
  const [aiCorrecting, setAiCorrecting] = useState(false);
  const [demoIsPremium, setDemoIsPremium] = useState(false);
  const [attemptId, setAttemptId] = useState(null);
  const [freeText, setFreeText]   = useState("");
  const timerRef  = useRef(null);
  const submitted = useRef(false);
  const doSubmitRef = useRef(null);

  // Charge le sujet demandé (session + chapitre exacts) — pas de repli silencieux
  // sur un autre sujet : mieux vaut dire clairement "pas encore disponible" que
  // de faire croire qu'une année propose un contenu qu'elle n'a pas.
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await subjectAPI.getSubject(session, chapter);
        const attempt = await examAPI.startAttempt(data.id, mode);
        setDemoIsPremium(Boolean(attempt.isPremium));
        setAttemptId(attempt.attemptId);
        setSubject(data);
        setQuestions(parseSujet(data.sujet));
      } catch (err) {
        setError(err?.message || 
          `Le sujet BEPC ${session} n'est pas encore disponible. ` +
          `Les sujets 2025, 2023, 2022 et 2021 sont actifs — reviens aux annales et essaie l'un d'eux.`
        );
      } finally {
        setLoading(false);
      }
    })();
  }, [chapter, session, mode]);

  // Timer
  useEffect(() => {
    if (!subject || phase !== "exam" || mode !== "demo") return;
    timerRef.current = setInterval(() => {
      setTimeLeft(p => {
        if (p <= 1) {
          clearInterval(timerRef.current);
          // Read the latest callback so the timer never submits stale answers
          // or a callback captured before the server attempt was created.
          doSubmitRef.current?.({ force: true });
          return 0;
        }
        return p - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [subject, phase, mode]); // eslint-disable-line

  const doSubmit = useCallback(async ({ force = false } = {}) => {
    if (submitted.current || !attemptId) return;
    submitted.current = true;
    clearInterval(timerRef.current);

    let submissionText = "";
    let resultDetail = null;
    let answered = 0;

    if (questions.length > 0) {
      resultDetail = questions.map(q => ({
        q,
        userLetter: answers[q.id] || null,
        skipped: !answers[q.id],
      }));
      answered = resultDetail.filter(d => !d.skipped).length;
      if (answered === 0 && !force) {
        showToast("⚠️ Réponds à au moins une question");
        submitted.current = false;
        return;
      }
      submissionText = resultDetail.map(d => {
        if (d.skipped) return `Q${d.q.id} (${d.q.numStr}): Non répondu`;
        // Ne pas renvoyer le texte d'option fourni par le navigateur :
        // le serveur dispose du sujet original et recalcule la correction.
        return `Q${d.q.id} (${d.q.numStr}): ${d.userLetter}`;
      }).join("\n");
      setResults({ detail: resultDetail, answered, total: questions.length });
    } else if (freeText.trim()) {
      submissionText = freeText.trim();
      setResults({ freeText: true, answered: 1, total: 1 });
    } else if (force) {
      // A timeout must close the server attempt even when the student left it blank.
      submissionText = "Aucune réponse fournie par l'élève.";
      setResults({ freeText: true, answered: 0, total: 1 });
    } else {
      showToast("⚠️ Rédige au moins une réponse");
      submitted.current = false;
      return;
    }

    setPhase("results");
    setAiCorrecting(true);
    try {
      const r = await examAPI.submitAttempt(attemptId, submissionText, mode === "demo" ? timeLeft : 0);
      setAiNote({
        note: r.note,
        percentage: r.percentage,
        correction: r.correction,
        xpGagne: r.xpGagne,
        totalXP: r.totalXP,
        niveau: r.niveau,
        verified: r.verified,
      });
    } catch (err) {
      showToast(err?.message || "❌ Erreur lors de la correction");
      setPhase("exam");
      submitted.current = false;
    } finally {
      setAiCorrecting(false);
    }
  }, [questions, answers, freeText, attemptId, timeLeft, mode, showToast]);

  // Keep the timer pointed at the newest callback after answers/state change.
  doSubmitRef.current = doSubmit;

  const selectAnswer = useCallback((qId, letter) => {
    setAnswers(p => ({ ...p, [qId]: letter }));
  }, []);

  // ── États d'affichage ─────────────────────────────────────────────────────

  if (loading) return (
    <div className="exam-loading">
      <div className="loading-spinner">⏳</div>
      <p>Chargement du sujet BEPC…</p>
    </div>
  );

  if (error) return (
    <div className="exam-error">
      <p>❌ {error}</p>
      <button type="button" className="btn-secondary" onClick={onExit}>← Retour</button>
    </div>
  );

  if (!subject) return (
    <div className="exam-error">
      <p>❌ Sujet introuvable</p>
      <button className="btn-secondary" onClick={onExit}>← Retour</button>
    </div>
  );

  if (phase === "results") {
    return (
      <ResultsPage
        results={results}
        aiNote={aiNote}
        aiCorrecting={aiCorrecting}
        allowRetry={mode !== "demo" || demoIsPremium}
        onRetry={async () => {
          try {
            const attempt = await examAPI.startAttempt(subject.id, mode);
            setAttemptId(attempt.attemptId);
            setDemoIsPremium(Boolean(attempt.isPremium));
            submitted.current = false;
            setPhase("exam"); setResults(null); setAiNote(null);
            setAnswers({}); setCurrentQ(0); setTimeLeft(EXAM_DURATION); setFreeText("");
          } catch (err) {
            showToast(err?.message || "Impossible de recommencer cet examen.");
          }
        }}
        onExit={onExit}
      />
    );
  }

  const totalQ    = questions.length;
  const answered  = Object.keys(answers).length;
  const timerColor = timeLeft < 600 ? "#ef4444" : timeLeft < 1800 ? "#f97316" : "#22c55e";

  return (
    <div className="exam-root">
      {/* Header */}
      <div className="exam-header">
        <div>
          <div className="exam-header-title">{mode === "demo" ? `BEPC ${session} — Examen Blanc` : `Annale BEPC ${session}`}</div>
          <div className="exam-header-sub">{answered}/{totalQ} réponses</div>
        </div>
        {mode === "demo" ? (
          <div style={{ textAlign: "right" }}>
            <div className="exam-timer" style={{ color: timerColor }}>{fmt(timeLeft)}</div>
            <div className="exam-timer-bar">
              <div className="exam-timer-fill" style={{ width: `${timeLeft / EXAM_DURATION * 100}%`, background: timerColor }} />
            </div>
          </div>
        ) : <div className="exam-header-sub">Mode entraînement · Sans chronomètre</div>}
      </div>

      {/* Barre progression */}
      <div className="exam-progress-bar">
        <div className="exam-progress-fill" style={{ width: `${totalQ > 0 ? answered / totalQ * 100 : 0}%` }} />
      </div>

      {questions.length > 0 ? (
        <div className="exam-body">
          {/* Nav questions */}
          <div className="exam-nav-panel">
            <div className="exam-nav-title">Questions</div>
            <div className="exam-nav-grid">
              {questions.map((q, i) => (
                <button type="button" key={q.id}
                  aria-label={`Aller à la question ${i + 1}`}
                  aria-current={i === currentQ ? "step" : undefined}
                  className={`exam-nav-btn ${i === currentQ ? "current" : ""} ${answers[q.id] ? "answered" : ""}`}
                  onClick={() => setCurrentQ(i)}
                >{i + 1}</button>
              ))}
            </div>
            <div className="exam-nav-legend">
              <div><span className="leg-dot answered" /> Répondu</div>
              <div><span className="leg-dot current" /> Actuel</div>
              <div><span className="leg-dot" /> En attente</div>
            </div>
          </div>

          {/* Question active */}
          <div className="exam-question-panel">
            {questions[currentQ] && (
              <QuestionCard
                question={questions[currentQ]}
                index={currentQ}
                total={totalQ}
                selected={answers[questions[currentQ].id]}
                onSelect={l => selectAnswer(questions[currentQ].id, l)}
                onPrev={() => setCurrentQ(i => Math.max(0, i - 1))}
                onNext={() => setCurrentQ(i => Math.min(totalQ - 1, i + 1))}
              />
            )}
          </div>
        </div>
      ) : (
        /* Fallback texte libre */
        <div className="exam-freetext-body">
          <div className="exam-freetext-subject">
            <h3>Sujet</h3>
            <div className="subject-scroll">
              {subject.sujet.split("\n").map((l, i) => (
                <div key={i} className="subject-line">{l || "\u00A0"}</div>
              ))}
            </div>
          </div>
          <div className="exam-freetext-answer">
            <h3>Vos réponses</h3>
            <textarea
              aria-label="Rédige tes réponses ici"
              className="answer-textarea"
              value={freeText}
              onChange={e => setFreeText(e.target.value)}
              placeholder="Rédigez vos réponses ici…"
            />
            <p className="answer-count">{freeText.length} caractères</p>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="exam-footer">
        <button className="btn-secondary" onClick={onExit}>← Annuler</button>
        <span className="exam-status">
          {totalQ > 0 && answered < totalQ
            ? `${totalQ - answered} question(s) restante(s)`
            : answered === totalQ && totalQ > 0 ? "✅ Tout répondu !" : ""}
        </span>
        <button
          type="button"
          className="btn-finish"
          onClick={doSubmit}
          disabled={aiCorrecting || (totalQ > 0 ? answered === 0 : !freeText.trim())}
        >
          ✅ Soumettre
        </button>
      </div>
    </div>
  );
}

// ── Carte de question ─────────────────────────────────────────────────────────
function QuestionCard({ question, index, total, selected, onSelect, onPrev, onNext }) {
  return (
    <div className="question-card">
      <div className="question-meta">
        <span className="q-badge">Q {index + 1}<span className="q-total">/{total}</span></span>
        <span className="q-ref">{question.numStr}</span>
      </div>
      <p className="question-text">{question.text}</p>
      <div className="options-list">
        {question.options.map(opt => (
          <button type="button" key={opt.letter}
            className={`option-card ${selected === opt.letter ? "selected" : ""}`}
            onClick={() => onSelect(opt.letter)}
          >
            <span className={`option-badge ${selected === opt.letter ? "active" : ""}`}>{opt.letter}</span>
            <span className="option-txt">{opt.text}</span>
            {selected === opt.letter && <span className="option-tick">✓</span>}
          </button>
        ))}
      </div>
      <div className="q-nav">
        <button type="button" className="btn-q-nav" onClick={onPrev} disabled={index === 0}>← Préc.</button>
        <div className="q-dots">
          {Array.from({ length: Math.min(total, 12) }, (_, i) => (
            <span key={i} className={`q-dot ${i === index ? "active" : ""} ${i < index ? "done" : ""}`} />
          ))}
        </div>
        <button type="button" className="btn-q-nav right" onClick={onNext} disabled={index === total - 1}>Suiv. →</button>
      </div>
    </div>
  );
}

// ── Résultats ─────────────────────────────────────────────────────────────────
function ResultsPage({ results, aiNote, aiCorrecting, allowRetry = true, onRetry, onExit }) {
  const pct  = aiNote?.percentage ?? null;
  const note = aiNote?.note ?? null;

  const gradeColor = pct === null ? "var(--text-muted)"
    : pct >= 80 ? "#22c55e"
    : pct >= 70 ? "#4ade80"
    : pct >= 60 ? "#f97316"
    : pct >= 50 ? "#fb923c"
    : "#ef4444";

  const verdict = pct === null ? ""
    : pct >= 80 ? "Excellent ! 🎉"
    : pct >= 70 ? "Très bien 👍"
    : pct >= 60 ? "Assez bien"
    : pct >= 50 ? "Peut mieux faire"
    : "À retravailler 💪";

  return (
    <div className="results-page">
      <div className="results-inner">

        {/* Score */}
        <div className="results-score-card">
          <div className="rsc-left">
            {aiCorrecting ? (
              <div className="rsc-grade loading">
                <div className="rsc-spinner">⏳</div>
                <p>Correction en cours…</p>
              </div>
            ) : note !== null ? (
              <div className="rsc-grade">
                <div className="rsc-note" style={{ color: gradeColor }}>{note}<span className="rsc-denom">/20</span></div>
                <div className="rsc-pct" style={{ color: gradeColor }}>{pct}%</div>
              </div>
            ) : (
              <div className="rsc-grade">
                <div className="rsc-note" style={{ color: "var(--text-muted)" }}>–</div>
              </div>
            )}
          </div>
          <div className="rsc-right">
            {verdict && <div className="rsc-verdict">{verdict}</div>}
            {aiNote?.verified && (
              <div className="rsc-verdict" style={{ marginTop: 8, color: "var(--gold-light)" }}>
                +{aiNote.xpGagne} XP · Niveau {aiNote.niveau}
              </div>
            )}
            {!results?.freeText && (
              <div className="rsc-stats">
                <div className="rsc-stat"><span className="rsc-stat-num">{results?.total || 0}</span><span className="rsc-stat-lbl">Questions</span></div>
                <div className="rsc-stat"><span className="rsc-stat-num green">{results?.answered || 0}</span><span className="rsc-stat-lbl">Répondues</span></div>
                <div className="rsc-stat"><span className="rsc-stat-num muted">{(results?.total || 0) - (results?.answered || 0)}</span><span className="rsc-stat-lbl">Ignorées</span></div>
              </div>
            )}
          </div>
        </div>

        {/* Récap réponses */}
        {results?.detail && (
          <div className="results-section">
            <h3 className="results-section-title">📋 Tes réponses</h3>
            <div className="answers-recap-grid">
              {results.detail.map(({ q, userLetter, skipped: sk }) => {
                const opt = userLetter ? q.options.find(o => o.letter === userLetter) : null;
                return (
                  <div key={q.id} className={`ar-card ${sk ? "ar-skip" : "ar-answered"}`}>
                    <div className="ar-head">
                      <span className="ar-num">{q.numStr}</span>
                      {sk
                        ? <span className="ar-badge skip">—</span>
                        : <span className="ar-badge ans">{userLetter}</span>
                      }
                    </div>
                    <div className="ar-qtext">{q.text.length > 60 ? q.text.slice(0, 60) + "…" : q.text}</div>
                    {!sk && opt && <div className="ar-opttext">{opt.text.length > 50 ? opt.text.slice(0, 50) + "…" : opt.text}</div>}
                    {sk && <div className="ar-skipped-label">Non répondu</div>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Correction IA */}
        {aiCorrecting && (
          <div className="results-section">
            <h3 className="results-section-title">🦉 Correction de MathBot</h3>
            <div className="ai-correcting-card">
              <div className="typing-indicator">
                <span className="typing-dot"/><span className="typing-dot"/><span className="typing-dot"/>
                <span className="typing-text">MathBot analyse ta copie…</span>
              </div>
            </div>
          </div>
        )}

        {aiNote && !aiCorrecting && (
          <div className="results-section">
            <h3 className="results-section-title">🦉 Correction de MathBot</h3>
            <div className="ai-correction-card">
              <RichText text={aiNote.correction} />
            </div>
          </div>
        )}

        <div className="results-actions">
          {allowRetry && <button type="button" className="btn-retry" onClick={onRetry}>🔄 Recommencer</button>}
          <button type="button" className="btn-back"  onClick={onExit}>← Retour aux annales</button>
        </div>
      </div>
    </div>
  );
}