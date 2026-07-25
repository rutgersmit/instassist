import JSZip from 'jszip';
import { saveAs } from 'file-saver';

function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.85) {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });
}

export async function downloadSegments(segments, filename = 'carousel') {
  if (segments.length === 0) return;

  // A single image needs no archive — hand over the JPEG directly
  if (segments.length === 1) {
    const blob = await canvasToBlob(segments[0]);
    saveAs(blob, `${filename}.jpg`);
    return;
  }

  const zip = new JSZip();

  for (let i = 0; i < segments.length; i++) {
    const blob = await canvasToBlob(segments[i]);
    zip.file(`${filename}-${i + 1}.jpg`, blob);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  saveAs(content, `${filename}.zip`);
}
