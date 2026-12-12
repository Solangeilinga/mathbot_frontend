import { useCallback, useEffect, useState } from "react";
import { billingAPI } from "../utils/api";

const PLANS = [
  { code: "monthly", name: "Mensuel", price: "1 500", duration: "1 mois", note: "Pour avancer à ton rythme" },
  { code: "quarterly", name: "Trimestriel", price: "3 500", duration: "3 mois", note: "Économise 1 000 FCFA", featured: true },
];

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export default function BillingPage() {
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingPlan, setPendingPlan] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refreshAccount = useCallback(async () => {
    const data = await billingAPI.me();
    setAccount(data);
    return data;
  }, []);

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      try {
        const params = new URLSearchParams(window.location.search);
        const sessionId = params.get("checkout_session_id");
        const cancelled = window.location.pathname.includes("/payment/cancelled");

        if (cancelled && mounted) {
          setNotice("Le paiement a été interrompu. Aucun abonnement n'a été activé.");
        }

        if (sessionId) {
          if (mounted) setNotice("Vérification du paiement auprès de SebPay…");
          let confirmed = false;
          let paymentRejected = false;

          // Le retour navigateur peut précéder le webhook : recontrôle la session
          // pendant une courte période au lieu de laisser l'écran bloqué en attente.
          for (let attempt = 0; attempt < 10 && !confirmed; attempt += 1) {
            const result = await billingAPI.confirm(sessionId);
            if (result.status === "approved" && result.isPremium) {
              confirmed = true;
              if (mounted) setNotice("Paiement confirmé. Ton abonnement Premium est actif !");
              break;
            }

            const terminalFailure = ["failed", "cancelled", "canceled", "rejected", "expired"].includes(
              String(result.status || "").toLowerCase()
            );
            if (terminalFailure) {
              paymentRejected = true;
              if (mounted) {
                setNotice("La tentative de paiement n'a pas été approuvée. Aucun abonnement n'a été activé. Tu peux relancer le paiement depuis Abonnement.");
              }
              break;
            }
            if (attempt === 9) break;

            if (mounted) {
              setNotice("Paiement reçu ou en cours de traitement. Vérification automatique…");
            }
            await new Promise(resolve => window.setTimeout(resolve, 3000));
          }

          if (!confirmed && mounted && !paymentRejected) {
            setNotice("Le paiement n'est pas encore confirmé. Ton abonnement sera activé dès validation par le serveur ; actualise cette page dans un instant.");
          }
          if (mounted) window.history.replaceState({}, "", window.location.pathname);
        }

        const data = await refreshAccount();
        if (mounted && data.isPremium && !sessionId) {
          setNotice("Ton abonnement Premium est actif.");
        } else if (mounted && data.isPremium && sessionId) {
          setNotice("Paiement confirmé. Ton abonnement Premium est actif !");
        }
      } catch (err) {
        if (mounted) setError(err.message || "Impossible de vérifier ton abonnement.");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    initialize();
    return () => { mounted = false; };
  }, [refreshAccount]);

  const startCheckout = async (planCode) => {
    setPendingPlan(planCode);
    setError("");
    setNotice("");
    try {
      const result = await billingAPI.checkout(planCode);
      if (!result.checkoutUrl) throw new Error("Le lien de paiement n'a pas été reçu.");
      window.location.assign(result.checkoutUrl);
    } catch (err) {
      setError(err.message || "Impossible de démarrer le paiement.");
      setPendingPlan("");
    }
  };

  const subscription = account?.subscription;
  const credits = account?.credits;
  const creditPercent = credits?.allowance > 0
    ? Math.min(100, Math.round((credits.spent / credits.allowance) * 100))
    : 0;

  return (
    <section className="billing-page">
      <div className="billing-hero">
        <span className="billing-eyebrow">MATHBOT PREMIUM</span>
        <h1>Continue à progresser avec MathBot</h1>
        <p>Choisis une formule d'abonnement pour soutenir MathBot. Les avantages Premium seront détaillés avant l'ouverture des paiements réels.</p>
      </div>

      {notice && <div className="billing-notice" role="status">{notice}</div>}
      {error && <div className="billing-error" role="alert">{error}</div>}

      {loading ? (
        <div className="billing-loading">Chargement de ton abonnement…</div>
      ) : (
        <>
          {subscription && (
            <div className="billing-current">
              <div>
                <span className="billing-current-label">TON ABONNEMENT</span>
                <strong>Premium · {subscription.plan_code === "quarterly" ? "Trimestriel" : "Mensuel"}</strong>
                <span className="billing-current-date">Valable jusqu'au {formatDate(subscription.expires_at)}</span>
              </div>
              <span className="billing-active-pill">Actif</span>
            </div>
          )}

          {credits && (
            <section className="billing-credits" aria-label="Budget mensuel de crédits IA">
              <div className="billing-credits-heading">
                <div>
                  <span className="billing-current-label">BUDGET IA DU MOIS</span>
                  <strong>{Number(credits.remaining || 0).toLocaleString("fr-FR")} crédits restants</strong>
                </div>
                <span className="billing-credits-total">{Number(credits.allowance || 0).toLocaleString("fr-FR")} crédits</span>
              </div>
              <div className="billing-credits-track" role="progressbar" aria-label="Crédits IA utilisés" aria-valuemin={0} aria-valuemax={100} aria-valuenow={creditPercent}>
                <span style={{ width: `${creditPercent}%` }} />
              </div>
              <p>{Number(credits.spent || 0).toLocaleString("fr-FR")} utilisés · Renouvellement le {formatDate(credits.refreshAt)}</p>
            </section>
          )}

          <div className="billing-plan-grid">
            {PLANS.map((plan) => (
              <article className={"billing-plan" + (plan.featured ? " featured" : "")} key={plan.code}>
                {plan.featured && <span className="billing-plan-tag">MEILLEUR PRIX</span>}
                <h2>{plan.name}</h2>
                <div className="billing-price">{plan.price} <small>FCFA</small></div>
                <p className="billing-duration">{plan.duration}</p>
                <p className="billing-plan-note">{plan.note}</p>
                <button
                  type="button"
                  className="billing-cta"
                  onClick={() => startCheckout(plan.code)}
                  disabled={Boolean(pendingPlan)}
                >
                  {pendingPlan === plan.code ? "Préparation du paiement…" : "Choisir cette formule"}
                </button>
              </article>
            ))}
          </div>

          <div className="billing-payment-info">
            <span aria-hidden="true">🔒</span>
            <p>Le paiement est traité sur la page sécurisée de SebPay. MathBot n'enregistre jamais ton code secret Mobile Money. L'abonnement n'est activé qu'après confirmation du paiement par le serveur.</p>
          </div>
          <p className="billing-renewal-note">Le renouvellement est manuel : aucun prélèvement automatique n'est effectué.</p>
        </>
      )}
    </section>
  );
}
