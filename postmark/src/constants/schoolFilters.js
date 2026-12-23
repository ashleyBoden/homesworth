// The Schools card's filter: which schools it shows and scores.
export const SCHOOL_FILTER_OPTIONS = [
  { id: "mainstream", label: "Mainstream", hint: "Leaves out special schools" },
  {
    id: "special",
    label: "Special schools",
    hint: "For special educational needs",
  },
  { id: "both", label: "Both", hint: "The closest of each" },
];

export const SCHOOL_FILTERS = SCHOOL_FILTER_OPTIONS.map((o) => o.id);
export const DEFAULT_SCHOOL_FILTER = "mainstream";

// Where the choice is remembered between searches.
export const SCHOOL_FILTER_KEY = "homesworth:schoolFilter";
