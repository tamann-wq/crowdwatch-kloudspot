import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatHour } from '../../utils/time';
import { formatNumber } from '../../utils/format';
import { AXIS_PROPS, CHART, GRID_PROPS } from './chartTheme';
import ChartTooltip from './ChartTooltip';

/** Hourly average occupancy (single series → no legend; peak is direct-labelled). */
export default function OccupancyChart({ buckets, timeZone, peak }) {
  const gradientId = useId();
  // Peak label sits above the dot; near the right edge it is right-aligned so it stays inside the plot.
  const peakIndex = peak ? buckets.findIndex((b) => b.utc === peak.utc) : -1;
  const nearEnd = peakIndex >= buckets.length - 2;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={buckets} margin={{ top: 24, right: 16, bottom: 0, left: -12 }} accessibilityLayer>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CHART.occupancy} stopOpacity={0.22} />
            <stop offset="100%" stopColor={CHART.occupancy} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid {...GRID_PROPS} />
        <XAxis dataKey="utc" tickFormatter={(v) => formatHour(v, timeZone)} minTickGap={28} {...AXIS_PROPS} dy={6} />
        <YAxis width={44} allowDecimals={false} {...AXIS_PROPS} />
        <Tooltip
          cursor={{ stroke: CHART.cursor, strokeWidth: 1, strokeDasharray: '4 4' }}
          content={(props) => <ChartTooltip {...props} timeZone={timeZone} />}
        />
        <Area
          type="monotone"
          dataKey="avg"
          name="Avg occupancy"
          stroke={CHART.occupancy}
          strokeWidth={2}
          fill={`url(#${gradientId})`}
          dot={false}
          activeDot={{ r: 5, stroke: CHART.surface, strokeWidth: 2 }}
          isAnimationActive={false}
        />
        {peak && (
          <ReferenceDot
            x={peak.utc}
            y={peak.avg}
            r={4.5}
            fill={CHART.occupancy}
            stroke={CHART.surface}
            strokeWidth={2}
            label={{
              value: `Peak ${formatNumber(peak.avg)}`,
              position: 'top',
              textAnchor: nearEnd ? 'end' : 'middle',
              dx: nearEnd ? 6 : 0,
              fill: CHART.ink2,
              fontSize: 11,
              fontWeight: 600,
              offset: 10,
            }}
          />
        )}
      </AreaChart>
    </ResponsiveContainer>
  );
}
