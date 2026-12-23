import { describe, expect, it } from "vitest";
import { calculateScores } from "./scoring";
import { DEFAULT_CRITERIA } from "../constants/criteria";

// Only primary counts, so each list's score is one proximity score: half for
// how many there are (2 = plenty), half for how close the nearest is (within
// 1 km).
const criteria = {
  ...DEFAULT_CRITERIA,
  types: {
    ...DEFAULT_CRITERIA.types,
    schools: { primary: true, secondary: false, nursery: false },
  },
};

const mainstream = (distance) => ({
  name: "Mainstream",
  types: ["primary"],
  special: false,
  distance,
});
const special = (distance) => ({
  name: "Special",
  types: [],
  special: true,
  minAge: 4,
  maxAge: 11,
  distance,
});

// Two mainstream schools at 0.5 km (score 7.5) and one special school at
// 0.5 km (score 5).
const overpass = {
  schoolData: [mainstream(0.5), mainstream(0.5), special(0.5)],
};

const schoolsScore = (schoolFilter, data = overpass) =>
  calculateScores({ overpass: data, schoolFilter }, criteria).schoolsScore;

describe("Schools score and the Schools filter", () => {
  it("leaves special schools out for Mainstream, the default", () => {
    expect(schoolsScore("mainstream")).toBeCloseTo(7.5);
    expect(schoolsScore(undefined)).toBeCloseTo(7.5);
  });

  it("scores only special schools for Special schools", () => {
    expect(schoolsScore("special")).toBeCloseTo(5);
  });

  it("averages the mainstream and special scores for Both", () => {
    expect(schoolsScore("both")).toBeCloseTo(6.25);
  });

  // `schoolData` is the schools within 1 km.
  it("scores 0 for Special when none is within 1 km", () => {
    expect(schoolsScore("special", { schoolData: [mainstream(0.5)] })).toBe(0);
  });

  it("has no score when the schools couldn't be loaded", () => {
    const scores = calculateScores(
      { overpass: null, schoolFilter: "both" },
      criteria,
    );
    expect(scores.schoolsScore).toBeNull();
    expect(scores.missingCategories).toContain("Schools");
  });
});
