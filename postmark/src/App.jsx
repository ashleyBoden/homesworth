import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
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



export default function App() {
  const [criteria, setCriteria] = useState(DEFAULT_CRITERIA)

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home setCriteria={setCriteria} />} />
          <Route path="/howitworks" element={<HowItWorks setCriteria={setCriteria} />} />
          <Route path="/results" element={<Results criteria={criteria} setCriteria={setCriteria} />} />
          <Route path="/criteria" element={<Criteria criteria={criteria} setCriteria={setCriteria}/>} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

