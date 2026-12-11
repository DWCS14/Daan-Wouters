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

// Categorische kleuren in vaste volgorde (de volgorde is gevalideerd op kleurenblindheid; niet husselen).
// "Overig" is altijd grijs.
export const CATEGORICAL = {
  light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"],
  dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b"],
};
export const OTHER_GRAY = { light: "#bdbdbd", dark: "#555555" };

/** true als de gebruiker minder beweging wil (systeeminstelling). */
export function useReducedMotion(): boolean {
  const q = "(prefers-reduced-motion: reduce)";
  const [reduce, setReduce] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setReduce(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return reduce;
}
