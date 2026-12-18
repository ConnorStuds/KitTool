// Four manual corners: top-left, top-right, bottom-left, bottom-right.
export function createAutoWarp() {
  return {
    enabled: true,
    columns: 2,
    rows: 2,
    points: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
  };
}

export function getValidWarp(warp) {
  if (
    !warp ||
    !Array.isArray(warp.points) ||
    warp.columns !== 2 ||
    warp.rows !== 2 ||
    warp.points.length !== 4
  ) {
    return null;
  }

  return warp;
}

// Converts previously saved 5x5 (or other rectangular) meshes into
// the new four-corner format without losing their outer corner positions.
export function normalizeWarp(warp) {
  if (!warp || !Array.isArray(warp.points)) return warp || null;

  if (
    warp.columns === 2 &&
    warp.rows === 2 &&
    warp.points.length === 4
  ) {
    return {
      ...warp,
      enabled: warp.enabled !== false,
      columns: 2,
      rows: 2,
    };
  }

  const columns = Number(warp.columns);
  const rows = Number(warp.rows);

  if (
    Number.isInteger(columns) &&
    Number.isInteger(rows) &&
    columns >= 2 &&
    rows >= 2 &&
    warp.points.length === columns * rows
  ) {
    return {
      enabled: warp.enabled !== false,
      columns: 2,
      rows: 2,
      points: [
        warp.points[0],
        warp.points[columns - 1],
        warp.points[(rows - 1) * columns],
        warp.points[rows * columns - 1],
      ],
    };
  }

  return createAutoWarp();
}
