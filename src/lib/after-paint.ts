/** Paint first, then use idle time with a bounded fallback and full cancellation. */
export function afterPaint(work: () => void): () => void {
  let cancelled = false;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let idle: number | undefined;
  const run = () => { if (!cancelled) work(); };
  const schedule = () => {
    if (cancelled) return;
    if (typeof window.requestIdleCallback === 'function') {
      idle = window.requestIdleCallback(run, { timeout: 1000 });
    } else {
      timer = setTimeout(run, 150);
    }
  };
  if (typeof requestAnimationFrame === 'function' && document.visibilityState !== 'hidden') {
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(schedule);
    });
  } else {
    timer = setTimeout(schedule, 150);
  }
  return () => {
    cancelled = true;
    if (frame) cancelAnimationFrame(frame);
    if (timer !== undefined) clearTimeout(timer);
    if (idle !== undefined) window.cancelIdleCallback(idle);
  };
}