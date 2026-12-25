import { useRef } from "react";
import "./App.css";
import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import Save from "./pages/savepage/Save";
import Navigation from "./components/navigation/Navigation";
import Mainnav from "./components/main navigation/Mainnav";
import Coming from "./pages/trail/Holder";

//rgpage import
import Rg from "./pages/rgpage/Rg";

//waterepage import
import Sample from "./pages/samplepage/Sample";

//tempering page import
import Temp from "./pages/tempring/Temp";

//dgu page import
import Dgu from "./pages/dgupage/Dgu";
import "./theme.css";

const setPages = {
  sample: Sample,
  rg: Rg,
  temp: Temp,
  dgu: Dgu,
};

const swipeCategories = ["sample", "rg", "temp", "dgu"];

function MeasurementWorkspace({ category, activePage }) {
  const SetPage = setPages[category] || Rg;

  return (
    <div className={`measurement-workspace measurement-workspace--${activePage}`}>
      <section className="measurement-workspace__pane measurement-workspace__pane--set">
        <SetPage key={`${category}-${activePage}`} category={category} />
      </section>
      <section className="measurement-workspace__pane measurement-workspace__pane--save">
        <Save category={category} />
      </section>
    </div>
  );
}

function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const swipeStart = useRef(null);
  const isSettingsPage = location.pathname.startsWith("/settings");

  function handleSwipeStart(event) {
    if (event.pointerType !== "touch" || !event.isPrimary) return;

    const target = event.target;
    if (
      target instanceof Element &&
      target.closest("input, textarea, select, button, a, label, [role='button'], [contenteditable='true']")
    ) {
      return;
    }

    swipeStart.current = { x: event.clientX, y: event.clientY };
  }

  function handleSwipeEnd(event) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || event.pointerType !== "touch") return;

    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (Math.abs(deltaX) < 60 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2) return;

    const currentCategory = location.pathname.split("/")[1];
    const currentIndex = swipeCategories.indexOf(currentCategory);
    if (currentIndex === -1) return;

    const direction = deltaX < 0 ? 1 : -1;
    const nextIndex = (currentIndex + direction + swipeCategories.length) % swipeCategories.length;
    navigate(`/${swipeCategories[nextIndex]}/set`);
  }

  return (
    <div className={`main_page_layout${isSettingsPage ? " main_page_layout--settings" : ""}`}>
      <Navigation />
      <div
        className="main_page"
        onPointerDown={handleSwipeStart}
        onPointerUp={handleSwipeEnd}
        onPointerCancel={() => {
          swipeStart.current = null;
        }}
      >
        <Routes>
          <Route path="/" element={<Navigate to="/rg/set" replace />} />
          <Route path="/sample/set" element={<MeasurementWorkspace category="sample" activePage="set" />} />
          <Route path="/sample/save" element={<MeasurementWorkspace category="sample" activePage="save" />} />
          <Route path="/rg/set" element={<MeasurementWorkspace category="rg" activePage="set" />} />
          <Route path="/rg/save" element={<MeasurementWorkspace category="rg" activePage="save" />} />
          <Route path="/temp/set" element={<MeasurementWorkspace category="temp" activePage="set" />} />
          <Route path="/temp/save" element={<MeasurementWorkspace category="temp" activePage="save" />} />
          <Route path="/dgu/set" element={<MeasurementWorkspace category="dgu" activePage="set" />} />
          <Route path="/dgu/save" element={<MeasurementWorkspace category="dgu" activePage="save" />} />
          <Route path="/settings" element={<Coming />} />
        </Routes>
      </div>
      <Mainnav />
    </div>
  );
}

export default App;
