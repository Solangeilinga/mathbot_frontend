import { useEffect, useState } from "react";
import { subjectAPI } from "../utils/api";

// Un sujet BEPC officiel (1er tour) couvre toujours plusieurs chapitres à la
// fois — il est donc stocké côté backend sous chapitre "Mixte" pour chaque
// session, jamais sous un seul chapitre. Les tags "chapitres" ci-dessous sont
// juste informatifs (thèmes réellement présents dans le sujet, pour l'affichage
// et le score par thème) — 2025/2023/2022/2021 sont de vrais sujets transcrits ;
// 2020 n'a pas été trouvé (aucune source fiable, probablement lié aux
// perturbations de cette session au Burkina Faso) : sa carte est donc
// désactivée (available: false, badge "Bientôt").
const ANNALES = [
  { year: "2025", chapitres: ["Mixte"] },
  { year: "2023", chapitres: ["Algèbre", "Géométrie", "Fonctions"] },
  { year: "2022", chapitres: ["Fonctions", "Algèbre", "Statistiques"] },
  { year: "2021", chapitres: ["Algèbre", "Géométrie", "Statistiques"] },
  { year: "2020", chapitres: ["Trigonométrie", "Fonctions", "Statistiques"], available: false },
];

function getScore(annale, chapitres) {
  if (!chapitres?.length) return null;
  // "Mixte" regroupe les examens blancs de toutes les années : on ne l'attribue pas à une annale précise
  const scores = annale.chapitres
    .filter(ch => ch !== "Mixte")
    .map(ch => chapitres.find(c => c.name === ch)?.score ?? null)
    .filter(s => s !== null);
  return scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
}

function scoreClass(s) {
  if (s === null) return "none";
  if (s >= 70)   return "good";
  if (s >= 50)   return "mid";
  return "low";
}

export default function AnnalesPage({ onStartExam, showToast, chapitres }) {
  const [annales, setAnnales] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [latestSession, setLatestSession] = useState("2025");
  const [isPremium, setIsPremium] = useState(false);

  useEffect(() => {
    let active = true;
    subjectAPI.getSessions()
       .then(({ sessions = [], latestSession: latest, isPremium: premium = false }) => {
        if (active) {
          setAnnales(sessions.map((year) => ({ year: String(year), chapitres: ANNALES.find((a) => a.year === String(year))?.chapitres || ["Mixte"] })));
          setLatestSession(String(latest || sessions[0] || "2025"));
          setIsPremium(Boolean(premium));
        }
      })
      .catch((err) => { if (active) showToast(err.message || "Impossible de charger les annales."); })
      .finally(() => { if (active) setLoadingSessions(false); });
    return () => { active = false; };
  }, [showToast]);

  return (
    <div className="annales-page" style={{ animation: "fade-in .4s ease" }}>
      <div className="annales-card">
        <h2 className="annales-title">Annales BEPC — Burkina Faso</h2>
        <p className="annales-sub">Entraîne-toi sur les vrais sujets du BEPC</p>
        {!isPremium && <p className="annales-sub">En Gratuit, la session la plus récente est incluse. Les sessions précédentes sont réservées à Premium.</p>}

        {loadingSessions ? <p className="annales-sub">Chargement des sessions…</p> : annales.length === 0 ? <p className="annales-sub">Aucune session disponible pour le moment.</p> : annales.map(a => {
          const available = true;
          const s = available ? getScore(a, chapitres) : null;
          return (
            <article
              key={a.year}
              className={`annale-item ${available ? "" : "disabled"}`}
              aria-disabled={!available}
            >
              <div className="annale-year">{a.year}</div>
              <div className="annale-info">
                <div className="annale-title-text">Sujet BEPC<span className="annale-title-year"> {a.year}</span></div>
                <div className="annale-tags">{a.chapitres.join(" · ")}</div>
              </div>
              <div className={`annale-score ${scoreClass(s)}`}>{s !== null ? `${s}%` : "—"}</div>
              {available ? (
                <button
                  type="button"
                  className="annale-start-btn"
                  onClick={e => {
                    e.stopPropagation();
                    onStartExam("Mixte", a.year, "annale");
                    showToast(`Sujet BEPC ${a.year} — Bonne chance !`);
                  }}
                >
                  Commencer →
                </button>
              ) : (
                <span className="annale-soon">Bientôt</span>
              )}
            </article>
          );
        })}

        <div className="annales-banner">
          <div>
            <div className="annales-banner-title">Mode Examen Blanc</div>
            <div className="annales-banner-sub">2h chrono · 1 démonstration gratuite par compte</div>
          </div>
          <button
            type="button"
            className="annales-exam-btn"
            onClick={() => {
              onStartExam("Mixte", latestSession, "demo");
              showToast("Mode Examen Blanc lancé !");
            }}
          >
            🎓 Lancer l'examen
          </button>
        </div>
      </div>
    </div>
  );
}