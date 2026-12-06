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

// A year with gaps on both sides has no line segment to draw, so it gets a
// dot instead. Every other point is left bare.
function isolatedDot(data, type) {
  function IsolatedDot({ cx, cy, index }) {
    const isolated =
      data[index - 1]?.[type] == null && data[index + 1]?.[type] == null;
    if (!isolated || cx == null || cy == null) return null;
    return (
      <circle
        key={`${type}-${index}`}
        cx={cx}
        cy={cy}
        r={3.5}
        fill={TYPE_COLOURS[type]}
      />
    );
  }
  return IsolatedDot;
}

function formatTooltip(value, name, item) {
  const sales = item?.payload?.counts?.[name];
  const label =
    sales == null
      ? formatPrice(value)
      : `${formatPrice(value)} · ${sales} sale${sales === 1 ? "" : "s"}`;
  return [label, name];
}

// A tick step of 1, 2 or 5 × a power of ten, about a quarter of `span`. (No
// 2.5: £2.5k steps would show as rounded, misleading £k labels.)
function niceStep(span) {
  const rough = span / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const multiple = [1, 2, 5, 10].find((m) => m * power >= rough);
  return multiple * power;
}

// Y-axis from a little below the lowest plotted price to a little above the
// highest, on round ticks, so the lines use the chart's height instead of
// sitting in the top third above £0.
function priceAxis(data, types) {
  const values = data.flatMap((row) =>
    types.map((type) => row[type]).filter((value) => value != null),
  );
  if (values.length === 0) return {};
  const min = Math.min(...values);
  const max = Math.max(...values);
  // 10% padding, or 10% of the price itself if every point is the same.
  const pad = (max - min || max) * 0.1;
  const step = niceStep(max - min + 2 * pad);
  const low = Math.max(0, Math.floor((min - pad) / step) * step);
  const high = Math.ceil((max + pad) / step) * step;
  const ticks = [];
  for (let tick = low; tick <= high + step / 2; tick += step) ticks.push(tick);
  return { domain: [low, high], ticks };
}

// Median sold price per year, one line per house type. Years with too few
// sales of a type are gaps, and types with too few plotted years are left out
// (see housePriceData).
export default function PriceTrendChart({ data, types, fiveYearChange }) {
  const first = data[0]?.year;
  const last = data.at(-1)?.year;
  const reducedMotion = usePrefersReducedMotion();
  const { domain, ticks } = priceAxis(data, types);

  return (
    <div className={styles.chart}>
      {types.length === 0 ? (
        <p className={card.unavailable}>Not enough sales to show a trend.</p>
      ) : (
        <div
          role="img"
          aria-label={`Median price trend by house type, ${first} to ${last}`}
        >
          <ResponsiveContainer width="100%" height={200}>
            <LineChart
              data={data}
              margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke="#F6E6DC" />
              <XAxis
                dataKey="year"
                tick={TICK}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={domain}
                ticks={ticks}
                tick={TICK}
                tickFormatter={formatPriceShort}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip
                formatter={formatTooltip}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #F6E6DC",
                  fontSize: 13,
                }}
              />
              {types.map((type) => (
                <Line
                  key={type}
                  // monotoneX never bends above or below the data points.
                  type="monotoneX"
                  dataKey={type}
                  name={type}
                  stroke={TYPE_COLOURS[type]}
                  strokeWidth={3}
                  dot={isolatedDot(data, type)}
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
      )}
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
