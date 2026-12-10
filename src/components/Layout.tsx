import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { isMock, lastUpdated, mockParts, projectNames, settings, slugify } from "../lib/data";
import { fmtDateTime, relative } from "../lib/format";
import { toggleTheme, useIsDark } from "../lib/theme";

const NAV = [
  { to: "/", label: "Vandaag", icon: "M3 12l9-8 9 8M5 10v10h14V10" },
  { to: "/dashboard", label: "Dashboard", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { to: "/watchlist", label: "Watchlist", icon: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z" },
  { to: "/ads", label: "Ads-explorer", icon: "M11 19a8 8 0 100-16 8 8 0 000 16zm10 2l-4.3-4.3" },
  { to: "/swipe", label: "Swipe file", icon: "M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" },
  { to: "/tests", label: "Tests", icon: "M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 006 21h12a1.7 1.7 0 001.5-2.5L14 9V3M7 15h10" },
  { to: "/recaps", label: "Recaps", icon: "M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zm3 10h5" },
  { to: "/experts", label: "Experts", icon: "M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zm14 10v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8" },
  { to: "/nieuws", label: "Nieuws", icon: "M4 4h13v16H6a2 2 0 01-2-2zm13 4h3v10a2 2 0 01-2 2M8 8h5M8 12h5M8 16h3" },
  { to: "/bronnen", label: "Bronnen", icon: "M4 6h16M4 12h16M4 18h10" },
];

const PROJECTS = projectNames.map((name) => ({ to: `/project/${slugify(name)}`, label: name }));

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function ThemeButton() {
  const dark = useIsDark();
  return (
    <button
      onClick={toggleTheme}
      className="rounded-lg p-2 text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
      aria-label={dark ? "Lichte modus" : "Donkere modus"}
      title={dark ? "Lichte modus" : "Donkere modus"}
    >
      {dark ? (
        <Icon d="M12 17a5 5 0 100-10 5 5 0 000 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
      ) : (
        <Icon d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
      )}
    </button>
  );
}

export default function Layout() {
  const loc = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  return (
    <div className="min-h-screen lg:flex">
      {/* Zijbalk (desktop) */}
      <aside className="hidden lg:flex lg:w-56 lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--line)] lg:bg-[var(--surface)] lg:sticky lg:top-0 lg:h-screen">
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="grid size-7 place-items-center rounded-lg bg-[var(--accent)] text-white">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="M4 17l5-6 4 3 7-8" /></svg>
          </span>
          <span className="font-semibold tracking-tight">{settings.site.title}</span>
        </div>
        <nav className="flex flex-col gap-0.5 px-3">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${isActive ? "bg-[var(--surface-2)] font-medium text-[var(--ink)]" : "text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"}`
              }
            >
              <Icon d={n.icon} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        {PROJECTS.length > 0 && (
          <nav className="mt-6 flex flex-col gap-0.5 px-3" aria-label="Projecten">
            <div className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wide text-[var(--ink-2)]">Projecten</div>
            {PROJECTS.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm ${isActive ? "bg-[var(--surface-2)] font-medium text-[var(--ink)]" : "text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"}`
                }
              >
                <span className="grid size-[18px] place-items-center"><span className="size-1.5 rounded-full bg-current" /></span>
                {n.label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="mt-auto flex items-center justify-between border-t border-[var(--line)] px-5 py-4">
          <div className="text-xs text-[var(--ink-2)]" title={fmtDateTime(lastUpdated)}>
            Bijgewerkt
            <div className="text-[var(--ink)]">{relative(lastUpdated)}</div>
          </div>
          <ThemeButton />
        </div>
      </aside>

      {/* Bovenbalk (mobiel) */}
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 pt-3">
          <span className="font-semibold tracking-tight">{settings.site.title}</span>
          <div className="flex items-center gap-1">
            <span className="text-xs text-[var(--ink-2)]">{relative(lastUpdated)}</span>
            <ThemeButton />
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 pt-1 [scrollbar-width:none]">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === "/"}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${isActive ? "bg-[var(--ink)] text-[var(--surface)]" : "text-[var(--ink-2)]"}`
              }
            >
              {n.label}
            </NavLink>
          ))}
          {PROJECTS.length > 0 && <span className="my-1.5 w-px shrink-0 bg-[var(--line)]" aria-hidden />}
          {PROJECTS.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${isActive ? "bg-[var(--ink)] text-[var(--surface)]" : "text-[var(--ink-2)]"}`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        {isMock && (
          <div className="mb-6 flex items-start gap-2 rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--ink-2)]">
            <span aria-hidden>🧪</span>
            <span>
              <strong className="font-medium text-[var(--ink)]">Nog voorbeelddata:</strong> {mockParts.join(", ")}. Deze melding verdwijnt vanzelf zodra alles echt is.
            </span>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
