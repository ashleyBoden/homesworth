// Works out which of primary / secondary / nursery an OpenStreetMap school
// covers, from its tags. Returns an empty array when it can't tell.
const SCHOOL_TAG_TYPES = {
  nursery: "nursery",
  kindergarten: "nursery",
  primary: "primary",
  infant: "primary",
  junior: "primary",
  secondary: "secondary",
  middle: "secondary",
  high: "secondary",
};

const ISCED_TYPES = { 0: "nursery", 1: "primary", 2: "secondary", 3: "secondary" };

const NAME_PATTERNS = [
  [/\b(nursery|pre-?school)\b/i, "nursery"],
  [/\b(primary|infants?|junior)\b/i, "primary"],
  [/\b(secondary|high school)\b/i, "secondary"],
];

export function schoolTypes(tags = {}) {
  const types = new Set();

  if (tags.amenity === "kindergarten") types.add("nursery");

  for (const value of (tags.school ?? "").toLowerCase().split(/[;,]/)) {
    const type = SCHOOL_TAG_TYPES[value.trim()];
    if (type) types.add(type);
  }

  for (const level of (tags["isced:level"] ?? "").split(/[;,-]/)) {
    const type = ISCED_TYPES[level.trim()];
    if (type) types.add(type);
  }

  for (const [pattern, type] of NAME_PATTERNS) {
    if (pattern.test(tags.name ?? "")) types.add(type);
  }

  return [...types];
}

// Whether a school counts as `type` ("primary", "secondary" or "nursery"). A
// school whose type couldn't be worked out counts towards every type.
export function isSchoolOfType(school, type) {
  return !school.types?.length || school.types.includes(type);
}

// Special schools (for special educational needs) are tagged
// `school:type=special` in OpenStreetMap, usually as part of a list such as
// "academy;special" or "community;special".
export function isSpecialSchool(tags = {}) {
  return (tags["school:type"] ?? "")
    .toLowerCase()
    .split(";")
    .some((value) => value.trim() === "special");
}

// An age tag as a number, or null when it's missing or isn't a number.
export function parseAge(value) {
  const age = Number.parseFloat(value);
  return Number.isFinite(age) ? age : null;
}

// Which age tabs a special school appears under. Special schools often span
// several phases, so one school can be in more than one tab:
// - Nursery: takes children aged 3 or under.
// - Primary: its age range overlaps 5–10.
// - Secondary: its age range overlaps 11–16, but a school that ends at 11
//   isn't secondary.
// Without both ages it falls back to the tags and name (`schoolTypes`); if
// that can't tell either, it shows under Primary and Secondary.
export function specialSchoolTypes(school) {
  const { minAge, maxAge } = school;
  if (minAge != null && maxAge != null) {
    const types = [];
    if (minAge <= 3) types.push("nursery");
    if (minAge <= 10 && maxAge >= 5) types.push("primary");
    if (minAge <= 16 && maxAge > 11) types.push("secondary");
    return types;
  }
  return school.types?.length ? school.types : ["primary", "secondary"];
}

// Whether a school is shown under the age tab `type` for the "mainstream"
// or "special" list. Mainstream leaves special schools out, and counts a
// school whose type couldn't be worked out towards every type.
export function isSchoolInList(school, list, type) {
  if (list === "special") {
    return Boolean(school.special) && specialSchoolTypes(school).includes(type);
  }
  return !school.special && isSchoolOfType(school, type);
}
