import React, { useEffect, useRef, useState } from 'react';
import { FaceMesh, Results } from '@mediapipe/face_mesh';
import { Camera } from '@mediapipe/camera_utils';
import { motion, AnimatePresence } from 'motion/react';
import { Battery, Target, Shield, Cpu, Activity, AlertCircle } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const HUD_COLORS = {
  primary: '#FFD700', // Gold
  secondary: '#FF0000', // Red
  accent: '#00FFFF', // Cyan for some Jarvis vibes
  text: '#FFFFFF',
};

export default function JarvisHUD() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [battery, setBattery] = useState(87);
  const [systemStatus, setSystemStatus] = useState('OPTIMAL');
  const [scanProgress, setScanProgress] = useState(0);
  const [lastFaceTime, setLastFaceTime] = useState(0);

  const [randomData, setRandomData] = useState<string[]>([]);

  useEffect(() => {
    const interval = setInterval(() => {
      const data = [
        `LAT: ${(Math.random() * 180 - 90).toFixed(4)}`,
        `LNG: ${(Math.random() * 360 - 180).toFixed(4)}`,
        `CPU: ${(Math.random() * 100).toFixed(1)}%`,
        `MEM: ${(Math.random() * 16).toFixed(1)}GB`,
        `NET: ${Math.floor(Math.random() * 1000)}MB/S`,
        `THREAT: ${Math.random() > 0.9 ? 'HIGH' : 'LOW'}`,
      ];
      setRandomData(data);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.1;
      utterance.pitch = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  useEffect(() => {
    if (!videoRef.current || !canvasRef.current) return;

    const faceMesh = new FaceMesh({
      locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
      },
    });

    faceMesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    faceMesh.onResults(onResults);

    const camera = new Camera(videoRef.current, {
      onFrame: async () => {
        if (videoRef.current) {
          await faceMesh.send({ image: videoRef.current });
        }
      },
      width: 1280,
      height: 720,
    });

    camera.start().then(() => setIsLoaded(true));

    return () => {
      camera.stop();
      faceMesh.close();
    };
  }, []);

  const onResults = (results: Results) => {
    if (!canvasRef.current || !videoRef.current) return;

    const canvasCtx = canvasRef.current.getContext('2d');
    if (!canvasCtx) return;

    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

    if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
      if (!faceDetected) {
        setFaceDetected(true);
        speak('Target Locked. Welcome back, Sir.');
      }
      setLastFaceTime(Date.now());
      
      const landmarks = results.multiFaceLandmarks[0];
      drawHUD(canvasCtx, landmarks);
    } else {
      if (faceDetected && Date.now() - lastFaceTime > 2000) {
        setFaceDetected(false);
        speak('Target Lost.');
      }
    }
    canvasCtx.restore();
  };

  const drawHUD = (ctx: CanvasRenderingContext2D, landmarks: any[]) => {
    const width = canvasRef.current!.width;
    const height = canvasRef.current!.height;

    // Helper to get pixel coordinates
    const getPoint = (idx: number) => ({
      x: landmarks[idx].x * width,
      y: landmarks[idx].y * height,
    });

    // 1. Draw Face Contour (Red/Gold lines)
    ctx.strokeStyle = HUD_COLORS.secondary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    // Simplified contour indices
    const contourIndices = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
    
    ctx.moveTo(getPoint(contourIndices[0]).x, getPoint(contourIndices[0]).y);
    for (let i = 1; i < contourIndices.length; i++) {
      const p = getPoint(contourIndices[i]);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.stroke();

    // Add some glow
    ctx.shadowBlur = 10;
    ctx.shadowColor = HUD_COLORS.secondary;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 2. Eye Targeting Circles
    const leftEye = getPoint(468); // Left iris center (with refineLandmarks)
    const rightEye = getPoint(473); // Right iris center

    const drawTarget = (p: { x: number, y: number }, size: number) => {
      ctx.strokeStyle = HUD_COLORS.primary;
      ctx.lineWidth = 1;
      
      // Outer circle
      ctx.beginPath();
      ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
      ctx.stroke();

      // Inner crosshair
      ctx.beginPath();
      ctx.moveTo(p.x - size - 5, p.y);
      ctx.lineTo(p.x - size + 5, p.y);
      ctx.moveTo(p.x + size - 5, p.y);
      ctx.lineTo(p.x + size + 5, p.y);
      ctx.moveTo(p.x, p.y - size - 5);
      ctx.lineTo(p.x, p.y - size + 5);
      ctx.moveTo(p.x, p.y + size - 5);
      ctx.lineTo(p.x, p.y + size + 5);
      ctx.stroke();

      // Rotating segments
      const time = Date.now() / 1000;
      ctx.beginPath();
      ctx.arc(p.x, p.y, size + 10, time, time + Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, size + 10, time + Math.PI, time + 1.5 * Math.PI);
      ctx.stroke();
    };

    drawTarget(leftEye, 30);
    drawTarget(rightEye, 30);

    // 3. Connection lines between eyes and forehead
    const forehead = getPoint(10);
    ctx.strokeStyle = `${HUD_COLORS.primary}44`;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(leftEye.x, leftEye.y);
    ctx.lineTo(forehead.x, forehead.y);
    ctx.lineTo(rightEye.x, rightEye.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // 4. Scanning effect
    const scanY = (Math.sin(Date.now() / 500) * 0.5 + 0.5) * height;
    ctx.strokeStyle = `${HUD_COLORS.primary}88`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, scanY);
    ctx.lineTo(width, scanY);
    ctx.stroke();
    
    // Gradient for scan
    const grad = ctx.createLinearGradient(0, scanY - 50, 0, scanY + 50);
    grad.addColorStop(0, 'transparent');
    grad.addColorStop(0.5, `${HUD_COLORS.primary}22`);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, scanY - 50, width, 100);
  };

  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden font-mono text-white">
      <div className="scanline" />
      {/* Video Background */}
      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-cover opacity-60 grayscale brightness-50"
        playsInline
        autoPlay
        muted
      />

      {/* Canvas Overlay */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        width={window.innerWidth}
        height={window.innerHeight}
      />

      {/* HUD UI Elements */}
      <div className="absolute inset-0 pointer-events-none p-8 flex flex-col justify-between">
        {/* Top Bar */}
        <div className="flex justify-between items-start">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-yellow-400">
              <Cpu className="w-5 h-5 animate-pulse" />
              <span className="text-xl font-bold tracking-widest">VEDANT INDUSTRIES</span>
            </div>
            <div className="text-xs opacity-60 flex items-center gap-2">
              <Activity className="w-3 h-3" />
              SYSTEM: {systemStatus} / MARK LXXXV / JARVIS v4.2
            </div>
            <div className="flex gap-1 mt-1">
              {[...Array(20)].map((_, i) => (
                <div key={i} className="w-1 h-1 bg-yellow-400/30" />
              ))}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-3">
              <span className="text-[10px] tracking-tighter opacity-70">ENERGY CORE</span>
              <div className="w-48 h-3 bg-white/5 border border-white/10 p-0.5 relative overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-red-600 to-yellow-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${battery}%` }}
                  transition={{ duration: 2 }}
                />
                <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.1)_50%,transparent_100%)] animate-[shimmer_2s_infinite]" />
              </div>
              <span className="text-red-500 font-mono font-bold text-sm w-8">{battery}%</span>
            </div>
            <div className="text-[10px] opacity-40 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              NEURAL LINK: STABLE
            </div>
          </div>
        </div>

        {/* Center Crosshair (Static) */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-80 h-80 flex items-center justify-center">
            {/* Rotating rings */}
            <div className="absolute inset-0 border border-white/10 rounded-full animate-[spin_30s_linear_infinite]" />
            <div className="absolute inset-4 border border-dashed border-white/5 rounded-full animate-[spin_20s_linear_infinite_reverse]" />
            <div className="absolute inset-12 border-2 border-red-600/20 rounded-full border-t-red-600/60 animate-[spin_10s_linear_infinite]" />
            
            {/* Corner brackets */}
            <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-yellow-400/40" />
            <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-yellow-400/40" />
            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-yellow-400/40" />
            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-yellow-400/40" />

            {/* Scanning text */}
            <div className="absolute -bottom-12 text-[10px] tracking-[0.3em] text-yellow-400/60 animate-pulse">
              {faceDetected ? "TARGET LOCKED" : "SCANNING FOR BIOMETRICS..."}
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex justify-between items-end">
          <div className="flex flex-col gap-4">
            <div className="bg-black/40 border-l-2 border-yellow-400 p-2 backdrop-blur-sm">
              <div className="text-[8px] text-yellow-400 font-bold mb-1">DATA STREAM</div>
              <div className="flex flex-col gap-0.5">
                {randomData.map((d, i) => (
                  <div key={i} className="text-[8px] font-mono opacity-60">{d}</div>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] opacity-50">THREAT DETECTION</div>
              <div className="flex gap-1">
                {[...Array(10)].map((_, i) => (
                  <div key={i} className={cn("w-2 h-4 border border-white/20", i < 3 ? "bg-red-500/50" : "bg-white/5")} />
                ))}
              </div>
            </div>
            
            <div className="bg-black/40 border-l-4 border-red-600 p-4 backdrop-blur-md">
              <div className="text-xs text-red-500 font-bold mb-1">LIVE TELEMETRY</div>
              <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-[10px]">
                <div className="flex justify-between"><span>ALTITUDE:</span> <span>12,450 FT</span></div>
                <div className="flex justify-between"><span>VELOCITY:</span> <span>MACH 1.2</span></div>
                <div className="flex justify-between"><span>TEMP:</span> <span>-42°C</span></div>
                <div className="flex justify-between"><span>OXYGEN:</span> <span>98%</span></div>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-4">
            <AnimatePresence>
              {faceDetected && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="bg-yellow-400/20 border border-yellow-400 p-3 rounded flex items-center gap-3 backdrop-blur-sm"
                >
                  <Target className="w-6 h-6 text-yellow-400 animate-spin" />
                  <div>
                    <div className="text-xs font-bold text-yellow-400">TARGET ACQUIRED</div>
                    <div className="text-[10px]">ID: SUBJECT-001 (AUTHORIZED)</div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex gap-4">
              <div className="flex flex-col items-center">
                <Shield className="w-6 h-6 text-blue-400" />
                <span className="text-[8px] mt-1">SHIELDS</span>
              </div>
              <div className="flex flex-col items-center">
                <Battery className="w-6 h-6 text-green-400" />
                <span className="text-[8px] mt-1">CELLS</span>
              </div>
              <div className="flex flex-col items-center">
                <AlertCircle className="w-6 h-6 text-red-400" />
                <span className="text-[8px] mt-1">ALERTS</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Loading Screen */}
      {!isLoaded && (
        <div className="absolute inset-0 bg-black z-50 flex flex-col items-center justify-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            className="w-16 h-16 border-4 border-red-600 border-t-yellow-400 rounded-full mb-4"
          />
          <div className="text-yellow-400 font-bold tracking-widest animate-pulse">
            INITIALIZING JARVIS...
          </div>
          <div className="text-[10px] mt-2 opacity-50">VEDANT INDUSTRIES SYSTEMS ONLINE</div>
        </div>
      )}

      {/* Scanline Effect Overlay */}
      <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%]" />
    </div>
  );
}
