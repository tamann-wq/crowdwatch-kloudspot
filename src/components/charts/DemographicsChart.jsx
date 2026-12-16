import { CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatHour } from '../../utils/time';
import { AXIS_PROPS, CHART, DEMOGRAPHIC_SERIES, GRID_PROPS } from './chartTheme';
import ChartTooltip from './ChartTooltip';

export function SeriesLegend() {
  return (
    <ul className="flex items-center gap-4 text-xs text-ink-2" aria-label="Legend">
      {DEMOGRAPHIC_SERIES.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span className="h-[3px] w-4 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

/** Male vs female hourly averages. Two series → legend + direct labels at the line ends. */
export default function DemographicsChart({ buckets, timeZone }) {
  const last = buckets.at(-1);
  const maleOnTop = (last?.male ?? 0) >= (last?.female ?? 0);
  const lastIndex = buckets.length - 1;

  const endLabel = (series) =>
    function EndLabel({ x, y, index }) {
      if (index !== lastIndex || x == null || y == null) return null;
      const above = series.key === 'male' ? maleOnTop : !maleOnTop;
      return (
        <text x={x + 8} y={y + (above ? -6 : 14)} fill={CHART.ink2} fontSize={11} fontWeight={600}>
          {series.name}
        </text>
      );
    };

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={buckets} margin={{ top: 16, right: 56, bottom: 0, left: -12 }} accessibilityLayer>
        <CartesianGrid {...GRID_PROPS} />
        <XAxis dataKey="utc" tickFormatter={(v) => formatHour(v, timeZone)} minTickGap={28} {...AXIS_PROPS} dy={6} />
        <YAxis width={44} allowDecimals={false} {...AXIS_PROPS} />
        <Tooltip
          cursor={{ stroke: CHART.cursor, strokeWidth: 1, strokeDasharray: '4 4' }}
          content={(props) => <ChartTooltip {...props} timeZone={timeZone} />}
        />
        {DEMOGRAPHIC_SERIES.map((s) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.name}
            stroke={s.color}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5, stroke: CHART.surface, strokeWidth: 2 }}
            isAnimationActive={false}
          >
            <LabelList dataKey={s.key} content={endLabel(s)} />
          </Line>
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
