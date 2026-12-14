import { useState } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Results from "../pages/Results";
import { DEFAULT_CRITERIA } from "../constants/criteria";

// Results with its own criteria state, as App provides, so changing the
// weights in a test works.
function ResultsWithCriteria({ initialCriteria }) {
  const [criteria, setCriteria] = useState(initialCriteria);
  return <Results criteria={criteria} setCriteria={setCriteria} />;
}

// Renders the results page as if `postcode` had just been searched: the
// search bar navigates to /results with the postcode in router state.
export function renderResults(postcode, { criteria = DEFAULT_CRITERIA } = {}) {
  return render(
    <MemoryRouter
      initialEntries={[{ pathname: "/results", state: { postcode } }]}
    >
      <Routes>
        <Route
          path="/results"
          element={<ResultsWithCriteria initialCriteria={criteria} />}
        />
      </Routes>
    </MemoryRouter>,
  );
}
