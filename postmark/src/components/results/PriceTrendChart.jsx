import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import usePrefersReducedMotion from "../../hooks/usePrefersReducedMotion";
import { formatPrice, formatPriceShort } from "../../utils/prices";
import card from "./ResultCard.module.css";
import styles from "./HousePricesCard.module.css";

const TYPE_COLOURS = {
  Detached: "#7C3AED",
  "Semi-detached": "#EC4899",
  Terraced: "#FB923C",
  Flat: "#0E7490",
};

const TICK = { fill: "#6E5763", fontSize: 11, fontFamily: "Inter" };

// Median sold price per year, one line per house type that has sales.
export default function PriceTrendChart({ data, types, fiveYearChange }) {
  const first = data[0]?.year;
  const last = data.at(-1)?.year;
  const reducedMotion = usePrefersReducedMotion();

  return (
    <div className={styles.chart}>
      <div
        role="img"
        aria-label={`Median price trend by house type, ${first} to ${last}`}
      >
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#F6E6DC" />
            <XAxis
              dataKey="year"
              tick={TICK}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={TICK}
              tickFormatter={formatPriceShort}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <Tooltip
              formatter={(value, name) => [formatPrice(value), name]}
              contentStyle={{
                borderRadius: 12,
                border: "1px solid #F6E6DC",
                fontSize: 13,
              }}
            />
            {types.map((type) => (
              <Line
                key={type}
                type="monotone"
                dataKey={type}
                name={type}
                stroke={TYPE_COLOURS[type]}
                strokeWidth={3}
                dot={false}
                connectNulls
                // Lines draw left to right once the card has faded in.
                isAnimationActive={!reducedMotion}
                animationBegin={450}
                animationDuration={1300}
                animationEasing="ease-in-out"
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className={`${card.legend} ${styles.legend}`}>
        {types.map((type) => (
          <span key={type} className={card.legendItem}>
            <span
              aria-hidden="true"
              className={styles.legendDot}
              data-type={type}
            />
            {type}
          </span>
        ))}
        {fiveYearChange != null && (
          <span className={styles.legendChange}>
            {fiveYearChange > 0 ? "+" : ""}
            {fiveYearChange}% over 5 years
          </span>
        )}
      </div>
    </div>
  );
}
