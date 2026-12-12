import { useCallback, useEffect, useRef, useState } from "react";
import { adminAPI } from "../utils/api";

const TABS = [
  ["overview", "Vue d'ensemble"],
  ["users", "Utilisateurs"],
  ["payments", "Paiements"],
  ["ai", "Consommation IA"],
  ["audit", "Journal d'activité"],
  ["learning", "Pédagogie"],
];
const number = value => Number(value || 0).toLocaleString("fr-FR");
const money = value => number(value) + " FCFA";

export default function AdminDashboard({ currentUser }) {
  const [tab, setTab] = useState(currentUser?.role === "support" ? "users" : "overview");
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0 });
  const [payments, setPayments] = useState([]);
  const [usage, setUsage] = useState([]);
  const [logs, setLogs] = useState([]);
  const [learning, setLearning] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const isCurrentRequest = () => requestIdRef.current === requestId;
    setLoading(true); setError("");
    try {
      if (tab === "overview") {
        const data = await adminAPI.overview();
        if (isCurrentRequest()) setOverview(data);
      }
      if (tab === "users") {
        const data = await adminAPI.users(search, page);
        if (isCurrentRequest()) {
          setUsers(data.users || []);
          setPagination(data.pagination || { page, limit: 20, total: 0 });
        }
      }
      if (tab === "payments") {
        const data = await adminAPI.payments();
        if (isCurrentRequest()) setPayments(data.payments || []);
      }
      if (tab === "ai") {
        const data = await adminAPI.aiUsage();
        if (isCurrentRequest()) setUsage(data.usage || []);
      }
      if (tab === "audit") {
        const data = await adminAPI.auditLogs();
        if (isCurrentRequest()) setLogs(data.logs || []);
      }
      if (tab === "learning") {
        const data = await adminAPI.learning();
        if (isCurrentRequest()) setLearning(data);
      }
    } catch (err) {
      if (isCurrentRequest()) setError(err.message || "Impossible de charger les données.");
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }, [tab, search, page]);

  useEffect(() => { load(); }, [load]);

  const changeStatus = async (user) => {
    const status = user.account_status === "active" ? "suspended" : "active";
    if (!window.confirm((status === "suspended" ? "Suspendre" : "Réactiver") + " le compte de " + user.email + " ?")) return;
    setBusyId(user.id);
    try { await adminAPI.updateStatus(user.id, status); await load(); }
    catch (err) { setError(err.message); }
    finally { setBusyId(""); }
  };

  const changeRole = async (user, role) => {
    setBusyId(user.id);
    try { await adminAPI.updateRole(user.id, role); await load(); }
    catch (err) { setError(err.message); }
    finally { setBusyId(""); }
  };

  return (
    <section className="admin-page">
      <div className="admin-heading">
        <div><p className="admin-eyebrow">ESPACE DE GESTION</p><h1>Administration MathBot</h1>
          <p>Connecté en tant que {currentUser?.email} · {currentUser?.role}</p></div>
        <button className="admin-refresh" onClick={load} disabled={loading}>↻ Actualiser</button>
      </div>
      <div className="admin-tabs" role="tablist">
        {TABS.filter(([id]) => currentUser?.role !== "support" || ["users", "learning"].includes(id)).map(([id, label]) => <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {error && <div className="admin-error" role="alert">{error}</div>}
      {loading ? <div className="admin-loading">Chargement des données…</div> : (
        <>
          {tab === "overview" && overview && <div className="admin-metrics">
            <Metric label="Utilisateurs" value={number(overview.users?.total_users)} note={number(overview.users?.new_this_month) + " nouveaux ce mois"} />
            <Metric label="Comptes actifs" value={number(overview.users?.active_users)} note={number(overview.users?.suspended_users) + " suspendus"} />
            <Metric label="Abonnés Premium" value={number(overview.premium_users)} note="Abonnements actifs" />
            <Metric label="Revenus encaissés" value={money(overview.payments?.revenue_xof)} note={number(overview.payments?.pending_orders) + " paiements en attente"} />
            <Metric label="Requêtes IA ce mois" value={number(overview.ai?.requests)} note={number(overview.ai?.total_tokens) + " tokens"} />
            <Metric label="Coût IA estimé" value={"$" + number(overview.ai?.estimated_cost_usd)} note="Estimation, pas une facture fournisseur" />
          </div>}
          {tab === "users" && <div className="admin-panel">
            <div className="admin-panel-head"><h2>Comptes utilisateurs</h2><input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Rechercher nom ou e-mail…" /></div>
            <div className="admin-table-wrap"><table><thead><tr><th>Utilisateur</th><th>Rôle</th><th>Statut</th><th>XP</th><th>Premium</th><th>Actions</th></tr></thead>
              <tbody>{users.map(user => <tr key={user.id}><td><strong>{user.prenom} {user.nom}</strong><small>{user.email}</small></td>
                <td>{currentUser?.role === "super_admin" && user.id !== currentUser.id && user.role !== "super_admin" ?
                  <select value={user.role} disabled={busyId === user.id} onChange={e => changeRole(user, e.target.value)}><option value="student">Élève</option><option value="support">Support</option><option value="admin">Admin</option></select> : user.role}</td>
                <td><span className={"admin-status " + user.account_status}>{user.account_status === "active" ? "Actif" : "Suspendu"}</span></td>
                <td>{number(user.xp)}</td><td>{user.is_premium ? "Oui" : "Non"}</td>
                <td>{currentUser?.role !== "support" && (currentUser?.role === "super_admin" || !["admin", "super_admin"].includes(user.role)) && user.id !== currentUser?.id && <button className="admin-action" disabled={busyId === user.id} onClick={() => changeStatus(user)}>{user.account_status === "active" ? "Suspendre" : "Réactiver"}</button>}</td>
              </tr>)}</tbody></table>{users.length === 0 && <p className="admin-empty">Aucun utilisateur trouvé.</p>}</div>
            <div className="admin-pagination">
              <span>{pagination.total ? `${(pagination.page - 1) * pagination.limit + 1}–${Math.min(pagination.page * pagination.limit, pagination.total)} sur ${number(pagination.total)} utilisateurs` : "Aucun utilisateur"}</span>
              <div>
                <button type="button" disabled={loading || page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Précédent</button>
                <button type="button" disabled={loading || page * pagination.limit >= pagination.total} onClick={() => setPage(value => value + 1)}>Suivant</button>
              </div>
            </div>
          </div>}
          {tab === "payments" && <DataTable title="Derniers paiements" columns={["Client", "Formule", "Montant", "Statut", "Date"]} rows={payments.map(p => [p.email, p.plan_code, money(p.amount), p.status, new Date(p.created_at).toLocaleString("fr-FR")])} />}
          {tab === "ai" && <DataTable title="Dernières utilisations IA" columns={["Utilisateur", "Fonction", "Fournisseur / modèle", "Tokens", "Coût USD", "Statut"]} rows={usage.map(u => [u.email || "Compte supprimé", u.feature, u.provider + " / " + u.model, number(u.total_tokens), u.estimated_cost_usd == null ? "—" : "$" + u.estimated_cost_usd, u.status])} />}
          {tab === "audit" && <DataTable title="Journal des actions administratives" columns={["Date", "Administrateur", "Action", "Utilisateur ciblé", "Détails"]} rows={logs.map(log => [new Date(log.created_at).toLocaleString("fr-FR"), log.actor_email || "Compte supprimé", log.action, log.target_user_id || "—", JSON.stringify(log.details)])} />}
          {tab === "learning" && learning && <><div className="admin-metrics"><Metric label="Annales disponibles" value={number(learning.content?.exam_subjects)} note="Sujets enregistrés" /><Metric label="QCM générés" value={number(learning.content?.quizzes)} note="Entraînements enregistrés" /><Metric label="Sessions de révision" value={number(learning.progress?.sessions)} note="Toutes classes confondues" /><Metric label="Exercices réalisés" value={number(learning.progress?.exercises)} note={number(learning.progress?.successes) + " réussites enregistrées"} /></div><DataTable title="Tentatives d'examen par statut" columns={["Statut", "Nombre"]} rows={(learning.attempts || []).map(item => [item.status, number(item.total)])} /></>}
        </>
      )}
    </section>
  );
}

function Metric({ label, value, note }) {
  return <article className="admin-metric"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>;
}
function DataTable({ title, columns, rows }) {
  return <div className="admin-panel"><h2>{title}</h2><div className="admin-table-wrap"><table><thead><tr>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table>{rows.length === 0 && <p className="admin-empty">Aucune donnée disponible.</p>}</div></div>;
}
