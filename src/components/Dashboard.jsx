import Leaderboard from "./Leaderboard";

export default function Dashboard({ onChapterClick, onOpenAnnales, user, chapitres, stats, loading }) {
  if (loading) {
    return (
      <div className="dashboard">
        <section className="dash-card" aria-live="polite">
          <div className="dash-loading">Chargement de ta progression...</div>
        </section>
      </div>
    );
  }

  return (
    <div className="dashboard" style={{ animation: "fade-in .4s ease" }}>
      <section className="dash-card">
        <div className="dash-hero">
          <div>
            <p className="section-title">TON ESPACE D’APPRENTISSAGE</p>
            <h1 className="dash-welcome">Bon retour, {user?.prenom || "élève"} 👋</h1>
            <p className="dash-sub">
              Chaque exercice te rapproche de ton objectif. Continue à progresser à ton rythme.
            </p>
          </div>
          <div className="dash-level-pill">
            <span aria-hidden="true">✦</span> Niveau {user?.niveau || 1}
            <strong>{user?.xp || 0} XP</strong>
          </div>
        </div>

        <div className="stats-grid" aria-label="Résumé de ta progression">
          {stats.map((s) => (
            <div key={s.label} className="stat-box">
              <div className="stat-num">{s.num}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="dash-section-heading">
          <div>
            <p className="section-title">PROGRAMME BEPC</p>
            <h2 className="dash-section-title">Choisis ton prochain chapitre</h2>
          </div>
          <button className="dash-text-action" onClick={onOpenAnnales} type="button">
            Voir les annales <span aria-hidden="true">→</span>
          </button>
        </div>

        {chapitres.length === 0 ? (
          <p className="dash-empty">Commence une session pour voir ta progression !</p>
        ) : (
          <div className="chapters-grid">
            {chapitres.map((ch, index) => {
              const isMixed = ch.name === "Mixte";
              return (
                <button
                  key={ch.name}
                  type="button"
                  className="chapter-card"
                  onClick={() => (isMixed ? onOpenAnnales() : onChapterClick(ch.name))}
                  aria-label={`${isMixed ? "Ouvrir les annales" : "Réviser"} : ${ch.label || ch.name}`}
                  style={{ animationDelay: `${index * 45}ms` }}
                >
                  <span className="chapter-card-topline">
                    <span className="chapter-icon" aria-hidden="true">
                      {isMixed ? "🏆" : ch.name === "Algèbre" ? "∑" : ch.name === "Fonctions" ? "ƒ" : ch.name === "Géométrie" ? "△" : ch.name === "Trigonométrie" ? "∠" : "▥"}
                    </span>
                    <span className="chapter-open" aria-hidden="true">↗</span>
                  </span>
                  <span className="chapter-name">{ch.label || ch.name}</span>
                  <span className="chapter-sub">{ch.sub || (isMixed ? "Sujets et examens blancs" : "Révise les notions essentielles")}</span>
                  <span className="progress-bar" aria-label={`Progression : ${ch.score}%`}>
                    <span className={`progress-fill ${ch.color}`} style={{ width: `${ch.score}%` }} />
                  </span>
                  <span className="chapter-footer">
                    <span className="chapter-score-text">{ch.score}/100 · {ch.exercices} ex.</span>
                    <span className={`badge ${ch.badgeClass}`}>{ch.badge}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <Leaderboard currentUser={user} />
    </div>
  );
}
