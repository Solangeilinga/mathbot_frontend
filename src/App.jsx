import { useState, useEffect } from "react";
import Header from "./components/Header";
import Nav from "./components/Nav";
import Dashboard from "./components/Dashboard";
import SessionPage from "./components/SessionPage";
import AnnalesPage from "./components/AnnalesPage";
import ExamSimulationPage from "./components/ExamSimulationPage";
import BillingPage from "./components/BillingPage";\nimport AdminDashboard from "./components/AdminDashboard";
import LoginPage from "./components/LoginPage";
import Toast from "./components/Toast";
import { useToast } from "./hooks/useToast";
import { useProgression } from "./hooks/useProgression";
import { useAuth } from "./hooks/useAuth";
import { billingAPI } from "./utils/api";

export default function App() {
  const [activePage, setActivePage] = useState(() =>
    window.location.pathname.startsWith("/payment/") ? "billing" : "dashboard"
  );
  const [currentChapter, setCurrentChapter] = useState("Algèbre");
  const [currentExamSession, setCurrentExamSession] = useState("2025");
  const [currentExamMode, setCurrentExamMode] = useState("annale");
  const { toast, showToast } = useToast();
  const { user, authError, authLoading, login, register, logout, updateXP } = useAuth();
  const { progression, chapitres, stats, loading: progLoading, refetch } = useProgression(user?.id);
  const [credits, setCredits] = useState(null);

  useEffect(() => {
    if (!user?.id) {
      setCredits(null);
      return undefined;
    }

    let active = true;
    const refreshCredits = () => {
      billingAPI.me()
        .then(data => { if (active) setCredits(data.credits || null); })
        .catch(() => { /* le solde reste masqué si l'API est indisponible */ });
    };

    refreshCredits();
    window.addEventListener("mathbot:credits-updated", refreshCredits);
    return () => {
      active = false;
      window.removeEventListener("mathbot:credits-updated", refreshCredits);
    };
  }, [user?.id]);

  useEffect(() => {
    if (progression?.xp !== undefined) updateXP(progression.xp, progression.niveau);
  }, [progression]); // eslint-disable-line

  if (!user) {
    return (
      <LoginPage onLogin={login} onRegister={register} error={authError} loading={authLoading} />
    );
  }

  const handleXPUpdate = (newXP, newNiveau) => {
    updateXP(newXP, newNiveau);
    showToast("+XP — Total : " + newXP + " XP 🎉");
    refetch();
  };

  const goToChapter = (ch, isExam = false, examSession = "2025", examMode = "annale") => {
    setCurrentChapter(ch);
    if (isExam) {
      setCurrentExamSession(examSession);
      setCurrentExamMode(examMode);
      setActivePage("exam");
      showToast("Simulation d'examen lancée : " + ch);
    } else {
      setActivePage("session");
      showToast("Chapitre : " + ch);
    }
  };

  const exitExam = () => {
    setActivePage("annales");
    showToast("Examen terminé !");
  };

  return (
    <div className="app-root">
      <Header xp={user.xp} user={user} credits={credits} onLogout={logout} />
      <Nav activePage={activePage} setActivePage={setActivePage} userRole={user.role} />
      <main className="main-content">
        {activePage === "dashboard" && (
          <Dashboard
            onChapterClick={goToChapter}
            onOpenAnnales={() => setActivePage("annales")}
            user={user}
            chapitres={chapitres}
            stats={stats}
            loading={progLoading}
          />
        )}
        {activePage === "session" && (
          <SessionPage
            currentChapter={currentChapter}
            setCurrentChapter={setCurrentChapter}
            onXPUpdate={handleXPUpdate}
            showToast={showToast}
            user={user}
            chapitres={chapitres.filter((c) => c.name !== "Mixte")}
          />
        )}
        {activePage === "annales" && (
          <AnnalesPage
            onStartExam={(ch, session, mode) => goToChapter(ch, true, session, mode)}
            showToast={showToast}
            chapitres={chapitres}
          />
        )}
        {activePage === "exam" && (
          <ExamSimulationPage
            chapter={currentChapter}
            session={currentExamSession}
            mode={currentExamMode}
            onExit={exitExam}
            showToast={showToast}
            user={user}
          />
        )}
        {activePage === "billing" && <BillingPage />}\n        {activePage === "admin" && ["super_admin", "admin", "support"].includes(user.role) && <AdminDashboard currentUser={user} />}
      </main>
      <Toast message={toast} />
    </div>
  );
}
