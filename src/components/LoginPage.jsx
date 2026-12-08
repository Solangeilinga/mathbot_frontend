import { useState } from "react";

export default function LoginPage({ onLogin, onRegister, error, loading }) {
  const [tab, setTab] = useState("login");
  const [form, setForm] = useState({ nom: "", prenom: "", email: "", password: "" });
  const set = (field) => (event) => setForm(previous => ({ ...previous, [field]: event.target.value }));
  const handleSubmit = (event) => {
    event.preventDefault();
    tab === "login"
      ? onLogin(form.email, form.password)
      : onRegister(form.nom, form.prenom, form.email, form.password);
  };

  return (
    <main className="login-page">
      <div className="login-shell">
        <section className="login-intro" aria-label="Présentation de MathBot">
          <div className="login-intro-brand"><span aria-hidden="true">🦉</span> MathBot</div>
          <div className="login-owl-stage" aria-hidden="true">
            <div className="login-orbit orbit-one" />
            <div className="login-orbit orbit-two" />
            <div className="login-owl-large">🦉</div>
            <span className="owl-spark spark-one">✦</span>
            <span className="owl-spark spark-two">＋</span>
          </div>
          <p className="login-eyebrow">TON PARTENAIRE DE RÉVISION</p>
          <h1>Le BEPC se prépare <span>un pas à la fois.</span></h1>
          <p className="login-intro-copy">
            Révise les mathématiques, pose tes questions et entraîne-toi avec ton tuteur intelligent.
          </p>
          <div className="login-benefits">
            <span><i>✓</i> Des explications adaptées à ton rythme</span>
            <span><i>✓</i> Des exercices pour progresser</span>
            <span><i>✓</i> Un suivi de tes acquis</span>
          </div>
        </section>

        <section className="login-card" aria-label={tab === "login" ? "Connexion" : "Inscription"}>
          <div className="login-logo">
            <span className="login-owl" aria-hidden="true">✦</span>
            <div>
              <div className="login-logo-text"><span className="gold">Bienvenue</span></div>
              <div className="login-logo-sub">Connecte-toi pour reprendre tes révisions.</div>
            </div>
          </div>

          <div className="login-tabs" role="tablist" aria-label="Choisir une action">
            <button className={`login-tab ${tab === "login" ? "active" : ""}`} onClick={() => setTab("login")} type="button" role="tab" aria-selected={tab === "login"}>Connexion</button>
            <button className={`login-tab ${tab === "register" ? "active" : ""}`} onClick={() => setTab("register")} type="button" role="tab" aria-selected={tab === "register"}>Inscription</button>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            {tab === "register" && (
              <div className="login-row2">
                <div className="login-field">
                  <label className="login-label" htmlFor="register-nom">Nom</label>
                  <input id="register-nom" className="login-input" type="text" placeholder="Traore" autoComplete="family-name" value={form.nom} onChange={set("nom")} required />
                </div>
                <div className="login-field">
                  <label className="login-label" htmlFor="register-prenom">Prénom</label>
                  <input id="register-prenom" className="login-input" type="text" placeholder="Issouf" autoComplete="given-name" value={form.prenom} onChange={set("prenom")} required />
                </div>
              </div>
            )}
            <div className="login-field">
              <label className="login-label" htmlFor="auth-email">Adresse e-mail</label>
              <input id="auth-email" className="login-input" type="email" placeholder="toi@exemple.bf" autoComplete="email" value={form.email} onChange={set("email")} required />
            </div>
            <div className="login-field">
              <label className="login-label" htmlFor="auth-password">Mot de passe</label>
              <input id="auth-password" className="login-input" type="password" placeholder="Au moins 6 caractères" autoComplete={tab === "login" ? "current-password" : "new-password"} value={form.password} onChange={set("password")} required minLength={6} />
            </div>
            {error && <div className="login-error" role="alert">{error}</div>}
            <button className="login-submit" type="submit" disabled={loading}>
              {loading ? "Chargement..." : tab === "login" ? "Se connecter" : "Créer mon compte"}
              {!loading && <span aria-hidden="true"> →</span>}
            </button>
          </form>
          <p className="login-hint">
            {tab === "login" ? "Pas encore de compte ? " : "Déjà inscrit ? "}
            <button className="login-switch" onClick={() => setTab(tab === "login" ? "register" : "login")} type="button">
              {tab === "login" ? "Créer un compte" : "Me connecter"}
            </button>
          </p>
          <p className="login-footer-note">MathBot · Tuteur IA de mathématiques · BEPC Burkina Faso</p>
        </section>
      </div>
    </main>
  );
}
