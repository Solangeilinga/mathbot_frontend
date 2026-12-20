import { useCallback, useEffect, useState } from "react";
import { adminAPI } from "../utils/api";

const TABS = [
  ["overview", "Vue d'ensemble"],
  ["users", "Utilisateurs"],
  ["payments", "Paiements"],
  ["ai", "Usage IA"],
  ["learning", "Activité pédagogique"],
  ["audit", "Journal"],
];

const number = value => new Intl.NumberFormat("fr-FR").format(Number(value || 0));
const money = value => `${number(value)} FCFA`;

export default function AdminPage({ user, showToast }) {
  const [tab, setTab] = useState(user.role === "support" ? "users" : "overview");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let result;
      if (tab === "overview") result = await adminAPI.overview();
      else if (tab === "users") result = await adminAPI.users({ page, limit: 20, search });
      else if (tab === "payments") result = await adminAPI.payments();
      else if (tab === "ai") result = await adminAPI.aiUsage();
      else if (tab === "learning") result = await adminAPI.learning();
      else result = await adminAPI.auditLogs();
      setData(result);
    } catch (err) {
      showToast(`Erreur administration : ${err.message}`);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [tab, page, search, showToast]);

  useEffect(() => { load(); }, [load]);

  const changeStatus = async target => {
    const next = target.account_status === "active" ? "suspended" : "active";
    if (!window.confirm(`Confirmer le changement de statut de ${target.email} ?`)) return;
    setBusyId(target.id);
    try {
      await adminAPI.updateUserStatus(target.id, next);
      showToast("Statut du compte mis à jour.");
      await load();
    } catch (err) { showToast(err.message); }
    finally { setBusyId(""); }
  };

  const changeRole = async target => {
    const next = target.role === "student" ? "support" : target.role === "support" ? "admin" : "student";
    if (!window.confirm(`Attribuer le rôle ${next} à ${target.email} ?`)) return;
    setBusyId(target.id);
    try {
      await adminAPI.updateUserRole(target.id, next);
      showToast("Rôle mis à jour.");
      await load();
    } catch (err) { showToast(err.message); }
    finally { setBusyId(""); }
  };

  const canManageRoles = user.role === "super_admin";
  const canManageStatus = user.role === "super_admin" || user.role === "admin";

  return (
    <section className="admin-root">
      <header className="admin-header">
        <div><h1>Administration MathBot</h1><p>Gestion et suivi de la plateforme</p></div>
        <button onClick={load} disabled={loading}>↻ Actualiser</button>
      </header>
      <div className="admin-tabs">
        {TABS.filter(([id]) => user.role !== "support" || ["users", "learning"].includes(id)).map(([id, label]) => (
          <button key={id} className={tab === id ? "active" : ""} onClick={() => { setTab(id); setPage(1); }}>{label}</button>
        ))}
      </div>
      {tab === "users" && (
        <div className="admin-search">
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Rechercher nom ou e-mail…" />
        </div>
      )}
      {loading ? <p className="admin-state">Chargement des données…</p> : !data ? <p className="admin-state">Aucune donnée à afficher.</p> : (
        <>
          {tab === "overview" && <div className="admin-grid">
            <Metric label="Comptes" value={number(data.users?.total_users)} detail={`${number(data.users?.active_users)} actifs · ${number(data.users?.suspended_users)} suspendus`} />
            <Metric label="Nouveaux ce mois" value={number(data.users?.new_this_month)} />
            <Metric label="Abonnés Premium" value={number(data.premium_users)} />
            <Metric label="Revenus encaissés" value={money(data.payments?.revenue_xof)} detail={`${number(data.payments?.paid_orders)} paiements confirmés`} />
            <Metric label="Requêtes IA ce mois" value={number(data.ai?.requests)} detail={`${number(data.ai?.total_tokens)} tokens`} />
            <Metric label="Coût IA estimé" value={`${Number(data.ai?.estimated_cost_usd || 0).toFixed(4)} $`} />
          </div>}
          {tab === "users" && <>
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Compte</th><th>Rôle</th><th>Statut</th><th>XP</th><th>Abonnement</th><th>Actions</th></tr></thead>
              <tbody>{(data.users || []).map(u => <tr key={u.id}>
                <td><strong>{u.prenom} {u.nom}</strong><small>{u.email}</small></td>
                <td>{u.role}</td><td>{u.account_status}</td><td>{number(u.xp)}</td><td>{u.is_premium ? "Premium" : "Gratuit"}</td>
                <td className="admin-actions">
                  {canManageStatus && !(u.id === user.id) && <button disabled={busyId === u.id || (u.role !== "student" && user.role !== "super_admin")} onClick={() => changeStatus(u)}>{u.account_status === "active" ? "Suspendre" : "Réactiver"}</button>}
                  {canManageRoles && u.id !== user.id && <button disabled={busyId === u.id || u.role === "super_admin"} onClick={() => changeRole(u)}>Changer rôle</button>}
                </td>
              </tr>)}</tbody></table></div>
            <div className="admin-pagination"><button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Précédent</button><span>Page {page} · {number(data.pagination?.total)} comptes</span><button disabled={page * 20 >= (data.pagination?.total || 0)} onClick={() => setPage(p => p + 1)}>Suivant</button></div>
          </>}
          {tab === "payments" && <DataTable rows={data.payments?.payments || []} columns={[["email","E-mail"],["plan_code","Offre"],["amount","Montant"],["status","Statut"],["provider","Fournisseur"],["created_at","Date"]]} />}
          {tab === "ai" && <><div className="admin-grid"><Metric label="Requêtes" value={number(data.totals?.requests)} /><Metric label="Tokens" value={number(data.totals?.total_tokens)} /><Metric label="Coût estimé" value={`${Number(data.totals?.estimated_cost_usd || 0).toFixed(4)} $`} /></div><DataTable rows={data.usage} columns={[["email","Compte"],["feature","Fonction"],["provider","Fournisseur"],["total_tokens","Tokens"],["estimated_cost_usd","Coût $"],["status","Statut"]]} /></>}
          {tab === "learning" && <div className="admin-grid"><Metric label="Sujets d'examen" value={number(data.content?.exam_subjects)} /><Metric label="QCM générés" value={number(data.content?.quizzes)} /><Metric label="Sessions" value={number(data.progress?.sessions)} /><Metric label="Exercices" value={number(data.progress?.exercises)} /><Metric label="Réussites" value={number(data.progress?.successes)} /><Metric label="Tentatives" value={(data.attempts || []).reduce((sum, x) => sum + Number(x.total || 0), 0)} detail={(data.attempts || []).map(x => `${x.status}: ${x.total}`).join(" · ")} /></div>}
          {tab === "audit" && <DataTable rows={data.logs} columns={[["actor_email","Administrateur"],["action","Action"],["target_user_id","Compte cible"],["details","Détails"],["created_at","Date"]]} />}
        </>
      )}
    </section>
  );
}

function Metric({ label, value, detail }) {
  return <article className="admin-metric"><span>{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</article>;
}
function DataTable({ rows = [], columns }) {
  return <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{columns.map(([key,label]) => <th key={key}>{label}</th>)}</tr></thead><tbody>{(rows || []).map((row,i) => <tr key={row.id || i}>{columns.map(([key]) => <td key={key}>{typeof row[key] === "object" ? JSON.stringify(row[key]) : String(row[key] ?? "—")}</td>)}</tr>)}</tbody></table>{!rows?.length && <p className="admin-state">Aucune donnée.</p>}</div>;
}
