const VIDEO_BACKGROUND = /\.(?:mp4|m4v|webm|ogv)(?:$|[?#])/i;

export function staticBackgroundSource(scene) {
  const source = scene?.background?.src;
  if (source && !VIDEO_BACKGROUND.test(source)) return source;
  return scene?.thumb ?? scene?.thumbnail ?? null;
}

export function resolveTacticalBackground(scene, coordinates, viewport) {
  const src = staticBackgroundSource(scene);
  if (!src || !coordinates || !viewport) return null;
  const dimensions = coordinates.dimensions ?? {};
  const { sizeX, sizeY } = coordinates.bounds;
  const sceneWidth = Number(dimensions.sceneWidth ?? scene.width);
  const sceneHeight = Number(dimensions.sceneHeight ?? scene.height);
  const viewportWidth = viewport.visibleColumns * sizeX;
  const viewportHeight = viewport.visibleRows * sizeY;
  if (!(sceneWidth > 0 && sceneHeight > 0 && viewportWidth > 0 && viewportHeight > 0)) return null;
  return {
    src,
    widthPercent: (sceneWidth / viewportWidth) * 100,
    heightPercent: (sceneHeight / viewportHeight) * 100,
    leftPercent: -((viewport.columnStart * sizeX) / viewportWidth) * 100 || 0,
    topPercent: -((viewport.rowStart * sizeY) / viewportHeight) * 100 || 0
  };
}
