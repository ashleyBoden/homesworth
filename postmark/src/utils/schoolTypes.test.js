import { describe, expect, it } from "vitest";
import {
  isSchoolInList,
  isSpecialSchool,
  parseAge,
  specialSchoolTypes,
} from "./schoolTypes";

describe("isSpecialSchool", () => {
  it.each([
    ["special", true],
    ["academy;special", true],
    ["community; special", true],
    ["Special", true],
    ["academy", false],
    ["special_needs", false],
    [undefined, false],
  ])("school:type %s → %s", (value, expected) => {
    expect(isSpecialSchool({ "school:type": value })).toBe(expected);
  });
});

describe("parseAge", () => {
  it("reads numbers and ignores anything else", () => {
    expect(parseAge("11")).toBe(11);
    expect(parseAge("2.5")).toBe(2.5);
    expect(parseAge(undefined)).toBeNull();
    expect(parseAge("adult")).toBeNull();
  });
});

describe("specialSchoolTypes", () => {
  const ages = (minAge, maxAge, types = []) => ({ minAge, maxAge, types });

  it("puts a school in every tab its ages cover", () => {
    expect(specialSchoolTypes(ages(3, 19))).toEqual([
      "nursery",
      "primary",
      "secondary",
    ]);
  });

  it("counts nursery only for schools taking children aged 3 or under", () => {
    expect(specialSchoolTypes(ages(3, 5))).toContain("nursery");
    expect(specialSchoolTypes(ages(4, 11))).not.toContain("nursery");
  });

  it("counts primary when the ages overlap 5–10", () => {
    expect(specialSchoolTypes(ages(2, 5))).toContain("primary");
    expect(specialSchoolTypes(ages(10, 16))).toContain("primary");
    expect(specialSchoolTypes(ages(2, 4))).not.toContain("primary");
    expect(specialSchoolTypes(ages(11, 19))).not.toContain("primary");
  });

  it("counts secondary when the ages overlap 11–16, but not a school ending at 11", () => {
    expect(specialSchoolTypes(ages(16, 19))).toContain("secondary");
    expect(specialSchoolTypes(ages(4, 12))).toContain("secondary");
    expect(specialSchoolTypes(ages(4, 11))).not.toContain("secondary");
    expect(specialSchoolTypes(ages(17, 25))).not.toContain("secondary");
  });

  it("falls back to the school's tags and name without both ages", () => {
    expect(specialSchoolTypes(ages(null, null, ["secondary"]))).toEqual([
      "secondary",
    ]);
    expect(specialSchoolTypes(ages(11, null, ["primary"]))).toEqual([
      "primary",
    ]);
  });

  it("shows it under Primary and Secondary when nothing says", () => {
    expect(specialSchoolTypes(ages(null, null))).toEqual([
      "primary",
      "secondary",
    ]);
  });
});

describe("isSchoolInList", () => {
  const mainstream = { special: false, types: [] };
  const special = { special: true, minAge: 4, maxAge: 11, types: [] };

  it("leaves special schools out of mainstream", () => {
    expect(isSchoolInList(mainstream, "mainstream", "primary")).toBe(true);
    expect(isSchoolInList(special, "mainstream", "primary")).toBe(false);
  });

  it("keeps only special schools of that age in special", () => {
    expect(isSchoolInList(special, "special", "primary")).toBe(true);
    expect(isSchoolInList(special, "special", "nursery")).toBe(false);
    expect(isSchoolInList(mainstream, "special", "primary")).toBe(false);
  });
});
