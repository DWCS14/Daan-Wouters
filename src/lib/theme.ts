import { useEffect, useState } from "react";

export function useIsDark(): boolean {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains("dark")));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

export function toggleTheme() {
  const dark = !document.documentElement.classList.contains("dark");
  document.documentElement.classList.toggle("dark", dark);
  localStorage.setItem("theme", dark ? "dark" : "light");
}

// Grafiekkleuren (gevalideerd kleurenpalet, aparte stappen voor licht en donker).
export const SERIES = {
  light: { video: "#257de0", image: "#f47230", carousel: "#00b894", unknown: "#9c9c9c", bar: "#257de0", grid: "#e7e7e7", axis: "#666666", surface: "#ffffff" },
  dark: { video: "#338ced", image: "#e76624", carousel: "#00a888", unknown: "#666666", bar: "#338ced", grid: "#303030", axis: "#9c9c9c", surface: "#191919" },
};
