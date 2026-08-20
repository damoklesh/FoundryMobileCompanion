function finitePoint(point) {
  return Number.isFinite(Number(point?.x)) && Number.isFinite(Number(point?.y));
}

export class WallClippingService {
  clip(start, end, viewport) {
    if (!finitePoint(start) || !finitePoint(end) || !viewport) return null;

    const x0 = Number(start.x);
    const y0 = Number(start.y);
    const dx = Number(end.x) - x0;
    const dy = Number(end.y) - y0;
    const bounds = {
      left: Number(viewport.columnStart),
      right: Number(viewport.columnEnd),
      top: Number(viewport.rowStart),
      bottom: Number(viewport.rowEnd)
    };
    if (Object.values(bounds).some((value) => !Number.isFinite(value))) return null;

    let enter = 0;
    let leave = 1;
    const tests = [
      [-dx, x0 - bounds.left],
      [dx, bounds.right - x0],
      [-dy, y0 - bounds.top],
      [dy, bounds.bottom - y0]
    ];

    for (const [p, q] of tests) {
      if (p === 0) {
        if (q < 0) return null;
        continue;
      }
      const ratio = q / p;
      if (p < 0) enter = Math.max(enter, ratio);
      else leave = Math.min(leave, ratio);
      if (enter > leave) return null;
    }

    return {
      start: { x: x0 + enter * dx, y: y0 + enter * dy },
      end: { x: x0 + leave * dx, y: y0 + leave * dy }
    };
  }
}
