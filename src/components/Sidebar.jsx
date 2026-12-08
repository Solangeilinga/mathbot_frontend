import MemoryCard from "./MemoryCard";

const CHAPTERS_ORDER = ["Algèbre", "Fonctions", "Géométrie", "Trigonométrie", "Statistiques"];

export default function Sidebar({ currentChapter, setCurrentChapter, showToast, user, chapitres }) {
  const prenom = (user?.prenom && user.prenom !== "undefined" && user.prenom !== "null") ? user.prenom : "";
  const nom = (user?.nom && user.nom !== "undefined" && user.nom !== "null") ? user.nom : "";
  const initials = ((prenom[0] || "") + (nom[0] || "")).toUpperCase() || "?";
  const displayName = prenom ? (nom ? `${prenom} ${nom[0]}.` : prenom) : (nom || "Mon compte");
  const xp = user?.xp ?? 0;
  const niveau = user?.niveau ?? 1;
  const getScore = (ch) => chapitres?.find(c => c.name === ch)?.score ?? 0;
  const pctClass = (s) => s >= 75 ? "green" : s >= 55 ? "orange" : "red";

  return (
    <aside className="sidebar" aria-label="Navigation des chapitres">
      <div className="sidebar-avatar" aria-hidden="true">{initials}</div>
      <div className="sidebar-username">{displayName}</div>
      <div className="sidebar-level">Niveau {niveau} · {xp} XP</div>
      <div className="level-bar" aria-label={`${xp % 100}% vers le niveau suivant`}>
        <div className="level-fill" style={{ width: `${Math.min(xp % 100, 100)}%` }} />
      </div>

      <div className="sidebar-section-label">Chapitres</div>
      <div className="sidebar-chapters">
        {CHAPTERS_ORDER.map(ch => {
          const score = getScore(ch);
          const active = currentChapter === ch;
          return (
            <button
              key={ch}
              type="button"
              className={`sidebar-item ${active ? "active" : ""}`}
              onClick={() => { setCurrentChapter(ch); showToast(`Chapitre : ${ch}`); }}
              aria-current={active ? "page" : undefined}
            >
              <span className="sidebar-ch-name">{ch}</span>
              <span className={`sidebar-pct ${!active ? pctClass(score) : ""}`}>{score}%</span>
            </button>
          );
        })}
      </div>

      <MemoryCard currentChapter={currentChapter} />
    </aside>
  );
}
