import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import useFitsWidth from "../../hooks/useFitsWidth";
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
  compact = false,
  className = "",
}) {
  const salesId = useId();
  const [salesOpen, setSalesOpen] = useState(false);
  const [rangeRef, rangeFits] = useFitsWidth();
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
    belowThreshold,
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
            <div className={styles.medianStat}>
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
              <p className={styles.statLabel}>
                {compact ? "Most common" : "Most common type"}
              </p>
              <p className={styles.statValue}>{mostCommonType ?? "No data"}</p>
            </div>
          </div>

          <div className={styles.body}>
            <PriceTrendChart
              data={typeTrend}
              types={trendTypes}
              fiveYearChange={fiveYearChange}
              belowThreshold={belowThreshold}
              compact={compact}
            />

            {!compact && (
              <div className={styles.sales}>
                <h3 className={styles.salesTitle}>Recent sales</h3>
                <ul className={styles.salesList}>
                  {recentSales.map((sale, i) => (
                    <li key={i}>
                      <p className={styles.salePrice}>
                        {formatPrice(sale.price)}
                      </p>
                      <p className={card.detail}>
                        {sale.type} · {sale.month}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <dl className={styles.strip}>
            <div>
              <dt className={styles.statLabel}>
                {compact ? "12-month" : "12-month change"}
              </dt>
              <dd className={styles.stripValue}>{formatChange(priceChange)}</dd>
            </div>
            <div>
              <dt className={styles.statLabel}>
                {compact ? "Sales (1 yr)" : "Sales in the past year"}
              </dt>
              <dd className={styles.stripValue}>
                {formatSalesCount(salesPastYear, salesCapped)}
              </dd>
            </div>
            <div>
              <dt className={styles.statLabel}>
                {compact ? "Range" : "Price range"}
              </dt>
              <dd
                ref={rangeRef}
                // useFitsWidth reads data-shrunk to know which size it's measuring.
                data-shrunk={rangeFits ? undefined : "true"}
                className={[
                  styles.stripValue,
                  styles.rangeValue,
                  !rangeFits && styles.stripValueSmall,
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {priceRange
                  ? `${formatPriceShort(priceRange.min)}${compact ? "–" : " – "}${formatPriceShort(priceRange.max)}`
                  : "No data"}
              </dd>
            </div>
          </dl>

          {/* Mobile: recent sales are collapsed under the strip. */}
          {compact && recentSales.length > 0 && (
            <>
              <button
                type="button"
                className={styles.salesToggle}
                aria-expanded={salesOpen}
                aria-controls={salesId}
                onClick={() => setSalesOpen(!salesOpen)}
              >
                Recent sales
                <ChevronDown
                  size={16}
                  strokeWidth={2.4}
                  aria-hidden="true"
                  className={styles.salesChevron}
                />
              </button>
              <ul id={salesId} className={styles.salesRows} hidden={!salesOpen}>
                {recentSales.map((sale, i) => (
                  <li key={i}>
                    <span className={styles.saleWhat}>
                      {sale.type} · {sale.month}
                    </span>
                    <span className={styles.salePrice}>
                      {formatPrice(sale.price)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
