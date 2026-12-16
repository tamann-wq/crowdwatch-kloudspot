/**
 * Chart colours mirror the design tokens in styles/index.css. SVG presentation
 * attributes cannot reliably read CSS variables, so the hex values live here.
 * Series palette validated (dataviz validator, all pairs): CVD ΔE ≥ 12, contrast ≥ 3:1 on white.
 */
export const CHART = {
  occupancy: '#5548e0',
  male: '#00927f',
  female: '#d9601a',
  grid: '#e6e7eb',
  axis: '#5f6573',
  cursor: '#aaa3fb',
  surface: '#ffffff',
  ink2: '#3c4250',
};

export const AXIS_PROPS = {
  tick: { fill: CHART.axis, fontSize: 11, fontFamily: 'var(--font-mono)' },
  tickLine: false,
  axisLine: false,
};

export const GRID_PROPS = { vertical: false, stroke: CHART.grid, strokeDasharray: '3 4' };

export const DEMOGRAPHIC_SERIES = [
  { key: 'male', name: 'Male', color: CHART.male },
  { key: 'female', name: 'Female', color: CHART.female },
];
