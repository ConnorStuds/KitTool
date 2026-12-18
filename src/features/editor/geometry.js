export function getCanvasPointerPosition(clientX, clientY, rect, canvasSize) {
  return {
    x: ((clientX - rect.left) / rect.width) * canvasSize,
    y: ((clientY - rect.top) / rect.height) * canvasSize,
  };
}

export function getWarpCanvasPoints(warp, placement, aspectRatio) {
  if (!warp || !placement) return [];

  const rotation = (placement.rotation || 0) * Math.PI / 180;
  const cosine = Math.cos(rotation);
  const sine = Math.sin(rotation);
  const size = placement.size || 110;
  const width = size * Math.min(1, aspectRatio);
  const height = size * Math.min(1, 1 / aspectRatio);
  const horizontalSkew = Math.tan((placement.skewX || 0) * Math.PI / 180);
  const verticalSkew = Math.tan((placement.skewY || 0) * Math.PI / 180);

  return warp.points.map((point) => {
    const localX = (point.x - 0.5) * width;
    const localY = (point.y - 0.5) * height;
    const skewedX = localX + horizontalSkew * localY;
    const skewedY = verticalSkew * localX + localY;

    return {
      x:
        placement.x +
        skewedX * cosine -
        skewedY * sine,
      y:
        placement.y +
        skewedX * sine +
        skewedY * cosine,
    };
  });
}

export function getWarpPointFromCanvasPosition(position, placement, aspectRatio) {
  const rotation = (placement.rotation || 0) * Math.PI / 180;
  const cosine = Math.cos(rotation);
  const sine = Math.sin(rotation);
  const size = placement.size || 110;
  const width = size * Math.min(1, aspectRatio);
  const height = size * Math.min(1, 1 / aspectRatio);
  const horizontalSkew = Math.tan((placement.skewX || 0) * Math.PI / 180);
  const verticalSkew = Math.tan((placement.skewY || 0) * Math.PI / 180);

  const worldX = position.x - placement.x;
  const worldY = position.y - placement.y;
  const rotatedX = worldX * cosine + worldY * sine;
  const rotatedY = -worldX * sine + worldY * cosine;
  const determinant = 1 - horizontalSkew * verticalSkew;
  const localX = (rotatedX - horizontalSkew * rotatedY) / determinant;
  const localY = (-verticalSkew * rotatedX + rotatedY) / determinant;
  const x = Math.max(-0.25, Math.min(1.25, localX / width + 0.5));
  const y = Math.max(-0.25, Math.min(1.25, localY / height + 0.5));

  return { x, y };
}
