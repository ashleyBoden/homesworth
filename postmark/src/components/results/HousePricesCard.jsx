import { formatPrice, formatPriceShort } from "../../utils/prices";
import PriceTrendChart from "./PriceTrendChart";
import card from "./ResultCard.module.css";
import styles from "./HousePricesCard.module.css";

function formatChange(change) {
  if (change == null) return "No data";
  const n = parseFloat(change);
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}%`;
}

// When the API's result limit was hit the count is only a minimum, so show it
// rounded down ("Over 200") rather than an exact-looking "219+".
function formatSalesCount(count, capped) {
  if (!capped) return count.toLocaleString("en-GB");
  // count - 1 so exactly 200 reads "Over 100", not an untrue "Over 200".
  const floor = count > 100 ? Math.floor((count - 1) / 100) * 100 : count - 1;
  return `Over ${floor.toLocaleString("en-GB")}`;
}

export default function HousePricesCard({
  stats,
  source,
  unavailableMessage,
  className = "",
}) {
  const {
    currentPrice,
    priceChange,
    fiveYearChange,
    vsUKAverageFormatted,
    mostCommonType,
    recentSales,
    typeTrend,
    trendTypes,
    salesPastYear,
    salesCapped,
    priceRange,
  } = stats ?? {};

  return (
    <section
      className={`${styles.card} ${className}`}
      aria-labelledby="house-prices-title"
    >
      <div className={card.header}>
        <h2 id="house-prices-title" className={styles.title}>
          House prices
        </h2>
        <span className={card.source}>{source}</span>
      </div>

      {unavailableMessage ? (
        <p className={card.unavailable}>{unavailableMessage}</p>
      ) : (
        <>
          <div className={styles.stats}>
            <div>
              <p className={styles.statLabel}>Median sold price</p>
              <p className={`${card.bigNumber} ${styles.median}`}>
                {formatPrice(currentPrice)}
              </p>
            </div>
            <div>
              <p className={styles.statLabel}>vs UK median</p>
              <p className={styles.statValue}>
                {vsUKAverageFormatted ?? "No data"}
              </p>
            </div>
            <div>
              <p className={styles.statLabel}>Most common type</p>
              <p className={styles.statValue}>{mostCommonType ?? "No data"}</p>
            </div>
          </div>

          <div className={styles.body}>
            <PriceTrendChart
              data={typeTrend}
              types={trendTypes}
              fiveYearChange={fiveYearChange}
            />

            <div className={styles.sales}>
              <h3 className={styles.salesTitle}>Recent sales</h3>
              <ul className={styles.salesList}>
                {recentSales.map((sale, i) => (
                  <li key={i}>
                    <p className={styles.salePrice}>{formatPrice(sale.price)}</p>
                    <p className={card.detail}>
                      {sale.type} · {sale.month}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <dl className={styles.strip}>
            <div>
              <dt className={styles.statLabel}>12-month change</dt>
              <dd className={styles.stripValue}>{formatChange(priceChange)}</dd>
            </div>
            <div>
              <dt className={styles.statLabel}>Sales in the past year</dt>
              <dd className={styles.stripValue}>
                {formatSalesCount(salesPastYear, salesCapped)}
              </dd>
            </div>
            <div>
              <dt className={styles.statLabel}>Price range</dt>
              <dd className={styles.stripValue}>
                {priceRange
                  ? `${formatPriceShort(priceRange.min)} – ${formatPriceShort(priceRange.max)}`
                  : "No data"}
              </dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}
