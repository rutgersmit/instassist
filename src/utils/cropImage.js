/**
 * Largest rectangle of the target ratio that fits inside the image, scaled down
 * by `zoom`. Zoom 1 keeps as many pixels as the ratio allows; higher values
 * crop tighter, which is how the user zooms in.
 * @param {number} imgWidth
 * @param {number} imgHeight
 * @param {number} ratio - target width/height ratio (e.g. 1, 1.91, 0.8)
 * @param {number} zoom - >= 1
 * @returns {{ width: number, height: number }} source rectangle size in pixels
 */
export function cropRectSize(imgWidth, imgHeight, ratio, zoom = 1) {
  const imgRatio = imgWidth / imgHeight;
  const scale = Math.max(1, zoom);

  let width, height;
  if (imgRatio > ratio) {
    height = imgHeight;
    width = imgHeight * ratio;
  } else {
    width = imgWidth;
    height = imgWidth / ratio;
  }

  return {
    width: Math.max(1, Math.min(imgWidth, Math.round(width / scale))),
    height: Math.max(1, Math.min(imgHeight, Math.round(height / scale))),
  };
}

/**
 * Crops an image to the given aspect ratio using a focal point and zoom level.
 * @param {HTMLImageElement} img
 * @param {number} ratio - target width/height ratio (e.g. 1, 1.91, 0.8)
 * @param {{ x: number, y: number }} pos - focal point, both values in [0, 1]
 * @param {number} [zoom] - 1 fits the ratio, higher zooms in
 * @returns {HTMLCanvasElement}
 */
export function cropImage(img, ratio, pos, zoom = 1) {
  const { width: sw, height: sh } = cropRectSize(img.width, img.height, ratio, zoom);
  const sx = Math.round((img.width - sw) * pos.x);
  const sy = Math.round((img.height - sh) * pos.y);

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return canvas;
}
