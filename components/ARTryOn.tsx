'use client';

import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    Camera: any;
    Pose: any;
    FaceMesh: any;
  }
}

type Props = {
  shade: string;
  category: 'lips' | 'eyes' | 'cheeks' | 'foundation' | 'clothing';
  clothingItem: string;
};

export default function ARTryOn({ shade, category, clothingItem }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [ready, setReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');

  const faceMeshRef = useRef<any>(null);
  const poseRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const animationRef = useRef<number>(0);

  const currentShadeRef = useRef(shade);
  const targetShadeRef = useRef(shade);
  const shadeTransitionProgress = useRef(0);
  const currentCategoryRef = useRef<Props['category']>(category);

  // latest pose landmarks for clothing
  const poseLandmarksRef = useRef<Array<{ x: number; y: number; z?: number }> | null>(null);

  useEffect(() => {
    const loadScripts = async () => {
      try {
        setIsLoading(true);
        setError('');

        const urls = [
          'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js',
          'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js',
          'https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js',
        ];

        await Promise.all(
          urls.map(
            (src) =>
              new Promise<void>((resolve, reject) => {
                if (document.querySelector(`script[src="${src}"]`)) return resolve();
                const s = document.createElement('script');
                s.src = src;
                s.async = true;
                s.onload = () => resolve();
                s.onerror = () => reject(new Error(`Failed to load ${src}`));
                document.body.appendChild(s);
              }),
          ),
        );

        // FaceMesh
        if (window.FaceMesh && !faceMeshRef.current) {
          faceMeshRef.current = new window.FaceMesh({
            locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
          });
          faceMeshRef.current.setOptions({
            maxNumFaces: 1,
            refineLandmarks: true,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });
          faceMeshRef.current.onResults(onFaceResults);
        }

        // Pose
        if (window.Pose && !poseRef.current) {
          poseRef.current = new window.Pose({
            locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`,
          });
          poseRef.current.setOptions({
            modelComplexity: 1,
            smoothLandmarks: true,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });
          poseRef.current.onResults((poseResults: any) => {
            poseLandmarksRef.current = poseResults.poseLandmarks || null;
          });
        }

        setIsLoading(false);
      } catch (e: any) {
        console.error(e);
        setError(e?.message || 'Failed to load AR libraries');
        setIsLoading(false);
      }
    };

    loadScripts();

    return () => {
      try {
        if (cameraRef.current) cameraRef.current.stop();
      } catch {}
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, []);

  useEffect(() => {
    if (ready) {
      targetShadeRef.current = shade;
      shadeTransitionProgress.current = 0;
      currentCategoryRef.current = category;
    }
  }, [shade, category, ready]);

  async function startAR() {
    try {
      setError('');
      setIsLoading(true);

      if (!faceMeshRef.current || !poseRef.current) {
        setError('AR libraries not loaded yet. Please wait a moment.');
        setIsLoading(false);
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;

        await new Promise<void>((resolve, reject) => {
          if (!videoRef.current) return reject(new Error('Video element not found'));
          videoRef.current.onloadedmetadata = () => resolve();
          videoRef.current.onerror = () => reject(new Error('Video loading error'));
          setTimeout(() => reject(new Error('Video loading timeout')), 8000);
        });

        await videoRef.current.play();
      }

      // send frames to both detectors
      cameraRef.current = new window.Camera(videoRef.current!, {
        onFrame: async () => {
          const v = videoRef.current!;
          if (faceMeshRef.current) await faceMeshRef.current.send({ image: v });
          if (poseRef.current) await poseRef.current.send({ image: v });
        },
        width: 640,
        height: 480,
      });

      await cameraRef.current.start();

      setReady(true);
      setIsLoading(false);
      animateShadeTransition();
    } catch (e: any) {
      console.error(e);
      setError(e?.message || 'Unable to start camera/AR.');
      setIsLoading(false);
    }
  }

  function animateShadeTransition() {
    if (shadeTransitionProgress.current < 1) {
      shadeTransitionProgress.current = Math.min(shadeTransitionProgress.current + 0.05, 1);
      if (currentShadeRef.current !== targetShadeRef.current) {
        const a = hexToRgb(currentShadeRef.current);
        const b = hexToRgb(targetShadeRef.current);
        if (a && b) {
          const r = Math.round(a.r + (b.r - a.r) * shadeTransitionProgress.current);
          const g = Math.round(a.g + (b.g - a.g) * shadeTransitionProgress.current);
          const bb = Math.round(a.b + (b.b - a.b) * shadeTransitionProgress.current);
          currentShadeRef.current = rgbToHex(r, g, bb);
        }
      }
    } else if (currentShadeRef.current !== targetShadeRef.current) {
      currentShadeRef.current = targetShadeRef.current;
    }
    animationRef.current = requestAnimationFrame(animateShadeTransition);
  }

  // --- MAIN DRAW CALLBACK (called by FaceMesh onResults) ---
  function onFaceResults(results: any) {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // ensure canvas size matches video
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // draw video frame
    if (results.image) ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);

    const faces = results.multiFaceLandmarks || [];
    const shadeNow = currentShadeRef.current;

    if (faces.length > 0) {
      const lm = faces[0] as Array<{ x: number; y: number; z?: number }>;

      switch (currentCategoryRef.current) {
        case 'lips':
          applyLipMakeup(ctx, lm, shadeNow);
          break;
        case 'eyes':
          applyEyelinerRealistic(ctx, lm, shadeNow);
          break;
        case 'cheeks':
          applyBlushCorrect(ctx, lm, shadeNow);
          break;
        case 'foundation':
          applyfoundationTintClipped(ctx, lm, shadeNow);
          break;
        case 'clothing': {
          const pose = poseLandmarksRef.current;
          if (pose) applyClothingOverlay(ctx, clothingItem, pose);
          break;
        }
        default:
          break;
      }
    } else {
      // when face not present, still try to draw clothing from pose-only
      if (currentCategoryRef.current === 'clothing') {
        const pose = poseLandmarksRef.current;
        if (pose) applyClothingOverlay(ctx, clothingItem, pose);
      }
    }

    ctx.restore();
  }

  // ---------- EFFECT IMPLEMENTATIONS ----------

  // LIPS (same as before, unchanged)
  function applyLipMakeup(ctx: CanvasRenderingContext2D, lm: any[], shadeHex: string) {
    const lipOuter = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
    const lipInner = [78,95,88,178,87,14,317,402,318,324,308,191,80,81,82,13,312,311,310,415];
    const rgb = hexToRgb(shadeHex); if (!rgb) return;
    const toXY = (i:number)=>{ const p=lm[i]; return [p.x*ctx.canvas.width,p.y*ctx.canvas.height] as const; };

    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},1)`;

    ctx.beginPath();
    let [x0,y0] = toXY(lipOuter[0]); ctx.moveTo(x0,y0);
    for (let i=1;i<lipOuter.length;i++){ const [x,y]=toXY(lipOuter[i]); ctx.lineTo(x,y); }
    ctx.closePath(); ctx.fill();

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    [x0,y0] = toXY(lipInner[0]); ctx.moveTo(x0,y0);
    for (let i=1;i<lipInner.length;i++){ const [x,y]=toXY(lipInner[i]); ctx.lineTo(x,y); }
    ctx.closePath(); ctx.fill();

    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  // REALISTIC EYELINER: two-pass stroke with smoothing
  function applyEyelinerRealistic(ctx: CanvasRenderingContext2D, lm: any[], shadeHex: string) {
    const rgb = hexToRgb(shadeHex); if (!rgb) return;
    const leftUpper = [33, 7, 163, 144, 145, 153, 154, 155, 133];
    const rightUpper = [362, 382, 381, 380, 374, 373, 390, 249, 263];

    const toXY = (i:number)=>{ const p=lm[i]; return [p.x*ctx.canvas.width,p.y*ctx.canvas.height] as const; };

    // helper to draw a smooth path using quadratic smoothing
    const drawSmooth = (points:number[]) => {
      if (points.length < 2) return;
      const pts = points.map(i => toXY(i));
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i=1;i<pts.length-1;i++){
        const xc = (pts[i][0] + pts[i+1][0]) / 2;
        const yc = (pts[i][1] + pts[i+1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], xc, yc);
      }
      // final line
      const last = pts[pts.length-1];
      ctx.lineTo(last[0], last[1]);
    };

    ctx.save();

    // base thicker smudgy line
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.55)`;
    ctx.lineWidth = Math.max(3, ctx.canvas.width * 0.007); // scale
    drawSmooth(leftUpper);
    ctx.stroke();
    ctx.beginPath();
    drawSmooth(rightUpper);
    ctx.stroke();

    // thin crisp top-line
    ctx.strokeStyle = `rgba(10,10,10,0.95)`; // near-black top edge
    ctx.lineWidth = Math.max(1.2, ctx.canvas.width * 0.0035);
    drawSmooth(leftUpper);
    ctx.stroke();
    ctx.beginPath();
    drawSmooth(rightUpper);
    ctx.stroke();

    // subtle wing extensions (directional based on endpoints)
    try {
      const [lx, ly] = toXY(leftUpper[0]);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - ctx.canvas.width*0.02, ly - ctx.canvas.height*0.01);
      ctx.stroke();

      const [rx, ry] = toXY(rightUpper[rightUpper.length-1]);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + ctx.canvas.width*0.02, ry - ctx.canvas.height*0.01);
      ctx.stroke();
    } catch {}

    ctx.restore();
  }

  // BLUSH: compute cheek center from multiple nearby landmarks (averaging)
  function applyBlushCorrect(ctx: CanvasRenderingContext2D, lm: any[], shadeHex: string) {
    // sets of landmarks to average for cheeks (face mesh indexes)
    const leftCheekIdx = [234, 93, 132, 58, 172];   // left cheek cluster
    const rightCheekIdx = [454, 323, 361, 288, 397]; // right cheek cluster

    const rgb = hexToRgb(shadeHex); if (!rgb) return;
    const toXY = (i:number)=>{ const p=lm[i]; return [p.x*ctx.canvas.width,p.y*ctx.canvas.height] as const; };

    const avgPoint = (indices:number[]) => {
      let sx=0, sy=0;
      indices.forEach(i => { const [x,y] = toXY(i); sx += x; sy += y; });
      return [sx/indices.length, sy/indices.length] as const;
    };

    const left = avgPoint(leftCheekIdx);
    const right = avgPoint(rightCheekIdx);

    // radius scales to face size (distance between eyes)
    const eyeLeft = toXY(33);
    const eyeRight = toXY(263);
    const faceWidth = Math.hypot(eyeRight[0]-eyeLeft[0], eyeRight[1]-eyeLeft[1]);
    const radius = Math.max(18, Math.min(60, faceWidth * 0.25));

    ctx.save();
    ctx.globalCompositeOperation = 'multiply';

    // left gradient
    const lg = ctx.createRadialGradient(left[0], left[1], 0, left[0], left[1], radius);
    lg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0.45)`);
    lg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(left[0], left[1], radius, 0, Math.PI*2);
    ctx.fill();

    // right gradient
    const rg = ctx.createRadialGradient(right[0], right[1], 0, right[0], right[1], radius);
    rg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0.45)`);
    rg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(right[0], right[1], radius, 0, Math.PI*2);
    ctx.fill();

    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  // foundation: clip to foundation polygon (from landmarks) then draw a tint only inside clip
  function applyfoundationTintClipped(ctx: CanvasRenderingContext2D, lm: any[], shadeHex: string) {
    // foundationline/foundation outline indices (approx)
    const foundationOutline = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];

    const rgb = hexToRgb(shadeHex); if (!rgb) return;
    const toXY = (i:number)=>{ const p=lm[i]; return [p.x*ctx.canvas.width,p.y*ctx.canvas.height] as const; };

    // Build polygon path
    ctx.save();

    ctx.beginPath();
    try {
      const [sx, sy] = toXY(foundationOutline[0]);
      ctx.moveTo(sx, sy);
      for (let i=1;i<foundationOutline.length;i++){
        const [x,y] = toXY(foundationOutline[i]);
        ctx.lineTo(x,y);
      }
      ctx.closePath();

      // clip to foundation polygon so painting can't leak onto face
      ctx.clip();

      // tint inside clip: use a subtle multiply overlay so foundation texture underneath shows
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.55)`;
      ctx.fillRect(0,0,ctx.canvas.width, ctx.canvas.height);

      // Light texture strokes inside clip (foundation strands)
      ctx.globalCompositeOperation = 'overlay';
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = Math.max(0.5, ctx.canvas.width * 0.0012);
      for (let i=0;i<18;i++){
        const idx = foundationOutline[Math.floor(Math.random()*foundationOutline.length)];
        const [x,y] = toXY(idx);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (Math.random()*20-10), y - (20 + Math.random()*30));
        ctx.stroke();
      }

      // restore to normal
      ctx.globalCompositeOperation = 'source-over';
    } catch (e) {
      // if any landmark missing, don't crash — fallback to no foundation tint
      console.warn('foundation tint fail', e);
    } finally {
      ctx.restore();
    }
  }

  // CLOTHING overlay from pose landmarks — draw an overlay on top (non-destructive)
  function applyClothingOverlay(ctx: CanvasRenderingContext2D, clothingId: string, poseLm: any[]) {
    // BlazePose indices: left/right shoulder and hips
    const SHOULDER_L = 11, SHOULDER_R = 12, HIP_L = 23, HIP_R = 24;
    const toXY = (i:number)=>{ const p=poseLm[i]; return [p.x*ctx.canvas.width,p.y*ctx.canvas.height] as const; };

    let clothingColor = '#6A89CC';
    switch (clothingId) {
      case 'dress1': clothingColor = '#FF6B6B'; break;
      case 'dress2': clothingColor = '#4ECDC4'; break;
      case 'top1': clothingColor = '#45B7D1'; break;
      case 'top2': clothingColor = '#F9A826'; break;
      case 'jacket1': clothingColor = '#6A89CC'; break;
      case 'jacket2': clothingColor = '#1E272E'; break;
      default: clothingColor = '#6A89CC';
    }

    const rgb = hexToRgb(clothingColor); if (!rgb) return;

    try {
      const [slX, slY] = toXY(SHOULDER_L);
      const [srX, srY] = toXY(SHOULDER_R);
      const [hlX, hlY] = toXY(HIP_L);
      const [hrX, hrY] = toXY(HIP_R);

      ctx.save();

      // draw the garment as a semi-transparent overlay on top (non-destructive)
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.7)`;
      ctx.beginPath();

      if (clothingId.includes('dress')) {
        ctx.moveTo(slX, slY);
        ctx.lineTo(srX, srY);
        ctx.lineTo(hrX, hrY + Math.max(80, ctx.canvas.height * 0.22));
        ctx.lineTo(hlX, hlY + Math.max(80, ctx.canvas.height * 0.22));
        ctx.closePath();
        ctx.fill();
      } else if (clothingId.includes('top')) {
        ctx.moveTo(slX, slY);
        ctx.lineTo(srX, srY);
        ctx.lineTo(hrX, hrY);
        ctx.lineTo(hlX, hlY);
        ctx.closePath();
        ctx.fill();
      } else if (clothingId.includes('jacket')) {
        ctx.beginPath();
        ctx.moveTo(slX - 10, slY);
        ctx.lineTo(srX + 10, srY);
        ctx.lineTo(hrX + 15, hrY + Math.max(60, ctx.canvas.height * 0.16));
        ctx.lineTo(hlX - 15, hlY + Math.max(60, ctx.canvas.height * 0.16));
        ctx.closePath();
        ctx.fill();
      }

      // slight shadow/edge to improve visual separation
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(0,0,0,0.12)`;
      ctx.stroke();

      ctx.restore();
    } catch (e) {
      // if pose landmarks missing, skip
      console.warn('applyClothingOverlay failed', e);
    }
  }

  // ---------- COLOR HELPERS ----------
  function hexToRgb(hex: string) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return m ? { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) } : null;
  }
  function rgbToHex(r: number, g: number, b: number) {
    return `#${((1<<24) + (r<<16) + (g<<8) + b).toString(16).slice(1)}`;
  }

  return (
    <div className="w-full">
      <div className="aspect-video relative rounded-2xl overflow-hidden bg-black border-2 border-gray-300 shadow-lg">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover transform scale-x-[-1]" // mirror visually
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full transform scale-x-[-1]" // mirror overlay to match
        />

        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-purple-900/70 to-pink-800/70">
            <div className="text-white text-center p-6 backdrop-blur-sm bg-black/30 rounded-2xl">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full border-4 border-pink-400 border-t-transparent animate-spin"></div>
              <p className="text-lg font-medium mb-2">Camera Access Required</p>
              <p className="text-sm mb-4">Enable your camera for virtual try-on experience</p>
              <button
                onClick={startAR}
                disabled={isLoading}
                className="mt-2 px-5 py-2 bg-gradient-to-r from-pink-500 to-purple-600 text-white rounded-lg shadow-md disabled:opacity-50"
              >
                {isLoading ? 'Starting…' : 'Start Camera'}
              </button>
            </div>
          </div>
        )}

        {isLoading && ready && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <div className="w-12 h-12 rounded-full border-4 border-pink-500 border-t-transparent animate-spin"></div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between mt-4">
        {ready ? (
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></div>
            <span className="text-green-600 font-medium">Live AR Active</span>
            <span className="text-xs bg-gray-100 px-2 py-1 rounded-full">{currentCategoryRef.current}</span>
          </div>
        ) : null}

        {error && (
          <div className="text-red-500 text-sm max-w-xs bg-red-50 p-2 rounded-lg border border-red-200">
            <div className="font-medium">Error</div>
            <div>{error}</div>
          </div>
        )}
      </div>

      {ready && (
        <div className="mt-4 text-center">
          <div className="inline-flex items-center bg-gradient-to-r from-pink-50 to-purple-50 rounded-full px-4 py-2 shadow-sm border border-pink-100">
            <div
              className="w-5 h-5 rounded-full mr-2 border-2 border-white shadow-inner transition-all duration-500"
              style={{ backgroundColor: currentShadeRef.current }}
            />
            <span className="text-sm text-pink-800 font-medium">
              Trying: {currentCategoryRef.current} {currentCategoryRef.current !== 'clothing' && `(${shade})`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
