import { useState, useEffect } from "react";
import { progressionAPI } from "../utils/api";

const MEDALS = ["🥇", "🥈", "🥉"];

export default function Leaderboard({ currentUser }) {
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    progressionAPI
      .leaderboard()
      .then((data) => setEntries(data.leaderboard || []))
      .catch(() => setError(true));
  }, []);

  if (error) return null;

  return (
    <section className="leaderboard-card" aria-labelledby="leaderboard-heading">
      <div className="leaderboard-heading-row">
        <div>
          <p className="section-title">DÉFI COLLECTIF</p>
          <h2 className="leaderboard-title" id="leaderboard-heading">🏆 Classement</h2>
        </div>
        <span className="leaderboard-top-label">TOP 10</span>
      </div>

      {!entries ? (
        <div className="dash-loading" role="status">Chargement du classement...</div>
      ) : entries.length === 0 ? (
        <p className="dash-empty">Le classement est encore vide. Lance-toi et sois le premier à gagner de l’XP !</p>
      ) : (
        <div className="leaderboard-list">
          {entries.map((entry, i) => {
            const isMe = currentUser && entry.id === currentUser.id;
            const prenom = entry.prenom && entry.prenom !== "undefined" ? entry.prenom : "Élève";
            const nomInitiale = entry.nom && entry.nom !== "undefined" ? `${entry.nom[0]}.` : "";
            return (
              <div key={entry.id || i} className={`leaderboard-row ${isMe ? "me" : ""} ${i < 3 ? "podium-row" : ""}`} aria-label={`Position ${i + 1}, ${prenom} ${entry.xp} points XP`}>
                <span className={`leaderboard-rank rank-${i + 1}`}>{MEDALS[i] || `${i + 1}.`}</span>
                <span className="leaderboard-name">
                  {prenom} {nomInitiale}
                  {isMe && <span className="leaderboard-you"> (toi)</span>}
                </span>
                <span className="leaderboard-niveau">Niv. {entry.niveau}</span>
                <span className="leaderboard-xp">{entry.xp} XP</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
