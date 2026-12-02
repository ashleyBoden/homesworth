import { maxDeprivationRank } from "../constants/maxDeprivationRank";

// Each category is scored independently from its own input. A missing input
// gives a null score for that category only; the overall score is a weighted
// average of the categories that could be scored.
export function calculateScores(data, weights) {
  const {
    currentPrice,
    priceChange,
    total,
    nearestCityDistance,
    deprivationRank,
  } = data;

  let housePricesScore = null;
  if (currentPrice) {
    const affordabilityScore = Math.max(0, 10 - (currentPrice / 800000) * 10);
    const trendScore =
      priceChange == null || Number.isNaN(priceChange)
        ? 5
        : priceChange > 0
          ? 10
          : priceChange < 0
            ? 0
            : 5;
    housePricesScore = affordabilityScore * 0.7 + trendScore * 0.3;
  }

  const crimeScore =
    total != null ? Math.max(0, 10 - (total / 500) * 10) : null;

  const commuteScore =
    nearestCityDistance != null
      ? Math.max(0, 10 - (nearestCityDistance / 80) * 10)
      : null;

  const deprivationScore = deprivationRank
    ? (deprivationRank / maxDeprivationRank) * 10
    : null;

  const categories = [
    { name: "House prices", score: housePricesScore, weight: weights.housePrices },
    { name: "Crime", score: crimeScore, weight: weights.crimeRate },
    { name: "Commute", score: commuteScore, weight: weights.commuteTime },
    { name: "Deprivation", score: deprivationScore, weight: weights.deprivation },
  ];

  const scored = categories.filter((c) => c.score !== null);
  const totalWeight = scored.reduce((sum, c) => sum + c.weight, 0);
  const overallScore =
    totalWeight > 0
      ? scored.reduce((sum, c) => sum + c.score * c.weight, 0) / totalWeight
      : null;

  return {
    housePricesScore,
    crimeScore,
    deprivationScore,
    commuteScore,
    overallScore,
    scoredCount: scored.length,
    totalCount: categories.length,
    missingCategories: categories
      .filter((c) => c.score === null)
      .map((c) => c.name),
  };
}
