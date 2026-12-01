import React from 'react';
import { formatINRCompact } from '@/utils/formatters';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export const SvgDonutChart: React.FC<{
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
}> = ({ slices, centerLabel, centerValue }) => {
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const radius = 72;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  return (
    <div className="flex flex-col items-center gap-5 w-full min-w-0">
      <div className="relative w-48 h-48 shrink-0">
        <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90" role="img" aria-label={centerLabel}>
          <circle
            cx="90"
            cy="90"
            r={radius}
            fill="transparent"
            stroke="currentColor"
            className="text-orange-100 dark:text-slate-700"
            strokeWidth="22"
          />
          {total > 0 &&
            slices.map((slice, idx) => {
              const pct = Math.max(0, slice.value) / total;
              const dashLength = pct * circumference;
              const dashOffset = -cumulativePercent * circumference;
              cumulativePercent += pct;
              return (
                <circle
                  key={idx}
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="transparent"
                  stroke={slice.color}
                  strokeWidth="22"
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-400 leading-tight">{centerLabel}</span>
          <span className="text-base font-bold tabular-nums text-slate-900 dark:text-white mt-0.5 whitespace-nowrap">
            {centerValue}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 w-full min-w-0">
        {slices.map((slice, idx) => {
          const pct = total > 0 ? (Math.max(0, slice.value) / total) * 100 : 0;
          return (
            <div key={idx} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-sm min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3.5 h-3.5 rounded-sm shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="text-slate-700 dark:text-slate-300 font-medium truncate">
                  {slice.label}
                </span>
              </div>
              <div className="text-right tabular-nums whitespace-nowrap shrink-0">
                <span className="font-bold text-slate-900 dark:text-white">
                  {formatINRCompact(slice.value)}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400 ml-1">
                  ({pct.toFixed(1)}%)
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface GrowthPoint {
  year: number;
  invested: number;
  totalValue: number;
}

export const SvgGrowthAreaChart: React.FC<{
  data: GrowthPoint[];
  valueLabel?: string;
}> = ({ data, valueLabel = 'Total Value' }) => {
  if (data.length === 0) return null;

  const width = 640;
  const height = 240;
  const padL = 78;
  const padR = 16;
  const padT = 16;
  const padB = 38;

  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxY = Math.max(
    1,
    ...data.map((d) => Math.max(d.invested, d.totalValue))
  );
  const maxYear = Math.max(1, data[data.length - 1].year);

  const xScale = (yr: number) => padL + ((yr - 1) / Math.max(1, maxYear - 1)) * plotW;
  const yScale = (val: number) => padT + plotH - (val / maxY) * plotH;

  const totalLine = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(d.year).toFixed(1)},${yScale(d.totalValue).toFixed(1)}`).join(' ');
  const investedLine = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(d.year).toFixed(1)},${yScale(d.invested).toFixed(1)}`).join(' ');

  const lastX = xScale(data[data.length - 1].year).toFixed(1);
  const firstX = xScale(data[0].year).toFixed(1);
  const baseY = (padT + plotH).toFixed(1);

  const totalArea = `${totalLine} L${lastX},${baseY} L${firstX},${baseY} Z`;
  const investedArea = `${investedLine} L${lastX},${baseY} L${firstX},${baseY} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto min-w-[320px]"
        role="img"
        aria-label={`Growth projection chart comparing Invested Amount and ${valueLabel}`}
      >
        <defs>
          <linearGradient id="ganakaOrangeArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EA580C" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#EA580C" stopOpacity="0.03" />
          </linearGradient>
          <linearGradient id="ganakaSlateArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#64748B" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#64748B" stopOpacity="0.04" />
          </linearGradient>
        </defs>

        {yTicks.map((t, idx) => {
          const val = maxY * t;
          const y = yScale(val);
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-700"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-600 dark:fill-slate-400"
                fontSize="14"
              >
                {formatINRCompact(val)}
              </text>
            </g>
          );
        })}

        <path d={totalArea} fill="url(#ganakaOrangeArea)" />
        <path d={investedArea} fill="url(#ganakaSlateArea)" />

        <path d={totalLine} fill="none" stroke="#EA580C" strokeWidth="2.5" />
        <path d={investedLine} fill="none" stroke="#64748B" strokeWidth="2" strokeDasharray="5 3" />

        {/* X Axis Labels */}
        <text x={padL} y={height - 8} className="fill-slate-600 dark:fill-slate-400" fontSize="14">
          Yr 1
        </text>
        {maxYear > 2 && (
          <text
            x={padL + plotW / 2}
            y={height - 8}
            textAnchor="middle"
            className="fill-slate-600 dark:fill-slate-400"
            fontSize="14"
          >
            Yr {Math.round(maxYear / 2)}
          </text>
        )}
        <text
          x={width - padR}
          y={height - 8}
          textAnchor="end"
          className="fill-slate-600 dark:fill-slate-400"
          fontSize="14"
        >
          Yr {maxYear}
        </text>
      </svg>

      <div className="flex flex-wrap items-center justify-center gap-5 mt-2 text-sm text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-brand-600 inline-block" /> {valueLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-slate-500 inline-block" /> Total Invested
        </span>
      </div>
    </div>
  );
};
