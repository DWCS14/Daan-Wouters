import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Route, Routes } from "react-router-dom";
import "./index.css";
import Layout from "./components/Layout";
import Today from "./pages/Today";
import Dashboard from "./pages/Dashboard";
import Watchlist from "./pages/Watchlist";
import Explorer from "./pages/Explorer";
import Swipe from "./pages/Swipe";
import Tests from "./pages/Tests";
import Project from "./pages/Project";
import Recaps from "./pages/Recaps";
import Experts from "./pages/Experts";
import News from "./pages/News";
import Sources from "./pages/Sources";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Today />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="watchlist" element={<Watchlist />} />
          <Route path="ads" element={<Explorer />} />
          <Route path="swipe" element={<Swipe />} />
          <Route path="tests" element={<Tests />} />
          <Route path="project/:id" element={<Project />} />
          <Route path="recaps" element={<Recaps />} />
          <Route path="experts" element={<Experts />} />
          <Route path="nieuws" element={<News />} />
          <Route path="bronnen" element={<Sources />} />
          <Route path="*" element={<Today />} />
        </Route>
      </Routes>
    </HashRouter>
  </StrictMode>,
);
