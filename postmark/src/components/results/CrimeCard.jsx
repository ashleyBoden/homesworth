import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BUILT_UP_MONTHLY_CRIME_AVERAGE } from "../../constants/crimeAverage";
import usePrefersReducedMotion from "../../hooks/usePrefersReducedMotion";
import { formatCategory, formatMonthShort } from "../../utils/formatting";
import card from "./ResultCard.module.css";
import styles from "./CrimeCard.module.css";

// Only the first and last months are labelled, anchored to the chart edges so
// they aren't clipped.
function EdgeTick({ x, y, payload, index }) {
  return (
    <text
      x={x}
      y={y + 12}
      textAnchor={index === 0 ? "start" : "end"}
      fill="#6E5763"
      fontSize={11}
      fontFamily="Inter"
    >
      {formatMonthShort(payload.value)}
    </text>
  );
}

// Under 0.5 a month would round to 0, which reads as "no crime".
function formatAverage(average) {
  const rounded = Math.round(average);
  return rounded === 0 && average > 0 ? "<1" : rounded.toLocaleString("en-GB");
}

export default function CrimeCard({
  average,
  mostCommonCategory,
  sampled,
  missing = 0,
  unpublishedMonth = null,
  trend,
  unavailableMessage,
  className = "",
}) {
  const first = trend[0]?.month;
  const last = trend.at(-1)?.month;
  const reducedMotion = usePrefersReducedMotion();

  return (
    <section
      className={`${card.card} ${className}`}
      aria-labelledby="crime-title"
    >
      <div className={card.header}>
        <h2 id="crime-title" className={card.title}>
          Crime
        </h2>
        <span className={card.source}>Police UK · ONS · around this postcode</span>
      </div>

      {unavailableMessage ? (
        <p className={card.unavailable}>{unavailableMessage}</p>
      ) : (
        <>
          <div className={styles.stats}>
            <div>
              <p className={card.label}>Average crimes a month</p>
              <p className={styles.total}>{formatAverage(average)}</p>
            </div>
            <div>
              <p className={card.label}>Most common</p>
              <p className={styles.mostCommon}>
                {mostCommonCategory
                  ? formatCategory(mostCommonCategory)
                  : "No data"}
              </p>
            </div>
          </div>
          <p className={styles.note}>
            Based on {sampled} months sampled quarterly,{" "}
            {formatMonthShort(first)} to {formatMonthShort(last)}
            {unpublishedMonth &&
              ` · ${formatMonthShort(unpublishedMonth)} not yet published`}
            {missing > 0 &&
              ` · ${missing} ${missing === 1 ? "month" : "months"} unavailable`}
          </p>

          {trend.length >= 2 && (
            <>
              <div
                className={styles.chart}
                role="img"
                aria-label={`Monthly crime in this area, sampled quarterly from ${formatMonthShort(first)} to ${formatMonthShort(last)}, compared with the built-up area average (England and Wales) of ${BUILT_UP_MONTHLY_CRIME_AVERAGE} a month. Excludes anti-social behaviour.`}
              >
                <ResponsiveContainer width="100%" height={150}>
                  <LineChart
                    data={trend}
                    margin={{ top: 8, right: 8, bottom: 0, left: 8 }}
                  >
                    <CartesianGrid vertical={false} stroke="#F6E6DC" />
                    <XAxis
                      dataKey="month"
                      ticks={[first, last]}
                      tick={EdgeTick}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                    />
                    <YAxis hide domain={[0, "auto"]} />
                    <Tooltip
                      labelFormatter={formatMonthShort}
                      formatter={(value) => [value ?? "Unavailable", "Crimes"]}
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid #F6E6DC",
                        fontSize: 13,
                      }}
                    />
                    <ReferenceLine
                      y={BUILT_UP_MONTHLY_CRIME_AVERAGE}
                      stroke="#6E5763"
                      strokeWidth={2}
                      strokeDasharray="6 6"
                      ifOverflow="extendDomain"
                    />
                    <Line
                      type="monotone"
                      dataKey="total"
                      stroke="#7C3AED"
                      strokeWidth={3}
                      // Dots, because a sampled month next to a gap would
                      // otherwise have no line to show it.
                      dot={{ r: 3, fill: "#7C3AED", strokeWidth: 0 }}
                      // A month that couldn't be loaded is a gap, not a zero.
                      connectNulls={false}
                      // Draws left to right once the card has faded in.
                      isAnimationActive={!reducedMotion}
                      animationBegin={450}
                      animationDuration={1300}
                      animationEasing="ease-in-out"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className={card.legend}>
                <span className={card.legendItem}>
                  <span aria-hidden="true" className={styles.keyLine} />
                  This area
                </span>
                <span className={card.legendItem}>
                  <span aria-hidden="true" className={styles.keyDashed} />
                  Built-up area average (England &amp; Wales)
                </span>
              </div>
              <p className={styles.note}>
                Trend excludes anti-social behaviour, to match the national
                figures.
              </p>
            </>
          )}
        </>
      )}
    </section>
  );
}
