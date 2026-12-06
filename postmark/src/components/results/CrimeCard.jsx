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
import { ENGLAND_WALES_MONTHLY_CRIME_AVERAGE } from "../../constants/crimeAverage";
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

export default function CrimeCard({
  total,
  month,
  mostCommonCategory,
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
              <p className={card.label}>Crimes, {formatMonthShort(month)}</p>
              <p className={styles.total}>{total}</p>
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

          {trend.length >= 2 && (
            <>
              <div
                className={styles.chart}
                role="img"
                aria-label={`Monthly crime in this area, ${formatMonthShort(first)} to ${formatMonthShort(last)}, compared with the England and Wales average of ${ENGLAND_WALES_MONTHLY_CRIME_AVERAGE} a month. Excludes anti-social behaviour.`}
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
                      formatter={(value) => [value, "Crimes"]}
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid #F6E6DC",
                        fontSize: 13,
                      }}
                    />
                    <ReferenceLine
                      y={ENGLAND_WALES_MONTHLY_CRIME_AVERAGE}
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
                      dot={false}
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
                  England &amp; Wales average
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
