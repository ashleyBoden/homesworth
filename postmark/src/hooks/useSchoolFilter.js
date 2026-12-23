import { useState } from "react";
import {
  DEFAULT_SCHOOL_FILTER,
  SCHOOL_FILTERS,
  SCHOOL_FILTER_KEY,
} from "../constants/schoolFilters";

// Which schools the Schools card shows and scores ("mainstream", "special"
// or "both"), remembered between searches in localStorage.

// The saved choice, or Mainstream when there isn't a valid one or storage
// can't be read (blocked cookies, private browsing).
function readSaved() {
  try {
    const saved = window.localStorage.getItem(SCHOOL_FILTER_KEY);
    return SCHOOL_FILTERS.includes(saved) ? saved : DEFAULT_SCHOOL_FILTER;
  } catch {
    return DEFAULT_SCHOOL_FILTER;
  }
}

export default function useSchoolFilter() {
  const [filter, setFilter] = useState(readSaved);

  const choose = (next) => {
    if (!SCHOOL_FILTERS.includes(next)) return;
    setFilter(next);
    try {
      window.localStorage.setItem(SCHOOL_FILTER_KEY, next);
    } catch {
      // Not saved; the choice still applies until the page is left.
    }
  };

  return [filter, choose];
}
