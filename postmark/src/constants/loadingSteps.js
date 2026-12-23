// The steps the loading screen lists while Results fetches its data, in
// order. Each ticks when its API call settles (see Results.jsx). Working out
// the score isn't a step: it happens in the same render as the last result,
// so it could never be seen running.
export const LOADING_STEPS = [
  {
    id: "postcode",
    label: "Finding your postcode",
    tip: "Postcode details come from postcodes.io.",
  },
  {
    id: "prices",
    label: "Checking house prices",
    tip: "House prices come from HM Land Registry.",
  },
  {
    id: "crime",
    label: "Looking up crime stats",
    tip: "Crime figures come from police.uk.",
  },
  {
    id: "amenities",
    label: "Finding amenities nearby",
    tip: "Amenities are searched within 5 km.",
  },
];

// `statuses` gives each step's id "pending", "done" or "failed". Returns the
// steps with a `status` of "done", "failed", "running" or "waiting". Some
// calls run in parallel, so "running" is the first step that hasn't finished
// yet, and every pending step after it is "waiting".
export function buildLoadingSteps(statuses) {
  let runningFound = false;
  return LOADING_STEPS.map((step) => {
    const status = statuses[step.id] ?? "pending";
    if (status !== "pending") return { ...step, status };
    if (runningFound) return { ...step, status: "waiting" };
    runningFound = true;
    return { ...step, status: "running" };
  });
}
