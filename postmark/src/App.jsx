import { BrowserRouter, Routes, Route, Outlet, useLocation } from "react-router-dom";
import Home from "./pages/Home";
import Results from "./pages/Results";
import Criteria from "./pages/Criteria";
import Nav from "./components/Nav";
import HowItWorks from "./pages/HowItWorks";
import { useState } from "react";
import { DEFAULT_CRITERIA } from "./constants/criteria";

function Layout() {
  return (
    <>
      <Nav />
      <Outlet />
    </>
  )
}

// A new search from /results (e.g. after "postcode not found") gets a fresh
// Results, so no state carries over. Keyed by postcode, not location.key:
// overlays push history entries (useHistoryLayer) that keep the postcode.
function ResultsRoute(props) {
  const location = useLocation();
  return <Results key={location.state?.postcode} {...props} />;
}

export default function App() {
  const [criteria, setCriteria] = useState(DEFAULT_CRITERIA)

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home setCriteria={setCriteria} />} />
          <Route path="/howitworks" element={<HowItWorks setCriteria={setCriteria} />} />
          <Route path="/results" element={<ResultsRoute criteria={criteria} setCriteria={setCriteria} />} />
          <Route path="/criteria" element={<Criteria criteria={criteria} setCriteria={setCriteria}/>} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

