import React, { useEffect, useRef, useState } from 'react';
import { Award, RotateCw, Sparkles } from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import { getAchievementBadges } from '../utils/konnectLogic';

export const Trophy3DView: React.FC = () => {
  const { currentUser, createBoast } = useKonnect();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef<number>(0);
  const [autoSpin, setAutoSpin] = useState(true);
  const [boastedId, setBoastedId] = useState<string | null>(null);

  const drawScene = React.useCallback((angle: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Deep sapphire gradient backdrop
    const bg = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.65);
    bg.addColorStop(0, '#1D4ED8');
    bg.addColorStop(0.55, '#0B224C');
    bg.addColorStop(1, '#040D1E');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Orbiting pedestal rings
    ctx.save();
    ctx.translate(w / 2, h / 2 + 12);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.lineWidth = 1.5;
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.ellipse(0, 56, 60 + r * 26, 16 + r * 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 3D Octahedron Crystal Trophy Projection
    const verts = [
      [0, -1.35, 0],
      [0.9, 0, 0],
      [0, 0, 0.9],
      [-0.9, 0, 0],
      [0, 0, -0.9],
      [0, 1.15, 0],
    ];
    const faces = [
      [0, 1, 2],
      [0, 2, 3],
      [0, 3, 4],
      [0, 4, 1],
      [5, 2, 1],
      [5, 3, 2],
      [5, 4, 3],
      [5, 1, 4],
    ];

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const tilt = 0.28;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);

    const projected = verts.map(([x, y, z]) => {
      const rx = x * cosA - z * sinA;
      const rz = x * sinA + z * cosA;
      const ry = y * cosT - rz * sinT;
      const fz = y * sinT + rz * cosT;
      const scale = 115 / (3.8 - fz);
      return {
        sx: w / 2 + rx * scale,
        sy: h / 2 - 12 + ry * scale,
        z: fz,
      };
    });

    const sortedFaces = [...faces].sort((fa, fb) => {
      const za = (projected[fa[0]].z + projected[fa[1]].z + projected[fa[2]].z) / 3;
      const zb = (projected[fb[0]].z + projected[fb[1]].z + projected[fb[2]].z) / 3;
      return za - zb;
    });

    for (const [i0, i1, i2] of sortedFaces) {
      const p0 = projected[i0];
      const p1 = projected[i1];
      const p2 = projected[i2];
      const avgZ = (p0.z + p1.z + p2.z) / 3;
      const lum = Math.max(0.2, Math.min(0.95, 0.45 + avgZ * 0.4));

      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.closePath();
      ctx.fillStyle = `rgba(56, 189, 248, ${lum * 0.48})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(224, 242, 254, ${0.45 + lum * 0.4})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }, []);

  useEffect(() => {
    drawScene(angleRef.current);
    if (!autoSpin) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      angleRef.current = (angleRef.current + dt * 0.7) % (Math.PI * 2);
      drawScene(angleRef.current);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [autoSpin, drawScene]);

  if (!currentUser) return null;
  const badges = getAchievementBadges(currentUser);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Extra Ordinary 3D Frame
          </h1>
          <p className="text-sm text-slate-600 dark:text-blue-200/80">
            Interactive 3D sapphire trophy showcase celebrating your Nejashi Academy milestones.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAutoSpin((s) => !s)}
          className="px-4 py-2 rounded-xl bg-white/85 dark:bg-slate-800 border border-blue-200 dark:border-blue-400/20 text-xs font-semibold flex items-center gap-2 cursor-pointer w-fit"
        >
          <RotateCw className="w-4 h-4 text-blue-600" aria-hidden="true" />
          <span>{autoSpin ? 'Pause Rotation' : 'Resume Rotation'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-blue-400/30 shadow-2xl bg-[#040D1E] flex flex-col">
          <canvas
            ref={canvasRef}
            width={560}
            height={380}
            data-testid="trophy-3d-canvas"
            className="w-full h-[340px] object-contain cursor-grab"
            onMouseMove={(e) => {
              if (autoSpin) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const norm = (e.clientX - rect.left) / rect.width;
              angleRef.current = norm * Math.PI * 2;
              drawScene(angleRef.current);
            }}
          />
          <div className="p-5 bg-[#071633] text-white flex items-center justify-between gap-4 border-t border-white/10">
            <div>
              <div className="font-display text-base font-bold">{currentUser.displayName}</div>
              <div className="text-xs text-sky-300 font-mono">
                {currentUser.xp} XP · {currentUser.focusMinutes} Focus Mins
              </div>
            </div>
            <div className="text-xs text-blue-200">
              {badges.filter((b) => b.unlocked).length} / {badges.length} Unlocked
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-2xl p-5 border flex flex-col justify-between gap-3 transition-all ${
                badge.unlocked
                  ? 'bg-white/90 dark:bg-[#0B1E3F]/90 border-blue-300 dark:border-sky-400/35 shadow-lg'
                  : 'bg-slate-100/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-65'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-blue-700 dark:text-sky-300">
                    {badge.tier} Tier
                  </span>
                  <Award
                    className={`w-4 h-4 ${
                      badge.unlocked ? 'text-blue-600 dark:text-sky-300' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {badge.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {badge.description}
                </p>
              </div>

              {badge.unlocked ? (
                boastedId === badge.id ? (
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    Shared to Boasts Feed!
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      createBoast(
                        'achievement',
                        `Unlocked: ${badge.title}`,
                        `${badge.tier} Achievement`,
                        badge.description
                      );
                      setBoastedId(badge.id);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Boast Achievement</span>
                  </button>
                )
              ) : (
                <span className="text-xs font-medium text-slate-500">Locked</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
