import { useState, useCallback, useMemo, useRef } from 'react';
import { cropImage, cropRectSize } from '../utils/cropImage';
import { downloadSegments } from '../utils/download';

const MAX_ZOOM = 4;
// Instagram renders feed images at 1080px wide; below that it upscales for us
const MIN_RECOMMENDED_WIDTH = 1080;

const RATIOS = [
  { id: 'square', label: 'Square', description: '1:1', value: 1, w: 24, h: 24 },
  { id: 'horizontal', label: 'Horizontal', description: '1.91:1', value: 1.91, w: 36, h: 19 },
  { id: 'vertical', label: 'Vertical', description: '4:5', value: 0.8, w: 20, h: 25 },
];

export default function RatioCrop() {
  const [images, setImages] = useState([]);
  const [positions, setPositions] = useState([]);
  const [zooms, setZooms] = useState([]);
  const [selectedRatio, setSelectedRatio] = useState(() => localStorage.getItem('ratio-crop-ratio') ?? 'vertical');
  const [editingIndex, setEditingIndex] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const posContainerRef = useRef(null);
  const posDragging = useRef(false);
  const [draftPos, setDraftPos] = useState(null);
  // Zoom is committed on release — recropping every image mid-drag is wasteful
  const [draftZoom, setDraftZoom] = useState(null);

  const ratio = RATIOS.find((r) => r.id === selectedRatio).value;

  const handleFiles = useCallback((files) => {
    const fileArray = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (!fileArray.length) return;

    const promises = fileArray.map(
      (file) =>
        new Promise((resolve) => {
          const img = new Image();
          const url = URL.createObjectURL(file);
          img.onload = () => resolve({ id: crypto.randomUUID(), img, url });
          img.src = url;
        })
    );

    Promise.all(promises).then((loaded) => {
      setImages((prev) => [...prev, ...loaded]);
      setPositions((prev) => [...prev, ...loaded.map(() => ({ x: 0.5, y: 0.5 }))]);
      setZooms((prev) => [...prev, ...loaded.map(() => 1)]);
    });
  }, []);

  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const onFileChange = useCallback(
    (e) => {
      handleFiles(e.target.files);
      e.target.value = '';
    },
    [handleFiles]
  );

  const removeImage = useCallback((index) => {
    setImages((prev) => {
      const item = prev[index];
      if (item?.url) URL.revokeObjectURL(item.url);
      return prev.filter((_, i) => i !== index);
    });
    setPositions((prev) => prev.filter((_, i) => i !== index));
    setZooms((prev) => prev.filter((_, i) => i !== index));
    setEditingIndex((prev) => {
      if (prev === null) return null;
      if (prev === index) return null;
      if (prev > index) return prev - 1;
      return prev;
    });
  }, []);

  const handleReset = useCallback(() => {
    setImages((prev) => { prev.forEach((item) => { if (item?.url) URL.revokeObjectURL(item.url); }); return []; });
    setPositions([]);
    setZooms([]);
    setEditingIndex(null);
    setDraftPos(null);
    setDraftZoom(null);
  }, []);

  // Cropped canvas previews — recomputed when any image, ratio, position or zoom changes
  const previews = useMemo(
    () => images.map((item, i) => cropImage(item.img, ratio, positions[i] || { x: 0.5, y: 0.5 }, zooms[i] ?? 1)),
    [images, ratio, positions, zooms]
  );

  const previewUrls = useMemo(
    () => previews.map((canvas) => canvas.toDataURL('image/jpeg', 0.7)),
    [previews]
  );

  // Photo numbers that would export below Instagram's rendering width
  const lowResNumbers = useMemo(
    () => previews.map((canvas, i) => (canvas.width < MIN_RECOMMENDED_WIDTH ? i + 1 : null)).filter(Boolean),
    [previews]
  );

  const handleDownload = useCallback(async () => {
    if (previews.length === 0) return;
    setDownloading(true);
    try {
      await downloadSegments(previews, 'ratio-crop');
    } finally {
      setDownloading(false);
    }
  }, [previews]);

  // Crop positioner drag handlers
  const calcFocalPoint = useCallback((clientX, clientY) => {
    const rect = posContainerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return { x, y };
  }, []);

  const onPosPointerDown = useCallback(
    (e) => {
      if (editingIndex === null || !posContainerRef.current) return;
      posDragging.current = true;
      posContainerRef.current.setPointerCapture(e.pointerId);
      setDraftPos(calcFocalPoint(e.clientX, e.clientY));
    },
    [editingIndex, calcFocalPoint]
  );

  const onPosPointerMove = useCallback(
    (e) => {
      if (!posDragging.current || editingIndex === null) return;
      setDraftPos(calcFocalPoint(e.clientX, e.clientY));
    },
    [editingIndex, calcFocalPoint]
  );

  const onPosPointerUp = useCallback(() => {
    if (!posDragging.current) return;
    posDragging.current = false;
    if (draftPos !== null && editingIndex !== null) {
      setPositions((prev) => {
        const next = [...prev];
        next[editingIndex] = draftPos;
        return next;
      });
      setDraftPos(null);
    }
  }, [draftPos, editingIndex]);

  // Zoom of the photo being edited — the draft value while its slider is held
  const editingZoom = editingIndex === null ? 1 : draftZoom ?? zooms[editingIndex] ?? 1;

  const commitZoom = useCallback((value) => {
    if (editingIndex === null) return;
    setZooms((prev) => {
      const next = [...prev];
      next[editingIndex] = value;
      return next;
    });
    setDraftZoom(null);
  }, [editingIndex]);

  // Compute crop overlay percentages for the inline crop editor
  const cropOverlay = useMemo(() => {
    if (editingIndex === null || !images[editingIndex]) return null;
    const img = images[editingIndex].img;
    const pos = draftPos || positions[editingIndex] || { x: 0.5, y: 0.5 };

    const { width, height } = cropRectSize(img.width, img.height, ratio, editingZoom);
    const cropWidthPct = (width / img.width) * 100;
    const cropHeightPct = (height / img.height) * 100;

    // An axis is only draggable when the crop leaves room to slide along it
    const canDragX = cropWidthPct < 99.9;
    const canDragY = cropHeightPct < 99.9;
    if (!canDragX && !canDragY) return { exact: true, outputWidth: width, outputHeight: height };

    return {
      canDragX,
      canDragY,
      cropWidthPct,
      cropHeightPct,
      cropLeftPct: (100 - cropWidthPct) * pos.x,
      cropTopPct: (100 - cropHeightPct) * pos.y,
      outputWidth: width,
      outputHeight: height,
    };
  }, [editingIndex, images, positions, draftPos, ratio, editingZoom]);

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Upload area */}
      <div
        onDrop={onDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => document.getElementById('ratio-file-input').click()}
        className="border-2 border-dashed border-white/20 hover:border-white/40 rounded-2xl p-10 text-center cursor-pointer transition-all bg-white/5 hover:bg-white/8"
      >
        <input
          id="ratio-file-input"
          type="file"
          accept="image/*"
          multiple
          onChange={onFileChange}
          className="hidden"
        />
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-pink-500 mb-4 shadow-lg shadow-indigo-500/25">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
        </div>
        <p className="text-base font-medium text-white/80">
          {images.length === 0 ? 'Drop photos here' : 'Drop more photos to add'}
        </p>
        <p className="text-sm mt-1 text-white/35">or click to browse — select multiple</p>
      </div>

      {/* Info sections — shown before upload */}
      {images.length === 0 && (
        <section className="mt-14 max-w-2xl mx-auto grid sm:grid-cols-2 gap-8">
          <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
            <h2 className="text-base font-semibold mb-4 text-white/90">How it works</h2>
            <ol className="space-y-3 text-sm text-white/60">
              <li className="flex gap-3">
                <span className="shrink-0 w-6 h-6 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-xs font-bold text-white">1</span>
                Upload one or more photos
              </li>
              <li className="flex gap-3">
                <span className="shrink-0 w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-xs font-bold text-white">2</span>
                Choose an Instagram ratio
              </li>
              <li className="flex gap-3">
                <span className="shrink-0 w-6 h-6 rounded-full bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center text-xs font-bold text-white">3</span>
                Click a photo to zoom and position its crop
              </li>
              <li className="flex gap-3">
                <span className="shrink-0 w-6 h-6 rounded-full bg-gradient-to-br from-rose-500 to-orange-500 flex items-center justify-center text-xs font-bold text-white">4</span>
                Download all cropped photos as a ZIP
              </li>
            </ol>
          </div>

          <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
            <h2 className="text-base font-semibold mb-4 text-white/90">Supported ratios</h2>
            <ul className="space-y-3 text-sm text-white/60">
              <li className="flex gap-3 items-start">
                <span className="shrink-0 mt-0.5 text-xs font-bold text-indigo-400 w-10">1:1</span>
                Square — works for feed posts and reels covers
              </li>
              <li className="flex gap-3 items-start">
                <span className="shrink-0 mt-0.5 text-xs font-bold text-purple-400 w-10">1.91:1</span>
                Horizontal — landscape format
              </li>
              <li className="flex gap-3 items-start">
                <span className="shrink-0 mt-0.5 text-xs font-bold text-pink-400 w-10">4:5</span>
                Vertical — portrait, recommended for feed
              </li>
            </ul>
          </div>
        </section>
      )}

      {/* Main UI — shown after upload */}
      {images.length > 0 && (
        <>
          {/* Ratio selector */}
          <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-4 border border-white/10">
            <p className="text-sm text-white/60 mb-3">Ratio — applies to all photos</p>
            <div className="flex gap-2">
              {RATIOS.map((r) => (
                <button
                  key={r.id}
                  onClick={() => { setSelectedRatio(r.id); localStorage.setItem('ratio-crop-ratio', r.id); }}
                  className={`flex-1 flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
                    selectedRatio === r.id
                      ? 'border-pink-500 bg-pink-500/10 text-white'
                      : 'border-white/10 text-white/50 hover:text-white/80 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-center h-8">
                    <div
                      className={`border-2 rounded transition-colors ${
                        selectedRatio === r.id ? 'border-pink-400' : 'border-white/30'
                      }`}
                      style={{ width: r.w, height: r.h }}
                    />
                  </div>
                  <span>{r.label}</span>
                  <span className="text-xs opacity-50">{r.description}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Image list + crop editor */}
          <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-4 border border-white/10">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white/70">
                {images.length} photo{images.length !== 1 ? 's' : ''} — click to adjust crop
              </h3>
              <button
                onClick={handleReset}
                className="text-xs text-white/30 hover:text-white/60 transition-colors cursor-pointer"
              >
                Clear all
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-2">
              {images.map((item, i) => (
                <div
                  key={item.id}
                  className="relative shrink-0 group cursor-pointer"
                  onClick={() => { setDraftPos(null); setDraftZoom(null); setEditingIndex(editingIndex === i ? null : i); }}
                >
                  <img
                    src={item.url}
                    alt={`Photo ${i + 1}`}
                    className={`h-20 w-auto rounded-lg border-2 object-cover transition-all ${
                      editingIndex === i
                        ? 'border-pink-500 ring-2 ring-pink-500/40'
                        : 'border-white/10'
                    }`}
                  />
                  <span className="absolute top-1 left-1 text-[10px] bg-black/60 rounded px-1 text-white/80">
                    {i + 1}
                  </span>
                  <div className="absolute top-1 right-1 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => { e.stopPropagation(); removeImage(i); }}
                      className="w-5 h-5 rounded bg-red-900/60 text-white/80 hover:bg-red-800/80 text-xs flex items-center justify-center cursor-pointer"
                    >
                      &times;
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Inline crop positioner */}
            {editingIndex !== null && images[editingIndex] && cropOverlay && (() => {
              const lowRes = cropOverlay.outputWidth < MIN_RECOMMENDED_WIDTH;

              const sizeLabel = (
                <span className={`text-xs tabular-nums ${lowRes ? 'text-amber-300/90' : 'text-white/40'}`}>
                  {cropOverlay.outputWidth}&times;{cropOverlay.outputHeight}px
                  {lowRes && ` — under ${MIN_RECOMMENDED_WIDTH}px, Instagram will upscale this`}
                </span>
              );

              const zoomSlider = (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-white/40 shrink-0">Zoom</span>
                  <input
                    type="range"
                    min={1}
                    max={MAX_ZOOM}
                    step={0.05}
                    value={editingZoom}
                    aria-label="Zoom"
                    onChange={(e) => setDraftZoom(Number(e.target.value))}
                    onPointerUp={(e) => commitZoom(Number(e.target.value))}
                    onKeyUp={(e) => commitZoom(Number(e.target.value))}
                    className="flex-1 cursor-pointer"
                  />
                  <span className="text-xs text-white/60 tabular-nums w-10 text-right shrink-0">
                    {editingZoom.toFixed(2)}&times;
                  </span>
                  {editingZoom > 1 && (
                    <button
                      onClick={() => commitZoom(1)}
                      className="text-xs text-white/40 hover:text-white/70 transition-colors cursor-pointer px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 shrink-0"
                    >
                      Reset
                    </button>
                  )}
                </div>
              );

              if (cropOverlay.exact) {
                return (
                  <div className="mt-4 space-y-3">
                    <div className="text-center py-1 space-x-2">
                      <span className="text-xs text-white/30">
                        Photo already matches the selected ratio — zoom in to crop it
                      </span>
                      {sizeLabel}
                    </div>
                    {zoomSlider}
                  </div>
                );
              }

              const {
                canDragX,
                canDragY,
                cropWidthPct,
                cropHeightPct,
                cropLeftPct,
                cropTopPct,
              } = cropOverlay;

              const dragHint = canDragX && canDragY
                ? 'Drag to set crop position'
                : canDragX
                  ? 'Drag left/right to set crop position'
                  : 'Drag up/down to set crop position';

              return (
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-white/40">
                      {dragHint} &middot; {sizeLabel}
                    </span>
                    <button
                      onClick={() => setEditingIndex(null)}
                      className="text-xs text-white/40 hover:text-white/70 transition-colors cursor-pointer px-2 py-0.5 rounded bg-white/5 hover:bg-white/10"
                    >
                      Done
                    </button>
                  </div>
                  <div
                    ref={posContainerRef}
                    className={`relative inline-block max-w-full overflow-hidden rounded-xl select-none ${
                      canDragX && canDragY
                        ? 'cursor-move'
                        : canDragX
                          ? 'cursor-ew-resize'
                          : 'cursor-ns-resize'
                    }`}
                    onPointerDown={onPosPointerDown}
                    onPointerMove={onPosPointerMove}
                    onPointerUp={onPosPointerUp}
                  >
                    <img
                      src={images[editingIndex].url}
                      alt="Adjust crop"
                      className="max-w-full h-auto block max-h-72"
                      draggable={false}
                    />
                    {/* Dim everything outside the crop — zero-size sides simply collapse */}
                    <div
                      className="absolute left-0 right-0 top-0 bg-black/50 pointer-events-none transition-all duration-75"
                      style={{ height: `${cropTopPct}%` }}
                    />
                    <div
                      className="absolute left-0 right-0 bottom-0 bg-black/50 pointer-events-none transition-all duration-75"
                      style={{ height: `${100 - cropTopPct - cropHeightPct}%` }}
                    />
                    <div
                      className="absolute left-0 bg-black/50 pointer-events-none transition-all duration-75"
                      style={{ top: `${cropTopPct}%`, height: `${cropHeightPct}%`, width: `${cropLeftPct}%` }}
                    />
                    <div
                      className="absolute right-0 bg-black/50 pointer-events-none transition-all duration-75"
                      style={{ top: `${cropTopPct}%`, height: `${cropHeightPct}%`, width: `${100 - cropLeftPct - cropWidthPct}%` }}
                    />
                    {/* Crop frame */}
                    <div
                      className="absolute border-2 border-white/50 rounded pointer-events-none transition-all duration-75"
                      style={{
                        left: `${cropLeftPct}%`,
                        top: `${cropTopPct}%`,
                        width: `${cropWidthPct}%`,
                        height: `${cropHeightPct}%`,
                      }}
                    />
                  </div>
                  {zoomSlider}
                </div>
              );
            })()}
          </div>

          {/* Download */}
          <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-5 border border-white/10 space-y-3">
            {lowResNumbers.length > 0 && (
              <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2.5">
                <svg
                  width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                  className="shrink-0 mt-0.5 text-amber-300"
                >
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <p className="text-xs text-amber-200/85 leading-relaxed">
                  {lowResNumbers.length === 1
                    ? `Photo ${lowResNumbers[0]} exports under ${MIN_RECOMMENDED_WIDTH}px wide`
                    : `Photos ${lowResNumbers.join(', ')} export under ${MIN_RECOMMENDED_WIDTH}px wide`}
                  {' '}— Instagram will upscale, which softens detail. Zoom out or use a larger original for the sharpest result.
                </p>
              </div>
            )}
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="w-full py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-indigo-500 to-pink-500 hover:from-indigo-400 hover:to-pink-400 transition-all disabled:opacity-50 cursor-pointer"
            >
              {downloading
                ? images.length === 1 ? 'Preparing JPEG...' : 'Creating ZIP...'
                : images.length === 1
                  ? 'Download cropped photo as JPEG'
                  : `Download ${images.length} cropped photos as ZIP`}
            </button>
          </div>

          {/* Preview grid */}
          {previewUrls.length > 0 && (
            <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-4 border border-white/10">
              <h3 className="text-sm font-semibold text-white/70 mb-3">Preview</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {previewUrls.map((url, i) => (
                  <div key={i} className="relative">
                    <img
                      src={url}
                      alt={`Cropped ${i + 1}`}
                      className="w-full rounded-lg border border-white/10"
                    />
                    <span className="absolute top-1.5 left-1.5 text-[10px] bg-black/60 rounded px-1.5 py-0.5 text-white/80">
                      {i + 1}
                    </span>
                    <span
                      className={`absolute bottom-1.5 right-1.5 text-[10px] rounded px-1.5 py-0.5 tabular-nums ${
                        previews[i].width < MIN_RECOMMENDED_WIDTH
                          ? 'bg-amber-500/25 text-amber-100'
                          : 'bg-black/60 text-white/60'
                      }`}
                    >
                      {previews[i].width}&times;{previews[i].height}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
