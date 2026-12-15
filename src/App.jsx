// import { useState } from "react";
import "./App.css";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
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

const setPages = {
  sample: Sample,
  rg: Rg,
  temp: Temp,
  dgu: Dgu,
};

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
  // const [count, setCount] = useState(0);
  const location = useLocation();
  const isSettingsPage = location.pathname.startsWith("/settings");

  return (
    <div className={`main_page_layout${isSettingsPage ? " main_page_layout--settings" : ""}`}>
      <Mainnav />
      <div className="main_page">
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
      <Navigation />
    </div>
  );
}

export default App;
