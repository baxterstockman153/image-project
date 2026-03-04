'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import MeasurementCard from './MeasurementCard';
import UploadZone from './UploadZone';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Landmark {
  x: number; // normalised [0,1]
  y: number;
  z: number;
  visibility?: number;
}

interface Measurements {
  ankleY: number;
  kneeY: number;
  hipY: number;
  shoulderY: number;
  noseY: number;
  // arm segments
  leftArmPx: number;
  rightArmPx: number;
  // pixel height of body (ankle → nose)
  bodyHeightPx: number;
  // landmark visibilities (min of pair)
  kneeVis: number;
  hipVis: number;
  shoulderVis: number;
  ankleVis: number;
}

interface RealMeasurements {
  kneeHeight: number;
  hipHeight: number;
  shoulderHeight: number;
  armLength: number;
  kneeHeightPct: number;
  hipHeightPct: number;
  shoulderHeightPct: number;
  armLengthPct: number;
  kneeVis: number;
  hipVis: number;
  shoulderVis: number;
  ankleVis: number;
}

// MediaPipe landmark indices
const IDX = {
  NOSE: 0,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
};

// Accent colours per measurement card (Tailwind colour names)
const CARD_COLORS = {
  knee: 'sky',
  hip: 'emerald',
  shoulder: 'violet',
  arm: 'amber',
};

// Skeleton line colours
const SKELETON_COLOR = 'rgba(56,189,248,0.75)'; // sky-400 semi-transparent
const LANDMARK_COLOR = '#38bdf8'; // sky-400
const MEASUREMENT_LINE_COLOR = '#f59e0b'; // amber-400
const LOW_VIS_LANDMARK_COLOR = '#f97316'; // orange-400

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';

// ---------------------------------------------------------------------------
// Helper geometry
// ---------------------------------------------------------------------------

function avg2(a: number, b: number) {
  return (a + b) / 2;
}

function dist(ax: number, ay: number, bx: number, by: number) {
  return Math.hypot(bx - ax, by - ay);
}

function pxDist(lmA: Landmark, lmB: Landmark, w: number, h: number) {
  return dist(lmA.x * w, lmA.y * h, lmB.x * w, lmB.y * h);
}

// ---------------------------------------------------------------------------
// Canvas drawing
// ---------------------------------------------------------------------------

function drawResults(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  landmarks: Landmark[],
  measurements: Measurements
) {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  // Draw skeleton connections using PoseLandmarker.POSE_CONNECTIONS equivalent
  const CONNECTIONS: [number, number][] = [
    [0, 1], [0, 4], [1, 2], [2, 3], [3, 7], [4, 5], [5, 6], [6, 8],
    [9, 10], [11, 12], [11, 13], [13, 15], [15, 17], [15, 19], [15, 21],
    [17, 19], [12, 14], [14, 16], [16, 18], [16, 20], [16, 22], [18, 20],
    [11, 23], [12, 24], [23, 24], [23, 25], [24, 26], [25, 27], [26, 28],
    [27, 29], [28, 30], [29, 31], [30, 32], [27, 31], [28, 32],
  ];

  ctx.lineWidth = 2;
  ctx.strokeStyle = SKELETON_COLOR;
  for (const [a, b] of CONNECTIONS) {
    const lmA = landmarks[a];
    const lmB = landmarks[b];
    if (!lmA || !lmB) continue;
    const visThreshold = 0.3;
    if ((lmA.visibility ?? 1) < visThreshold || (lmB.visibility ?? 1) < visThreshold) continue;
    ctx.beginPath();
    ctx.moveTo(lmA.x * W, lmA.y * H);
    ctx.lineTo(lmB.x * W, lmB.y * H);
    ctx.stroke();
  }

  // Draw landmark dots
  for (let i = 0; i < landmarks.length; i++) {
    const lm = landmarks[i];
    const vis = lm.visibility ?? 1;
    if (vis < 0.3) continue;
    ctx.beginPath();
    ctx.arc(lm.x * W, lm.y * H, 4, 0, Math.PI * 2);
    ctx.fillStyle = vis < 0.6 ? LOW_VIS_LANDMARK_COLOR : LANDMARK_COLOR;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Draw measurement lines (vertical, on the right side of the image)
  const lineX = W * 0.85; // position lines at 85% of image width
  const floorY = measurements.ankleY * H;

  const segments: Array<{
    topY: number;
    label: string;
    color: string;
  }> = [
    { topY: measurements.kneeY * H, label: 'Knee', color: '#38bdf8' },
    { topY: measurements.hipY * H, label: 'Hip', color: '#34d399' },
    { topY: measurements.shoulderY * H, label: 'Shoulder', color: '#a78bfa' },
    { topY: measurements.noseY * H, label: 'Head', color: '#fb923c' },
  ];

  for (const seg of segments) {
    ctx.save();
    ctx.strokeStyle = MEASUREMENT_LINE_COLOR;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);

    // Vertical line from floor to this landmark
    ctx.beginPath();
    ctx.moveTo(lineX, floorY);
    ctx.lineTo(lineX, seg.topY);
    ctx.stroke();

    // Tick at top
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(lineX - 5, seg.topY);
    ctx.lineTo(lineX + 5, seg.topY);
    ctx.strokeStyle = seg.color;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Label
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillStyle = seg.color;
    ctx.textAlign = 'right';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 3;
    ctx.fillText(seg.label, lineX - 8, seg.topY + 4);

    ctx.restore();
  }

  // Floor tick
  ctx.save();
  ctx.strokeStyle = MEASUREMENT_LINE_COLOR;
  ctx.lineWidth = 2;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(lineX - 8, floorY);
  ctx.lineTo(lineX + 8, floorY);
  ctx.stroke();

  ctx.font = 'bold 11px Inter, sans-serif';
  ctx.fillStyle = MEASUREMENT_LINE_COLOR;
  ctx.textAlign = 'right';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 3;
  ctx.fillText('Floor', lineX - 10, floorY + 4);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

type AppState = 'idle' | 'loading-model' | 'detecting' | 'done' | 'error';

export default function BodyEstimator() {
  const [appState, setAppState] = useState<AppState>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [realMeasurements, setRealMeasurements] = useState<RealMeasurements | null>(null);
  const [userHeight, setUserHeight] = useState<number>(170);
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');
  const [bodyDetected, setBodyDetected] = useState(true);
  const [hasResult, setHasResult] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const poseLandmarkerRef = useRef<unknown>(null);
  const rawMeasurementsRef = useRef<Measurements | null>(null);
  const landmarksRef = useRef<Landmark[] | null>(null);

  // -----------------------------------------------------------------------
  // Load MediaPipe model once on mount
  // -----------------------------------------------------------------------
  const initMediaPipe = useCallback(async () => {
    if (poseLandmarkerRef.current) return; // already loaded

    setAppState('loading-model');
    try {
      // Dynamic import to ensure browser-only execution
      const vision = await import('@mediapipe/tasks-vision');
      const { PoseLandmarker, FilesetResolver } = vision;

      const filesetResolver = await FilesetResolver.forVisionTasks(WASM_CDN);

      const landmarker = await PoseLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
          delegate: 'GPU',
        },
        runningMode: 'IMAGE',
        numPoses: 1,
      });

      poseLandmarkerRef.current = landmarker;
      setAppState('idle');
    } catch (e) {
      console.error('MediaPipe init error:', e);
      setErrorMsg('Failed to load MediaPipe model. Check your connection and try again.');
      setAppState('error');
    }
  }, []);

  useEffect(() => {
    initMediaPipe();
    return () => {
      // Cleanup
      if (poseLandmarkerRef.current) {
        try {
          (poseLandmarkerRef.current as { close: () => void }).close();
        } catch (_) {}
      }
    };
  }, [initMediaPipe]);

  // -----------------------------------------------------------------------
  // Recalculate real measurements when user changes height or unit
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (!rawMeasurementsRef.current || !hasResult) return;
    const rm = computeRealMeasurements(rawMeasurementsRef.current, userHeight, unit);
    setRealMeasurements(rm);
  }, [userHeight, unit, hasResult]);

  // -----------------------------------------------------------------------
  // Handle file upload
  // -----------------------------------------------------------------------
  const handleFileSelected = useCallback(
    async (file: File) => {
      // Reset state
      setErrorMsg(null);
      setHasResult(false);
      setRealMeasurements(null);
      setBodyDetected(true);
      rawMeasurementsRef.current = null;
      landmarksRef.current = null;

      const url = URL.createObjectURL(file);
      setImageUrl(url);

      // Ensure model loaded
      if (!poseLandmarkerRef.current) {
        await initMediaPipe();
      }

      if (!poseLandmarkerRef.current) {
        setErrorMsg('Model failed to load. Please refresh the page and try again.');
        setAppState('error');
        return;
      }

      setAppState('detecting');

      // Load image element for detection
      const img = new Image();
      img.onload = async () => {
        try {
          const landmarker = poseLandmarkerRef.current as {
            detect: (img: HTMLImageElement) => { landmarks: Landmark[][] };
          };
          const result = landmarker.detect(img);

          if (!result.landmarks || result.landmarks.length === 0) {
            setBodyDetected(false);
            setAppState('done');
            drawImageOnCanvas(img);
            setHasResult(true);
            return;
          }

          const lms = result.landmarks[0] as Landmark[];
          landmarksRef.current = lms;

          // Check ankle visibility (required as floor reference)
          const ankleVis = Math.min(
            lms[IDX.LEFT_ANKLE]?.visibility ?? 0,
            lms[IDX.RIGHT_ANKLE]?.visibility ?? 0
          );
          if (ankleVis < 0.3) {
            setBodyDetected(false);
          }

          // Compute pixel measurements
          const W = img.naturalWidth;
          const H = img.naturalHeight;

          const ankleY = avg2(lms[IDX.LEFT_ANKLE].y, lms[IDX.RIGHT_ANKLE].y);
          const kneeY = avg2(lms[IDX.LEFT_KNEE].y, lms[IDX.RIGHT_KNEE].y);
          const hipY = avg2(lms[IDX.LEFT_HIP].y, lms[IDX.RIGHT_HIP].y);
          const shoulderY = avg2(lms[IDX.LEFT_SHOULDER].y, lms[IDX.RIGHT_SHOULDER].y);
          const noseY = lms[IDX.NOSE].y;

          // Arm length: sum of segments for each arm, then average
          const leftArm =
            pxDist(lms[IDX.LEFT_SHOULDER], lms[IDX.LEFT_ELBOW], W, H) +
            pxDist(lms[IDX.LEFT_ELBOW], lms[IDX.LEFT_WRIST], W, H);
          const rightArm =
            pxDist(lms[IDX.RIGHT_SHOULDER], lms[IDX.RIGHT_ELBOW], W, H) +
            pxDist(lms[IDX.RIGHT_ELBOW], lms[IDX.RIGHT_WRIST], W, H);

          const meas: Measurements = {
            ankleY,
            kneeY,
            hipY,
            shoulderY,
            noseY,
            leftArmPx: leftArm,
            rightArmPx: rightArm,
            bodyHeightPx: Math.abs((ankleY - noseY) * H),
            kneeVis: Math.min(
              lms[IDX.LEFT_KNEE]?.visibility ?? 1,
              lms[IDX.RIGHT_KNEE]?.visibility ?? 1
            ),
            hipVis: Math.min(
              lms[IDX.LEFT_HIP]?.visibility ?? 1,
              lms[IDX.RIGHT_HIP]?.visibility ?? 1
            ),
            shoulderVis: Math.min(
              lms[IDX.LEFT_SHOULDER]?.visibility ?? 1,
              lms[IDX.RIGHT_SHOULDER]?.visibility ?? 1
            ),
            ankleVis,
          };

          rawMeasurementsRef.current = meas;

          // Draw onto canvas
          drawImageOnCanvas(img);
          if (canvasRef.current) {
            drawResults(canvasRef.current, img, lms, meas);
          }

          const rm = computeRealMeasurements(meas, userHeight, unit);
          setRealMeasurements(rm);
          setHasResult(true);
          setAppState('done');
        } catch (e) {
          console.error('Detection error:', e);
          setErrorMsg('Pose detection failed. Try a different photo.');
          setAppState('error');
        }
      };
      img.onerror = () => {
        setErrorMsg('Failed to load image. The file may be corrupted.');
        setAppState('error');
      };
      img.src = url;
    },
    [initMediaPipe, userHeight, unit]
  );

  // Draw image onto canvas (sizing canvas to image dimensions)
  const drawImageOnCanvas = (img: HTMLImageElement) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
  };

  // -----------------------------------------------------------------------
  // Convert height input to the other unit when toggling
  // -----------------------------------------------------------------------
  const handleUnitToggle = () => {
    if (unit === 'cm') {
      setUnit('in');
      setUserHeight(parseFloat((userHeight / 2.54).toFixed(1)));
    } else {
      setUnit('cm');
      setUserHeight(parseFloat((userHeight * 2.54).toFixed(1)));
    }
  };

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------

  const isProcessing = appState === 'loading-model' || appState === 'detecting';

  return (
    <div className="space-y-8">
      {/* Upload + Height input row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upload zone — 2/3 width on large screens */}
        <div className="lg:col-span-2">
          <UploadZone onFileSelected={handleFileSelected} disabled={isProcessing} />
        </div>

        {/* Height input card */}
        <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-white font-semibold text-sm mb-1">Your Real Height</h3>
            <p className="text-slate-400 text-xs mb-4 leading-relaxed">
              Enter your actual height to convert pixel ratios into real-world measurements.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="number"
                min={unit === 'cm' ? 100 : 40}
                max={unit === 'cm' ? 250 : 100}
                step={0.1}
                value={userHeight}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (!isNaN(v) && v > 0) setUserHeight(v);
                }}
                className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors"
              />
              <button
                onClick={handleUnitToggle}
                className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white text-sm font-medium transition-colors min-w-[48px]"
              >
                {unit}
              </button>
            </div>

            {/* Visual height indicator */}
            <div className="flex items-center gap-2 text-slate-500 text-xs">
              <div className="h-px flex-1 bg-slate-700" />
              <span>
                ≈{' '}
                {unit === 'cm'
                  ? `${(userHeight / 30.48).toFixed(1)} ft`
                  : `${(userHeight * 2.54).toFixed(0)} cm`}
              </span>
              <div className="h-px flex-1 bg-slate-700" />
            </div>
          </div>
        </div>
      </div>

      {/* Loading states */}
      {appState === 'loading-model' && (
        <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-8 flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-4 border-sky-500/20 border-t-sky-500 animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-3 h-3 rounded-full bg-sky-500 animate-pulse" />
            </div>
          </div>
          <div className="text-center">
            <p className="text-white font-medium">Loading MediaPipe Model</p>
            <p className="text-slate-400 text-sm mt-1">
              Downloading pose detection model from CDN…
            </p>
          </div>
          <div className="w-48 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full bg-sky-500 animate-pulse w-2/3" />
          </div>
        </div>
      )}

      {appState === 'detecting' && (
        <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-8 flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-4 border-violet-500/20 border-t-violet-500 animate-spin" />
          </div>
          <div className="text-center">
            <p className="text-white font-medium">Analyzing Pose</p>
            <p className="text-slate-400 text-sm mt-1">
              Detecting landmarks and calculating measurements…
            </p>
          </div>
        </div>
      )}

      {/* Error state */}
      {appState === 'error' && errorMsg && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5 flex gap-3">
          <svg
            className="w-5 h-5 text-red-400 shrink-0 mt-0.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
            />
          </svg>
          <div>
            <p className="text-red-400 font-medium text-sm">{errorMsg}</p>
            <button
              onClick={() => {
                setAppState('idle');
                setErrorMsg(null);
                setImageUrl(null);
              }}
              className="mt-2 text-xs text-red-300/70 hover:text-red-300 underline underline-offset-2 transition-colors"
            >
              Start over
            </button>
          </div>
        </div>
      )}

      {/* Body not detected warning */}
      {appState === 'done' && !bodyDetected && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 flex gap-3">
          <svg
            className="w-5 h-5 text-amber-400 shrink-0 mt-0.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
            />
          </svg>
          <div>
            <p className="text-amber-400 font-medium text-sm">Full body not detected</p>
            <p className="text-amber-200/70 text-xs mt-1">
              The ankles or feet could not be found in the image. Measurements require the full
              body to be visible from head to toe. Please try a different photo with the full
              body clearly in frame.
            </p>
          </div>
        </div>
      )}

      {/* Results */}
      {appState === 'done' && hasResult && (
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
          {/* Canvas — image with overlay */}
          <div className="xl:col-span-3">
            <div className="rounded-2xl overflow-hidden border border-slate-700/60 bg-slate-900/60">
              <div className="px-4 py-3 border-b border-slate-700/60 flex items-center justify-between">
                <span className="text-white font-medium text-sm">Pose Analysis</span>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <span className="inline-block w-3 h-0.5 bg-sky-400" />
                    Skeleton
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="inline-block w-3 h-0.5 bg-amber-400" />
                    Measurements
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="inline-block w-2 h-2 rounded-full bg-orange-400" />
                    Low confidence
                  </span>
                </div>
              </div>
              <div className="relative w-full">
                {/* Hidden reference image */}
                <img
                  ref={imgRef}
                  src={imageUrl!}
                  alt="Uploaded"
                  className="hidden"
                />
                {/* Canvas shows the image + overlay */}
                <canvas
                  ref={canvasRef}
                  className="w-full h-auto block"
                  style={{ maxHeight: '600px', objectFit: 'contain' }}
                />
              </div>
            </div>
          </div>

          {/* Measurement cards */}
          <div className="xl:col-span-2 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="text-white font-semibold">Measurements</h3>
              <button
                onClick={handleUnitToggle}
                className="text-xs text-sky-400 hover:text-sky-300 border border-sky-500/30 px-2.5 py-1 rounded-lg transition-colors"
              >
                Show in {unit === 'cm' ? 'inches' : 'cm'}
              </button>
            </div>

            {realMeasurements ? (
              <>
                <MeasurementCard
                  label="Knee Height"
                  color={CARD_COLORS.knee}
                  icon={
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18M3 12h18" />
                    </svg>
                  }
                  valueReal={realMeasurements.kneeHeight}
                  unit={unit}
                  percentage={realMeasurements.kneeHeightPct}
                  lowConfidence={realMeasurements.kneeVis < 0.6}
                />
                <MeasurementCard
                  label="Hip Height"
                  color={CARD_COLORS.hip}
                  icon={
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5M12 3.75v16.5" />
                    </svg>
                  }
                  valueReal={realMeasurements.hipHeight}
                  unit={unit}
                  percentage={realMeasurements.hipHeightPct}
                  lowConfidence={realMeasurements.hipVis < 0.6}
                />
                <MeasurementCard
                  label="Shoulder Height"
                  color={CARD_COLORS.shoulder}
                  icon={
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                    </svg>
                  }
                  valueReal={realMeasurements.shoulderHeight}
                  unit={unit}
                  percentage={realMeasurements.shoulderHeightPct}
                  lowConfidence={realMeasurements.shoulderVis < 0.6}
                />
                <MeasurementCard
                  label="Arm Length"
                  color={CARD_COLORS.arm}
                  icon={
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 8.25L21 12m0 0l-3.75 3.75M21 12H3" />
                    </svg>
                  }
                  valueReal={realMeasurements.armLength}
                  unit={unit}
                  percentage={realMeasurements.armLengthPct}
                  lowConfidence={false}
                />

                {/* Ankle visibility warning */}
                {realMeasurements.ankleVis < 0.6 && (
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-300/80 flex gap-2">
                    <svg className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                    </svg>
                    Ankle landmarks have low confidence. Height measurements may be less accurate.
                  </div>
                )}

                {/* Disclaimer */}
                <p className="text-slate-600 text-xs leading-relaxed mt-1">
                  Measurements are estimates based on pose landmark ratios and your entered
                  height. Accuracy depends on photo quality and body pose.
                </p>
              </>
            ) : (
              <div className="rounded-xl border border-slate-700/40 bg-slate-900/40 p-6 text-center text-slate-500 text-sm">
                No measurements available. The pose may not have been detected.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Try another photo button */}
      {appState === 'done' && (
        <div className="flex justify-center">
          <button
            onClick={() => {
              setAppState('idle');
              setImageUrl(null);
              setHasResult(false);
              setRealMeasurements(null);
              setBodyDetected(true);
              rawMeasurementsRef.current = null;
              landmarksRef.current = null;
            }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-sm font-medium transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
            Try another photo
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pure computation — convert pixel ratios to real measurements
// ---------------------------------------------------------------------------

function computeRealMeasurements(
  m: Measurements,
  userHeight: number,
  unit: 'cm' | 'in'
): RealMeasurements {
  // The body height in pixels = distance from ankle (floor) to nose (head top)
  // Positive = upward so ankleY > noseY in normalised coordinates
  const bodyHeightPx = m.bodyHeightPx; // already absolute pixels

  // Heights are distance from ankle (floor reference) going up
  // In normalised coords, larger y = lower in image, so floor - landmark gives upward dist
  const kneePx = Math.abs(m.ankleY - m.kneeY) * (bodyHeightPx / Math.abs(m.ankleY - m.noseY));
  const hipPx = Math.abs(m.ankleY - m.hipY) * (bodyHeightPx / Math.abs(m.ankleY - m.noseY));
  const shoulderPx = Math.abs(m.ankleY - m.shoulderY) * (bodyHeightPx / Math.abs(m.ankleY - m.noseY));

  // Arm length: average of left and right arm, already in absolute pixels
  const armPx = (m.leftArmPx + m.rightArmPx) / 2;

  // Pixel-to-unit scale factor
  // bodyHeightPx corresponds to userHeight (in chosen unit)
  const scale = userHeight / bodyHeightPx;

  // Convert to real units
  const kneeHeight = parseFloat((kneePx * scale).toFixed(1));
  const hipHeight = parseFloat((hipPx * scale).toFixed(1));
  const shoulderHeight = parseFloat((shoulderPx * scale).toFixed(1));
  const armLength = parseFloat((armPx * scale).toFixed(1));

  // Percentages of total body height
  const kneeHeightPct = parseFloat(((kneePx / bodyHeightPx) * 100).toFixed(1));
  const hipHeightPct = parseFloat(((hipPx / bodyHeightPx) * 100).toFixed(1));
  const shoulderHeightPct = parseFloat(((shoulderPx / bodyHeightPx) * 100).toFixed(1));
  const armLengthPct = parseFloat(((armPx / bodyHeightPx) * 100).toFixed(1));

  return {
    kneeHeight,
    hipHeight,
    shoulderHeight,
    armLength,
    kneeHeightPct,
    hipHeightPct,
    shoulderHeightPct,
    armLengthPct,
    kneeVis: m.kneeVis,
    hipVis: m.hipVis,
    shoulderVis: m.shoulderVis,
    ankleVis: m.ankleVis,
  };
}
