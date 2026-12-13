import { useState } from "react";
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
import { ALL_SALES, formatPrice, formatPriceShort } from "../../utils/prices";
import card from "./ResultCard.module.css";
import styles from "./HousePricesCard.module.css";

const TYPE_COLOURS = {
  Detached: "#7C3AED",
  "Semi-detached": "#EC4899",
  Terraced: "#FB923C",
  Flat: "#0E7490",
  [ALL_SALES]: "#475569",
};

// Names in the end-of-line labels, where space is tight.
const SHORT_NAMES = {
  Detached: "Detached",
  "Semi-detached": "Semi",
  Terraced: "Terraced",
  Flat: "Flat",
  [ALL_SALES]: "All",
};

// Chart geometry. Set explicitly (not left to Recharts' defaults) so the end
// labels can be laid out in pixels before Recharts draws anything.
const MARGIN = { top: 14, right: 12, bottom: 0, left: 0 };
const X_AXIS_HEIGHT = 24;
// A label's baseline sits this far above its line's end point, or this far
// below it when another line ends just above...
const LABEL_ABOVE = 9;
const LABEL_BELOW = 17;
// ...where "just above" is closer than this...
const CLOSE_ENDS = 24;
// ...and labels' baselines are always at least this far apart.
const LABEL_GAP = 14;

// A year with gaps on both sides has no line segment to draw, so it gets a
// dot. So does each line's last point, where its label is.
function lineDot(data, type, endIndex, className) {
  function LineDot({ cx, cy, index }) {
    const isolated =
      data[index - 1]?.[type] == null && data[index + 1]?.[type] == null;
    if (cx == null || cy == null) return null;
    if (index !== endIndex && !isolated) return null;
    return (
      <circle
        key={`${type}-${index}`}
        cx={cx}
        cy={cy}
        r={index === endIndex ? 4 : 3.5}
        fill={TYPE_COLOURS[type]}
        className={className}
      />
    );
  }
  return LineDot;
}

// "Semi £150k" beside the line's last point. `dy` comes from
// endLabelOffsets, so close labels don't overlap.
function endLabel(type, endIndex, dy, className) {
  function EndLabel({ x, y, index, value }) {
    if (index !== endIndex || x == null || y == null) return null;
    return (
      <text
        key={`${type}-label`}
        x={x - 8}
        y={y + dy}
        textAnchor="end"
        className={`${styles.endLabel} ${className}`}
      >
        <tspan fontWeight={600}>{SHORT_NAMES[type]}</tspan>{" "}
        {formatPriceShort(value)}
      </text>
    );
  }
  return EndLabel;
}

// Offset (px, from the end point) of each type's label baseline. A label goes
// on the side of its end point the line doesn't come from: below if the line
// falls into its end, above if it rises or is flat. Where two lines end close
// together, the upper label goes above and the lower one below instead. Any
// still too close are pushed apart, top to bottom, then back up if that ran
// them off the bottom of the plot.
function endLabelOffsets(ends, domain, plotHeight) {
  const [low, high] = domain;
  const span = high - low || 1;
  const toY = (value) => MARGIN.top + ((high - value) / span) * plotHeight;
  // Highest and lowest baselines: the top label may use the top margin; the
  // bottom one stays above the year labels.
  const top = 12;
  const bottom = MARGIN.top + plotHeight - 2;

  const labels = ends
    .map(({ type, value, previous }) => ({
      type,
      pointY: toY(value),
      falls: previous != null && previous > value,
    }))
    .sort((a, b) => a.pointY - b.pointY);

  labels.forEach((label, i) => {
    const closeAbove =
      i > 0 && label.pointY - labels[i - 1].pointY < CLOSE_ENDS;
    const closeBelow =
      i < labels.length - 1 && labels[i + 1].pointY - label.pointY < CLOSE_ENDS;
    const below = closeAbove || (!closeBelow && label.falls);
    label.y = below ? label.pointY + LABEL_BELOW : label.pointY - LABEL_ABOVE;
    label.y = Math.max(label.y, top);
    if (i > 0) label.y = Math.max(label.y, labels[i - 1].y + LABEL_GAP);
  });
  for (let i = labels.length - 1; i >= 0; i--) {
    const limit =
      i === labels.length - 1 ? bottom : labels[i + 1].y - LABEL_GAP;
    labels[i].y = Math.min(labels[i].y, limit);
  }

  return Object.fromEntries(
    labels.map((label) => [label.type, label.y - label.pointY]),
  );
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
  return { domain: [low, high], ticks, step };
}

// Axis ticks use the compact price format, with a second decimal for £1m+
// ticks closer than £100k apart, which would otherwise repeat ("£1.0m").
function axisFormatter(step) {
  return (value) =>
    value >= 1000000 && step < 100000
      ? `£${(value / 1000000).toFixed(2)}m`
      : formatPriceShort(value);
}

// Median sold price per year, one line per house type, each labelled at its
// end. Years with too few sales of a type are gaps, and types with too few
// plotted years are left out (see housePriceData). The buttons underneath
// highlight one line; nothing is ever hidden.
export default function PriceTrendChart({
  data,
  types,
  fiveYearChange,
  belowThreshold = false,
  compact = false,
}) {
  const [highlighted, setHighlighted] = useState(null);
  // Recharts hides labels while a line is animating, and would restart the
  // animation (hiding the end labels again) on every highlight. So animate
  // the first draw only.
  const [drawn, setDrawn] = useState(false);
  const first = data[0]?.year;
  const last = data.at(-1)?.year;
  const reducedMotion = usePrefersReducedMotion();
  const { domain, ticks, step } = priceAxis(data, types);

  const height = compact ? 180 : 220;
  const plotHeight = height - MARGIN.top - MARGIN.bottom - X_AXIS_HEIGHT;
  const tick = {
    fill: "#6E5763",
    fontSize: compact ? 10 : 11,
    fontFamily: "Inter, system-ui, sans-serif",
  };

  const ends = types.map((type) => {
    const endIndex = data.findLastIndex((row) => row[type] != null);
    return {
      type,
      endIndex,
      value: data[endIndex]?.[type],
      previous: data[endIndex - 1]?.[type],
    };
  });
  const offsets = domain ? endLabelOffsets(ends, domain, plotHeight) : {};
  // The highlighted line is drawn last, on top of the others.
  const drawOrder = highlighted
    ? [
        ...ends.filter((e) => e.type !== highlighted),
        ...ends.filter((e) => e.type === highlighted),
      ]
    : ends;

  const summary = ends
    .map(({ type, value }) => `${type} ${formatPriceShort(value)}`)
    .join(", ");

  return (
    <div className={styles.chart}>
      {/* The message is for areas where even the widest search had too few
          sales; housePriceData plots all sales together otherwise. */}
      {belowThreshold || types.length === 0 ? (
        <p className={card.unavailable}>Not enough sales to show a trend.</p>
      ) : (
        <>
          <div
            role="img"
            aria-label={`${types[0] === ALL_SALES ? "Median price" : "Median price by property type"}, ${first} to ${last}: ${summary}`}
          >
            <ResponsiveContainer width="100%" height={height}>
              <LineChart data={data} margin={MARGIN}>
                <CartesianGrid vertical={false} stroke="#F6E6DC" />
                <XAxis
                  dataKey="year"
                  tick={tick}
                  axisLine={false}
                  tickLine={false}
                  height={X_AXIS_HEIGHT}
                  // Room either side so the first and last points' dots and
                  // labels aren't clipped.
                  padding={{ left: 8, right: 8 }}
                />
                <YAxis
                  domain={domain}
                  ticks={ticks}
                  tick={tick}
                  tickFormatter={axisFormatter(step)}
                  axisLine={false}
                  tickLine={false}
                  width={compact ? 42 : 48}
                />
                <Tooltip
                  formatter={formatTooltip}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #F6E6DC",
                    fontSize: 13,
                  }}
                />
                {drawOrder.map(({ type, endIndex }) => {
                  // A line, its dots and its label are in separate layers of
                  // the SVG, so each gets the class.
                  const fade =
                    highlighted != null && highlighted !== type
                      ? `${styles.fades} ${styles.dimmed}`
                      : styles.fades;
                  return (
                    <Line
                      key={type}
                      className={fade}
                      // monotoneX never bends above or below the data points.
                      type="monotoneX"
                      dataKey={type}
                      name={type}
                      stroke={TYPE_COLOURS[type]}
                      strokeWidth={highlighted === type ? 4 : 3}
                      dot={lineDot(data, type, endIndex, fade)}
                      activeDot={{ r: 5 }}
                      label={endLabel(
                        type,
                        endIndex,
                        offsets[type] ?? -LABEL_ABOVE,
                        fade,
                      )}
                      // Lines draw left to right once the card has faded in.
                      isAnimationActive={!reducedMotion && !drawn}
                      onAnimationEnd={() => setDrawn(true)}
                      animationBegin={450}
                      animationDuration={1300}
                      animationEasing="ease-in-out"
                    />
                  );
                })}
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className={styles.chartFooter}>
            {types.length > 1 && (
              <div
                role="group"
                aria-label="Highlight a property type"
                className={styles.typeButtons}
              >
                {types.map((type) => (
                  <button
                    key={type}
                    type="button"
                    className={styles.typeButton}
                    aria-pressed={highlighted === type}
                    onClick={() =>
                      setHighlighted(highlighted === type ? null : type)
                    }
                  >
                    <span
                      aria-hidden="true"
                      className={styles.typeDot}
                      data-type={type}
                    />
                    {type}
                  </button>
                ))}
              </div>
            )}
            {!compact && fiveYearChange != null && (
              <span className={styles.fiveYearChange}>
                {fiveYearChange > 0 ? "+" : ""}
                {fiveYearChange}% over 5 years
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
