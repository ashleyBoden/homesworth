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
