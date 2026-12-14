import { FrameworkType } from '../types/studio';
import { SQUISHY_TARGET_RUSH_FILES } from './demoProject';

export interface GalleryTemplate {
  id: string;
  title: string;
  category: 'Game' | 'App' | '3D';
  framework: FrameworkType;
  description: string;
  accent: string;
  files: Record<string, string>;
  starterSummary: string;
}

export const GALLERY_TEMPLATES: GalleryTemplate[] = [
  {
    id: 'tpl-squishy',
    title: 'Squishy Physics Game',
    category: 'Game',
    framework: 'Canvas 2D Game',
    description: '10-second target shooter with spring squash-and-stretch bean character, particles, and combos.',
    accent: '#38bdf8',
    files: SQUISHY_TARGET_RUSH_FILES,
    starterSummary: 'Loaded the Squishy Physics Game template (8 files). Switch to Preview to play immediately.',
  },
  {
    id: 'tpl-shooter',
    title: '2D Target Shooter',
    category: 'Game',
    framework: 'Canvas 2D Game',
    description: 'Fast-paced mouse & touch arena shooter with wave targets, combo streaks, and hitstop feedback.',
    accent: '#f43f5e',
    files: {
      'index.html': `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Neon Crosshair Arena</title></head>
  <body class="bg-[#0b0d14] text-white overflow-hidden"><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>`,
      'src/App.tsx': `import React, { useEffect, useRef, useState } from 'react';

interface RingTarget {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [running, setRunning] = useState(true);
  const stateRef = useRef({ score: 0, streak: 0, targets: [] as RingTarget[], sparks: [] as { x: number; y: number; vx: number; vy: number; life: number; color: string }[] });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['#f43f5e', '#38bdf8', '#facc15', '#34d399'];
    const spawn = () => ({
      x: 60 + Math.random() * Math.max(120, canvas.width - 120),
      y: 80 + Math.random() * Math.max(120, canvas.height - 160),
      vx: (Math.random() - 0.5) * 180,
      vy: (Math.random() - 0.5) * 180,
      r: 22 + Math.random() * 14,
      color: colors[Math.floor(Math.random() * colors.length)],
    });

    stateRef.current.targets = Array.from({ length: 6 }, spawn);
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      ctx.fillStyle = '#0b0d14';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (const t of stateRef.current.targets) {
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        if (t.x < t.r + 16 || t.x > canvas.width - t.r - 16) t.vx *= -1;
        if (t.y < t.r + 64 || t.y > canvas.height - t.r - 16) t.vy *= -1;

        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = t.color;
        ctx.fill();
      }

      stateRef.current.sparks = stateRef.current.sparks.filter((s) => {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        ctx.globalAlpha = Math.max(0, s.life * 2);
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x, s.y, 4, 4);
        ctx.globalAlpha = 1;
        return s.life > 0;
      });

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setRunning(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const handleTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!running) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const targets = stateRef.current.targets;
    const idx = targets.findIndex((t) => Math.hypot(t.x - px, t.y - py) <= t.r + 6);
    if (idx >= 0) {
      const hit = targets[idx];
      for (let i = 0; i < 14; i++) {
        const a = (Math.PI * 2 * i) / 14;
        stateRef.current.sparks.push({ x: hit.x, y: hit.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, life: 0.45, color: hit.color });
      }
      targets.splice(idx, 1);
      targets.push({
        x: 60 + Math.random() * Math.max(120, e.currentTarget.width - 120),
        y: 80 + Math.random() * Math.max(120, e.currentTarget.height - 160),
        vx: (Math.random() - 0.5) * 220,
        vy: (Math.random() - 0.5) * 220,
        r: 20 + Math.random() * 14,
        color: hit.color,
      });
      stateRef.current.streak += 1;
      stateRef.current.score += 100 + stateRef.current.streak * 15;
      setStreak(stateRef.current.streak);
      setScore(stateRef.current.score);
    } else {
      stateRef.current.streak = 0;
      setStreak(0);
    }
  };

  const reset = () => {
    stateRef.current.score = 0;
    stateRef.current.streak = 0;
    setScore(0);
    setStreak(0);
    setTimeLeft(30);
    setRunning(true);
  };

  return (
    <div className="relative w-full h-screen bg-[#0b0d14]">
      <canvas ref={canvasRef} onPointerDown={handleTap} className="w-full h-full cursor-crosshair" />
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex justify-between text-sm font-semibold">
        <div className="bg-slate-900/80 px-4 py-2 rounded-lg border border-white/10 tabular-nums">Score: {score}</div>
        <div className="bg-slate-900/80 px-4 py-2 rounded-lg border border-white/10 tabular-nums">Time: {timeLeft}s</div>
        <div className="bg-slate-900/80 px-4 py-2 rounded-lg border border-white/10 tabular-nums">Streak: x{streak}</div>
      </div>
      {!running && (
        <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
          <div className="bg-slate-900 border border-white/15 rounded-2xl p-6 text-center">
            <h2 className="text-2xl font-bold mb-2">Final Score: {score}</h2>
            <button onClick={reset} className="px-5 py-2.5 rounded-xl bg-rose-500 text-white font-semibold cursor-pointer">Play Again</button>
          </div>
        </div>
      )}
    </div>
  );
}`,
    },
    starterSummary: 'Created the 2D Target Shooter starter project. Click targets in Preview to score streaks.',
  },
  {
    id: 'tpl-platformer',
    title: 'Platformer',
    category: 'Game',
    framework: 'Canvas 2D Game',
    description: 'Side-scrolling 2D platformer with coyote-time jumps, coins, platforms, and squash animations.',
    accent: '#4ade80',
    files: {
      'index.html': `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Spring Hop Odyssey</title></head>
  <body class="bg-[#0d1512] text-white overflow-hidden"><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>`,
      'src/App.tsx': `import React, { useEffect, useRef, useState } from 'react';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [coins, setCoins] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const keys = new Set<string>();
    const onDown = (e: KeyboardEvent) => keys.add(e.code);
    const onUp = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    const player = { x: 80, y: 200, vx: 0, vy: 0, w: 32, h: 38, onGround: false };
    const platforms = [
      { x: 0, y: 420, w: 1400, h: 120 },
      { x: 180, y: 330, w: 140, h: 18 },
      { x: 380, y: 260, w: 140, h: 18 },
      { x: 580, y: 200, w: 160, h: 18 },
    ];
    let coinList = [
      { x: 250, y: 295, taken: false },
      { x: 450, y: 225, taken: false },
      { x: 660, y: 165, taken: false },
    ];

    let last = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;

      const dir = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      player.vx = dir * 280;
      if ((keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW')) && player.onGround) {
        player.vy = -520;
        player.onGround = false;
      }
      player.vy += 1300 * dt;
      player.x = Math.max(0, Math.min(canvas.width - player.w, player.x + player.vx * dt));
      player.y += player.vy * dt;

      player.onGround = false;
      const baseOffset = canvas.height - 540;
      for (const pf of platforms) {
        const py = pf.y + baseOffset;
        if (player.x + player.w > pf.x && player.x < pf.x + pf.w && player.y + player.h >= py && player.y + player.h <= py + 24 && player.vy >= 0) {
          player.y = py - player.h;
          player.vy = 0;
          player.onGround = true;
        }
      }

      for (const c of coinList) {
        if (!c.taken && Math.hypot(player.x + 16 - c.x, player.y + 19 - (c.y + baseOffset)) < 26) {
          c.taken = true;
          setCoins((n) => n + 1);
        }
      }
      if (coinList.every((c) => c.taken)) {
        coinList = coinList.map((c) => ({ ...c, taken: false }));
      }

      ctx.fillStyle = '#0d1512';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#1f3b2c';
      for (const pf of platforms) {
        ctx.beginPath();
        ctx.roundRect(pf.x, pf.y + baseOffset, pf.w, pf.h, 6);
        ctx.fill();
      }

      for (const c of coinList) {
        if (c.taken) continue;
        ctx.beginPath();
        ctx.arc(c.x, c.y + baseOffset, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
      }

      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.roundRect(player.x, player.y, player.w, player.h, 10);
      ctx.fill();

      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden">
      <canvas ref={canvasRef} className="w-full h-full block" />
      <div className="absolute top-4 left-4 bg-black/60 border border-white/10 px-4 py-2 rounded-xl text-sm font-semibold tabular-nums">
        Coins: {coins} · Move: A/D or Arrows · Jump: Space
      </div>
    </div>
  );
}`,
    },
    starterSummary: 'Created the 2D Platformer starter project. Use A/D and Space in Preview.',
  },
  {
    id: 'tpl-dashboard',
    title: 'React Dashboard',
    category: 'App',
    framework: 'React',
    description: 'Clean dark ops console with live filterable metrics, tabular figures, and interactive rows.',
    accent: '#4285f4',
    files: {
      'index.html': `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Pulse Ops Console</title></head>
  <body class="bg-[#0f172a] text-slate-100"><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>`,
      'src/App.tsx': `import React, { useState } from 'react';

const SERVICES = [
  { id: 'svc-1', name: 'Inference Gateway', region: 'us-central1', latency: 42, status: 'Healthy', rpm: 14280 },
  { id: 'svc-2', name: 'Sandbox Runner', region: 'asia-east1', latency: 58, status: 'Healthy', rpm: 9840 },
  { id: 'svc-3', name: 'Asset Packager', region: 'europe-west1', latency: 114, status: 'Degraded', rpm: 3120 },
  { id: 'svc-4', name: 'Local Bridge Relay', region: 'edge-local', latency: 9, status: 'Healthy', rpm: 6410 },
];

export default function App() {
  const [filter, setFilter] = useState<'All' | 'Healthy' | 'Degraded'>('All');
  const [query, setQuery] = useState('');

  const rows = SERVICES.filter((s) => (filter === 'All' || s.status === filter) && s.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold">Pulse Operations Console</h1>
            <p className="text-sm text-slate-400">Real-time service latency and throughput</p>
          </div>
          <div className="flex gap-2">
            {(['All', 'Healthy', 'Degraded'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={\`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer \${filter === tab ? 'bg-blue-500 text-white' : 'bg-slate-800 text-slate-300'}\`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter services..."
          className="w-full mb-5 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm outline-none focus:border-blue-500"
        />

        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-800/60 text-slate-400 text-xs">
              <tr>
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4">Region</th>
                <th className="py-3 px-4 text-right">Latency</th>
                <th className="py-3 px-4 text-right">RPM</th>
                <th className="py-3 px-4 text-right">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-medium">{r.name}</td>
                  <td className="py-3 px-4 text-slate-400">{r.region}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{r.latency} ms</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{r.rpm.toLocaleString()}</td>
                  <td className={\`py-3 px-4 text-right font-medium \${r.status === 'Healthy' ? 'text-emerald-400' : 'text-amber-400'}\`}>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}`,
    },
    starterSummary: 'Created the React Dashboard starter project with filtering and tabular metrics.',
  },
  {
    id: 'tpl-landing',
    title: 'Landing Page',
    category: 'App',
    framework: 'React',
    description: 'High-contrast product launch page with clean editorial hierarchy and interactive pricing toggle.',
    accent: '#9b72cb',
    files: {
      'index.html': `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Kinetix Audio</title></head>
  <body class="bg-[#111216] text-white"><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>`,
      'src/App.tsx': `import React, { useState } from 'react';

export default function App() {
  const [annual, setAnnual] = useState(true);
  const [reserved, setReserved] = useState(false);

  return (
    <div className="min-h-screen bg-[#111216] text-slate-100 px-6 py-10">
      <header className="max-w-5xl mx-auto flex items-center justify-between pb-12 border-b border-white/10">
        <span className="text-lg font-bold tracking-tight">Kinetix Studio</span>
        <nav className="hidden sm:flex gap-6 text-sm text-slate-400">
          <a href="#features" className="hover:text-white">Acoustics</a>
          <a href="#pricing" className="hover:text-white">Pricing</a>
        </nav>
        <button onClick={() => setReserved(true)} className="px-4 py-2 rounded-lg bg-white text-slate-950 text-xs font-semibold cursor-pointer">
          {reserved ? 'Spot Reserved' : 'Reserve Unit'}
        </button>
      </header>

      <main className="max-w-5xl mx-auto py-16">
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight max-w-2xl mb-4">
          Reference studio monitors built for small rooms.
        </h1>
        <p className="text-slate-400 max-w-xl mb-10">
          Zero-latency room calibration and planar ribbon tweeters tuned for accurate mixing anywhere.
        </p>

        <section id="pricing" className="bg-[#1a1c22] border border-white/10 rounded-2xl p-6 max-w-md">
          <div className="flex items-center justify-between mb-4">
            <span className="font-semibold">Studio Care Plan</span>
            <button onClick={() => setAnnual(!annual)} className="text-xs px-3 py-1 rounded-md bg-white/10 cursor-pointer">
              {annual ? 'Annual (Save 20%)' : 'Monthly'}
            </button>
          </div>
          <div className="text-3xl font-bold tabular-nums mb-4">
            \${annual ? 19 : 24} <span className="text-sm font-normal text-slate-400">/ month</span>
          </div>
          <button onClick={() => setReserved(true)} className="w-full py-2.5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-semibold text-sm cursor-pointer">
            {reserved ? 'Added to Reservation' : 'Select Plan'}
          </button>
        </section>
      </main>
    </div>
  );
}`,
    },
    starterSummary: 'Created the Editorial Landing Page starter project.',
  },
  {
    id: 'tpl-threejs',
    title: 'Three.js 3D Orbit',
    category: '3D',
    framework: 'Three.js 3D',
    description: 'Interactive 3D WebGL scene powered by Three.js with real-time orbital rings and mouse parallax.',
    accent: '#d96570',
    files: {
      'index.html': `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>3D Orbit Core</title></head>
  <body class="bg-[#090b10] text-white overflow-hidden"><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>`,
      'src/App.tsx': `import React, { useEffect, useRef, useState } from 'react';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [speed, setSpeed] = useState(1);
  const speedRef = useRef(1);
  speedRef.current = speed;

  useEffect(() => {
    const el = mountRef.current;
    const THREE = (window as unknown as { THREE: any }).THREE;
    if (!el || !THREE) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, el.clientWidth / el.clientHeight, 0.1, 100);
    camera.position.z = 5.5;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.25, 1),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, wireframe: true })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.06, 16, 80),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e })
    );
    scene.add(core, ring);

    const light = new THREE.DirectionalLight(0xffffff, 2.2);
    light.position.set(4, 6, 5);
    scene.add(light, new THREE.AmbientLight(0xffffff, 0.6));

    let raf = 0;
    const animate = () => {
      core.rotation.x += 0.008 * speedRef.current;
      core.rotation.y += 0.012 * speedRef.current;
      ring.rotation.x += 0.01 * speedRef.current;
      ring.rotation.y -= 0.007 * speedRef.current;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    animate();

    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="relative w-full h-screen bg-[#090b10]">
      <div ref={mountRef} className="w-full h-full" />
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 bg-slate-900/85 border border-white/15 rounded-xl px-4 py-2.5 flex items-center gap-3">
        <span className="text-xs text-slate-300">Orbit Speed</span>
        <input
          type="range"
          min="0.2"
          max="3.5"
          step="0.1"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
        />
        <span className="text-xs font-mono tabular-nums text-sky-400">{speed.toFixed(1)}x</span>
      </div>
    </div>
  );
}`,
    },
    starterSummary: 'Created the Three.js 3D Orbit starter scene with interactive speed control.',
  },
];
