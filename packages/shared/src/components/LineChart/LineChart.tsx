'use client';

import { useEffect, useRef, useState } from 'react';
import { niceScale } from './chart';

export interface LineChartPoint {
  /** X axis label, e.g. `1 Dec`. */
  label: string;
  value: number;
}

export interface LineChartProps {
  data: LineChartPoint[];
  /** Text alternative describing the chart. */
  'aria-label': string;
  height?: number;
  /** Format values for the Y axis and point tooltips (e.g. add a currency). */
  formatValue?: (value: number) => string;
  /** Use whole numbers on the Y axis (counts of visits). */
  integer?: boolean;
  className?: string;
}

const PAD = { top: 12, right: 28, bottom: 32, left: 36 };
/** About the width of one character of the small labels. */
const CHAR_WIDTH = 7;
const FALLBACK_WIDTH = 600;

/** Responsive SVG line chart with dotted grid, primary line and dots. No dependencies. */
export function LineChart({
  data,
  height = 300,
  formatValue = String,
  integer = false,
  className = '',
  ...rest
}: LineChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(FALLBACK_WIDTH);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scale = niceScale(Math.max(0, ...data.map((d) => d.value)), integer);
  // Long amounts need more room on the left.
  const left = Math.max(PAD.left, Math.max(...scale.ticks.map((t) => formatValue(t).length)) * CHAR_WIDTH + 10);
  const plotW = Math.max(0, width - left - PAD.right);
  const plotH = Math.max(0, height - PAD.top - PAD.bottom);
  const x = (i: number) => left + (data.length > 1 ? (i * plotW) / (data.length - 1) : plotW / 2);
  // On a narrow screen only every n-th X label fits.
  const longest = Math.max(0, ...data.map((d) => d.label.length)) * CHAR_WIDTH;
  const every = data.length > 1 ? Math.max(1, Math.ceil(longest / (plotW / (data.length - 1) || 1))) : 1;
  const y = (v: number) => PAD.top + plotH - (v / scale.max) * plotH;
  const path = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i)} ${y(d.value)}`).join(' ');

  return (
    <div ref={ref} className={`w-full rounded-xl bg-surface-muted p-2 ${className}`}>
      <svg role="img" aria-label={rest['aria-label']} width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <g className="stroke-text-muted" strokeWidth="1" strokeDasharray="2 3">
          {scale.ticks.map((t) => (
            <line key={`h${t}`} data-grid="h" x1={left} x2={left + plotW} y1={y(t)} y2={y(t)} />
          ))}
          {data.map((d, i) => (
            <line key={`v${i}`} data-grid="v" x1={x(i)} x2={x(i)} y1={PAD.top} y2={PAD.top + plotH} />
          ))}
        </g>
        <line x1={left} x2={left} y1={PAD.top} y2={PAD.top + plotH} className="stroke-text-secondary" />
        <g className="fill-text-secondary text-xs" textAnchor="end">
          {scale.ticks.map((t) => (
            <text key={t} x={left - 6} y={y(t)} dy="0.32em">
              {formatValue(t)}
            </text>
          ))}
        </g>
        <g className="fill-text-secondary text-xs" textAnchor="middle">
          {data.map((d, i) =>
            i % every === 0 ? (
              <text key={i} x={x(i)} y={PAD.top + plotH + 18}>
                {d.label}
              </text>
            ) : null,
          )}
        </g>
        {data.length > 1 ? <path d={path} fill="none" strokeWidth="2" className="stroke-primary" /> : null}
        {data.map((d, i) => (
          <circle key={i} data-point cx={x(i)} cy={y(d.value)} r="3.5" className="fill-primary">
            <title>{`${d.label}: ${formatValue(d.value)}`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}
