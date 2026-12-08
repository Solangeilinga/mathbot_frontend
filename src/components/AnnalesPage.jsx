// Les sujets 2021, 2022 et 2023 sont transcrits depuis des sujets BEPC burkinabè.
// Les entrées 2025 en base sont un sujet de démonstration, pas le sujet officiel :
// elles restent donc masquées des annales jusqu'à leur remplacement par une transcription vérifiée.
// Le sujet officiel 2026 doit également être intégré avant d'être proposé aux élèves.

const ANNALES = [
  { year: "2026", chapitres: [], available: false, status: "Transcription à intégrer" },
  { year: "2025", chapitres: [], available: false, status: "Sujet officiel à intégrer" },
  { year: "2023", chapitres: ["Algèbre", "Géométrie", "Fonctions"], available: true },
  { year: "2022", chapitres: ["Fonctions", "Algèbre", "Statistiques"], available: true },
  { year: "2021", chapitres: ["Algèbre", "Géométrie", "Statistiques"], available: true },
];

function getScore(annale, chapitres) {
  if (!chapitres?.length) return null;
  const scores = annale.chapitres
    .filter((chapter) => chapter !== "Mixte")
    .map((chapter) => chapitres.find((item) => item.name === chapter)?.score ?? null)
    .filter((score) => score !== null);
  return scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
}

function scoreClass(score) {
  if (score === null) return "none";
  if (score >= 70) return "good";
  if (score >= 50) return "mid";
  return "low";
}

export default function AnnalesPage({ onStartExam, showToast, chapitres }) {
  return (
    <div className="annales-page" style={{ animation: "fade-in .4s ease" }}>
      <div className="annales-card">
        <h2 className="annales-title">Annales BEPC — Burkina Faso</h2>
        <p className="annales-sub">Entraîne-toi sur les sujets officiels déjà vérifiés</p>

        {ANNALES.map((annale) => {
          const available = annale.available === true;
          const score = available ? getScore(annale, chapitres) : null;
          return (
            <div
              key={annale.year}
              className={`annale-item ${available ? "" : "disabled"}`}
              aria-disabled={!available}
            >
              <div className="annale-year">{annale.year}</div>
              <div className="annale-info">
                <div className="annale-title-text">Sujet BEPC <span className="annale-title-year">{annale.year}</span></div>
                <div className="annale-tags">{available ? annale.chapitres.join(" · ") : annale.status}</div>
              </div>
              <div className={`annale-score ${scoreClass(score)}`}>{score !== null ? `${score}%` : "—"}</div>
              {available ? (
                <button
                  className="annale-start-btn"
                  onClick={() => {
                    onStartExam("Mixte", annale.year);
                    showToast(`Sujet BEPC ${annale.year} — Bonne chance !`);
                  }}
                >
                  Commencer →
                </button>
              ) : (
                <span className="annale-soon">À intégrer</span>
              )}
            </div>
          );
        })}

        <div className="annales-banner">
          <div>
            <div className="annales-banner-title">Mode Examen Blanc</div>
            <div className="annales-banner-sub">2h chrono · Conditions d'examen</div>
          </div>
          <button
            className="annales-exam-btn"
            onClick={() => {
              onStartExam("Mixte", "2023");
              showToast("Examen blanc BEPC 2023 lancé !");
            }}
          >
            🎓 Lancer l'examen
          </button>
        </div>
      </div>
    </div>
  );
}
