const PAGES = [
  { id: "dashboard", label: "Tableau de bord", short: "Accueil", icon: "⌂" },
  { id: "session", label: "Session de révision", short: "Révision", icon: "✎" },
  { id: "annales", label: "Annales BEPC", short: "Annales", icon: "▤" },
  { id: "billing", label: "Abonnement", short: "Premium", icon: "★" },
];

export default function Nav({ activePage, setActivePage, userRole }) {\n  const pages = userRole && ["super_admin", "admin", "support"].includes(userRole)\n    ? [...PAGES, { id: "admin", label: "Administration", short: "Admin", icon: "⚙" }]\n    : PAGES;
  return (
    <nav className="nav" aria-label="Navigation principale">
      {pages.map(page => {
        const active = activePage === page.id;
        return (
          <button
            key={page.id}
            type="button"
            className={"nav-btn " + (active ? "active" : "")}
            onClick={() => setActivePage(page.id)}
            aria-label={page.label}
            aria-current={active ? "page" : undefined}
          >
            <span className="nav-icon" aria-hidden="true">{page.icon}</span>
            <span className="nav-label-long">{page.label}</span>
            <span className="nav-label-short" aria-hidden="true">{page.short}</span>
          </button>
        );
      })}
    </nav>
  );
}
