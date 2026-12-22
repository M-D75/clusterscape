// Ratios are normalized by measuredRatio. This state only affects the mesh;
// the inspection panel reads the latest snapshot directly.
export const RESOURCE_TRANSITION_SECONDS = 0.5;
export type ResourceFill = {
  value: number | null;
  target: number | null;
  start: number | null;
  elapsed: number;
};

export function resourceFill(value: number | null): ResourceFill {
  return {value, target: value, start: value, elapsed: RESOURCE_TRANSITION_SECONDS};
}

export function advanceResourceFill(fill: ResourceFill, target: number | null, delta: number, immediate = false) {
  const previous = fill.value;
  // Do not interpolate to or from unknown: neither endpoint means zero.
  if (immediate || previous === null || target === null) {
    fill.value = fill.target = fill.start = target;
    fill.elapsed = RESOURCE_TRANSITION_SECONDS;
  } else {
    if (fill.target !== target) {
      fill.start = previous;
      fill.target = target;
      // The new reading arrived since the preceding frame; start from the displayed value.
      fill.elapsed = 0;
      return false;
    }
    if (previous !== target && fill.start !== null) {
      fill.elapsed = Math.min(RESOURCE_TRANSITION_SECONDS, fill.elapsed + Math.max(0, delta));
      const t = fill.elapsed / RESOURCE_TRANSITION_SECONDS;
      const eased = t * t * (3 - 2 * t);
      fill.value = t === 1 ? target : fill.start + (target - fill.start) * eased;
    }
  }
  return previous !== fill.value;
}
