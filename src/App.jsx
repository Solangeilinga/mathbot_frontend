import { useState, useEffect } from "react";
import Header from "./components/Header";
import Nav from "./components/Nav";
import Dashboard from "./components/Dashboard";
import SessionPage from "./components/SessionPage";
import AnnalesPage from "./components/AnnalesPage";
import ExamSimulationPage from "./components/ExamSimulationPage";
import LoginPage from "./components/LoginPage";
import AdminPage from "./components/AdminPage";
import Toast from "./components/Toast";
import { useToast } from "./hooks/useToast";
import { useProgression } from "./hooks/useProgression";
import { useAuth } from "./hooks/useAuth";

export default function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [currentChapter, setCurrentChapter] = useState("Algèbre");
  const [currentExamSession, setCurrentExamSession] = useState("2025");
  const { toast, showToast } = useToast();
  const { user, authError, authLoading, login, register, logout, updateXP } = useAuth();
  const { progression, chapitres, stats, loading: progLoading, refetch } = useProgression(user?.id);

  // Synchronise le XP réel depuis l'API à chaque (re)chargement de la progression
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
    showToast(`+XP — Total : ${newXP} XP 🎉`);
    refetch();
  };

  const goToChapter = (ch, isExam = false, examSession = "2025") => {
    setCurrentChapter(ch);
    if (isExam) {
      setCurrentExamSession(examSession);
      setActivePage("exam");
      showToast(`Simulation d'examen lancée : ${ch}`);
    } else {
      setActivePage("session");
      showToast(`Chapitre : ${ch}`);
    }
  };

  const exitExam = () => {
    setActivePage("annales");
    showToast("Examen terminé !");
  };

  return (
    <div className="app-root">
      <Nav activePage={activePage} setActivePage={setActivePage} user={user} />
      <Header xp={user.xp} user={user} onLogout={logout} />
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
            onStartExam={(ch, session) => goToChapter(ch, true, session)}
            showToast={showToast}
            chapitres={chapitres}
          />
        )}
        {activePage === "admin" && ["super_admin", "admin", "support"].includes(user.role) && (
          <AdminPage user={user} showToast={showToast} />
        )}
        {activePage === "exam" && (
          <ExamSimulationPage
            chapter={currentChapter}
            session={currentExamSession}
            onExit={exitExam}
            showToast={showToast}
            user={user}
            onXPUpdate={handleXPUpdate}
          />
        )}
      </main>
      <Toast message={toast} />
    </div>
  );
}
