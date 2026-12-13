export interface Scale {
  max: number;
  step: number;
  ticks: number[];
}

/** Round axis for values `0..max`: about 4 steps with a 1/2/5 × 10ⁿ size. */
export function niceScale(max: number, integer = false): Scale {
  if (!(max > 0)) return { max: 4, step: 1, ticks: [0, 1, 2, 3, 4] };
  const raw = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const n = raw / magnitude;
  let step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * magnitude;
  if (integer) step = Math.max(1, Math.ceil(step));
  const top = step * Math.ceil(max / step);
  const count = Math.round(top / step);
  return { max: top, step, ticks: Array.from({ length: count + 1 }, (_, i) => +(i * step).toFixed(10)) };
}
