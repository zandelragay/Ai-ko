import { ProjectRecord } from '../types/studio';

export const SQUISHY_TARGET_RUSH_FILES: Record<string, string> = {
  'index.html': `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Squishy Target Rush — 10-Second Target Shooter</title>
  </head>
  <body class="bg-[#0e1017] text-white overflow-hidden select-none">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>`,

  'src/styles.css': `html, body, #root {
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  background: #0e1017;
  font-family: system-ui, -apple-system, sans-serif;
  overflow: hidden;
  touch-action: none;
}

canvas {
  display: block;
  cursor: crosshair;
}`,

  'src/game/types.ts': `export interface SpringAxis {
  value: number;
  target: number;
  velocity: number;
}

export interface PlayerBean {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  onGround: boolean;
  facing: number;
  scaleX: SpringAxis;
  scaleY: SpringAxis;
  blinkTimer: number;
  recoil: number;
  aimAngle: number;
}

export interface TargetOrb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hue: string;
  points: number;
  pulse: number;
  hitFlash: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
}

export interface GameHUDState {
  phase: 'ready' | 'playing' | 'ended';
  score: number;
  highScore: number;
  timeLeft: number;
  combo: number;
  shotsHit: number;
  shotsFired: number;
}`,

  'src/game/physics.ts': `import { SpringAxis } from './types';

export function stepSpring(axis: SpringAxis, stiffness: number, damping: number, dt: number): number {
  const force = (axis.target - axis.value) * stiffness;
  axis.velocity += force * dt;
  axis.velocity *= Math.exp(-damping * dt);
  axis.value += axis.velocity * dt;
  return axis.value;
}

export function triggerSquash(scaleX: SpringAxis, scaleY: SpringAxis, sx: number, sy: number) {
  scaleX.value = sx;
  scaleY.value = sy;
}

export function circleOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  const maxR = ar + br;
  return dx * dx + dy * dy <= maxR * maxR;
}`,

  'src/game/particles.ts': `import { Particle, FloatingText } from './types';

export function spawnBurst(
  particles: Particle[],
  x: number,
  y: number,
  color: string,
  count = 16
) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const speed = 110 + Math.random() * 240;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      size: 3 + Math.random() * 5,
      color,
      life: 0.45 + Math.random() * 0.25,
      maxLife: 0.7,
    });
  }
}

export function spawnFloatingText(
  texts: FloatingText[],
  x: number,
  y: number,
  text: string,
  color = '#fde047'
) {
  texts.push({
    x,
    y,
    vy: -68,
    text,
    color,
    life: 0.75,
  });
}`,

  'src/game/audio.ts': `let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    if (!ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

export function playTone(freq: number, duration = 0.08, type: OscillatorType = 'triangle', gainPeak = 0.08) {
  const audio = getCtx();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.65), audio.currentTime + duration);
  gain.gain.setValueAtTime(gainPeak, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration);
}`,

  'src/game/engine.ts': `import { GameHUDState, Particle, PlayerBean, Projectile, TargetOrb, FloatingText } from './types';
import { circleOverlap, stepSpring, triggerSquash } from './physics';
import { spawnBurst, spawnFloatingText } from './particles';
import { playTone } from './audio';

const TARGET_COLORS = ['#ff5c8a', '#38bdf8', '#facc15', '#4ade80', '#fb923c'];

export class TargetRushEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 800;
  private height = 520;
  private floorY = 445;
  private rafId = 0;
  private lastTime = 0;
  private nextTargetId = 1;
  private onHudChange: (hud: GameHUDState) => void;

  private keys = new Set<string>();
  private pointerX = 400;
  private pointerY = 220;
  private pointerDown = false;
  private fireCooldown = 0;
  private shake = 0;

  private player: PlayerBean;
  private targets: TargetOrb[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private hud: GameHUDState = {
    phase: 'ready',
    score: 0,
    highScore: Number(localStorage.getItem('squishy_target_rush_best') || '0'),
    timeLeft: 10.0,
    combo: 0,
    shotsHit: 0,
    shotsFired: 0,
  };

  constructor(canvas: HTMLCanvasElement, onHudChange: (hud: GameHUDState) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D context');
    this.ctx = context;
    this.onHudChange = onHudChange;
    this.player = this.createPlayer();
    this.resize();
    this.seedTargets();
    this.emitHud();
  }

  private createPlayer(): PlayerBean {
    return {
      x: this.width * 0.5,
      y: this.floorY - 26,
      vx: 0,
      vy: 0,
      radius: 26,
      onGround: true,
      facing: 1,
      scaleX: { value: 1, target: 1, velocity: 0 },
      scaleY: { value: 1, target: 1, velocity: 0 },
      blinkTimer: 2.5,
      recoil: 0,
      aimAngle: -0.4,
    };
  }

  resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, Math.floor(rect?.width || window.innerWidth));
    this.height = Math.max(320, Math.floor(rect?.height || window.innerHeight));
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.floorY = this.height - 68;
    if (this.player.y > this.floorY - this.player.radius) {
      this.player.y = this.floorY - this.player.radius;
    }
    this.player.x = Math.min(Math.max(this.player.radius + 16, this.player.x), this.width - this.player.radius - 16);
  }

  startGame() {
    this.hud = {
      ...this.hud,
      phase: 'playing',
      score: 0,
      timeLeft: 10.0,
      combo: 0,
      shotsHit: 0,
      shotsFired: 0,
    };
    this.player = this.createPlayer();
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.seedTargets();
    triggerSquash(this.player.scaleX, this.player.scaleY, 1.32, 0.72);
    playTone(520, 0.1, 'triangle', 0.08);
    this.emitHud();
  }

  setKey(code: string, down: boolean) {
    if (down) {
      this.keys.add(code);
      if ((code === 'Space' || code === 'KeyW' || code === 'ArrowUp') && this.player.onGround && this.hud.phase === 'playing') {
        this.jump();
      }
    } else {
      this.keys.delete(code);
    }
  }

  jump() {
    if (!this.player.onGround || this.hud.phase !== 'playing') return;
    this.player.vy = -560;
    this.player.onGround = false;
    triggerSquash(this.player.scaleX, this.player.scaleY, 0.72, 1.36);
    playTone(340, 0.09, 'sine', 0.06);
  }

  setPointer(x: number, y: number, down?: boolean) {
    this.pointerX = x;
    this.pointerY = y;
    if (typeof down === 'boolean') {
      this.pointerDown = down;
      if (down && this.hud.phase === 'ready') {
        this.startGame();
      }
    }
  }

  private seedTargets() {
    this.targets = [];
    for (let i = 0; i < 6; i++) {
      this.spawnTarget();
    }
  }

  private spawnTarget() {
    const isBonus = Math.random() < 0.22;
    const radius = isBonus ? 18 : 24 + Math.random() * 8;
    const margin = 48;
    const x = margin + Math.random() * Math.max(80, this.width - margin * 2);
    const y = 78 + Math.random() * Math.max(80, this.floorY - 190);
    const speed = isBonus ? 140 : 65 + Math.random() * 55;
    const dir = Math.random() < 0.5 ? -1 : 1;
    this.targets.push({
      id: this.nextTargetId++,
      x,
      y,
      vx: dir * speed,
      vy: (Math.random() - 0.5) * 48,
      radius,
      hue: isBonus ? '#facc15' : TARGET_COLORS[Math.floor(Math.random() * TARGET_COLORS.length)],
      points: isBonus ? 250 : 100,
      pulse: Math.random() * Math.PI * 2,
      hitFlash: 0,
    });
  }

  private fire() {
    if (this.hud.phase !== 'playing') return;
    const dx = this.pointerX - this.player.x;
    const dy = this.pointerY - (this.player.y - 6);
    const angle = Math.atan2(dy, dx);
    this.player.aimAngle = angle;
    this.player.facing = dx >= 0 ? 1 : -1;
    const speed = 880;
    this.projectiles.push({
      x: this.player.x + Math.cos(angle) * 26,
      y: this.player.y - 6 + Math.sin(angle) * 26,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 7,
      life: 1.4,
    });
    this.player.recoil = 1;
    triggerSquash(this.player.scaleX, this.player.scaleY, 1.18, 0.85);
    this.hud.shotsFired += 1;
    playTone(620, 0.06, 'square', 0.04);
    this.emitHud();
  }

  startLoop() {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    cancelAnimationFrame(this.rafId);
  }

  private emitHud() {
    this.onHudChange({ ...this.hud });
  }

  private update(dt: number) {
    // Spring squash-and-stretch physics always stay alive
    stepSpring(this.player.scaleX, 260, 14, dt);
    stepSpring(this.player.scaleY, 260, 14, dt);
    this.player.recoil = Math.max(0, this.player.recoil - dt * 6);
    this.shake = Math.max(0, this.shake - dt * 28);
    this.player.blinkTimer -= dt;
    if (this.player.blinkTimer <= -0.12) {
      this.player.blinkTimer = 2.2 + Math.random() * 2.5;
    }

    if (this.hud.phase === 'playing') {
      this.hud.timeLeft = Math.max(0, this.hud.timeLeft - dt);
      if (this.hud.timeLeft <= 0) {
        this.hud.phase = 'ended';
        if (this.hud.score > this.hud.highScore) {
          this.hud.highScore = this.hud.score;
          localStorage.setItem('squishy_target_rush_best', String(this.hud.highScore));
        }
        playTone(280, 0.25, 'triangle', 0.09);
        this.emitHud();
      } else {
        this.emitHud();
      }

      // Movement
      const moveLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
      const moveRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');
      const targetVx = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
      this.player.vx += (targetVx * 360 - this.player.vx) * Math.min(1, dt * 14);
      this.player.x += this.player.vx * dt;
      this.player.x = Math.min(Math.max(this.player.radius + 14, this.player.x), this.width - this.player.radius - 14);

      // Gravity & landing squash
      this.player.vy += 1450 * dt;
      this.player.y += this.player.vy * dt;
      const floorContact = this.floorY - this.player.radius;
      if (this.player.y >= floorContact) {
        if (!this.player.onGround && this.player.vy > 140) {
          triggerSquash(this.player.scaleX, this.player.scaleY, 1.38, 0.68);
          playTone(170, 0.05, 'sine', 0.04);
        }
        this.player.y = floorContact;
        this.player.vy = 0;
        this.player.onGround = true;
      }

      // Aim + fire
      this.player.aimAngle = Math.atan2(this.pointerY - (this.player.y - 6), this.pointerX - this.player.x);
      this.player.facing = this.pointerX >= this.player.x ? 1 : -1;
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      if (this.pointerDown && this.fireCooldown <= 0) {
        this.fire();
        this.fireCooldown = 0.14;
      }
    }

    // Update targets
    for (const t of this.targets) {
      t.pulse += dt * 4.5;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      if (t.x < t.radius + 20 || t.x > this.width - t.radius - 20) t.vx *= -1;
      if (t.y < t.radius + 54 || t.y > this.floorY - 90) t.vy *= -1;
    }

    // Update projectiles and collisions
    const aliveProjectiles: Projectile[] = [];
    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      let hit = false;
      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        if (circleOverlap(p.x, p.y, p.radius, t.x, t.y, t.radius)) {
          hit = true;
          this.hud.combo += 1;
          this.hud.shotsHit += 1;
          const gained = t.points + Math.min(200, (this.hud.combo - 1) * 25);
          this.hud.score += gained;
          this.shake = 5;
          spawnBurst(this.particles, t.x, t.y, t.hue, 18);
          spawnFloatingText(this.floatingTexts, t.x, t.y - 10, '+' + gained, t.hue);
          playTone(440 + Math.min(400, this.hud.combo * 35), 0.08, 'triangle', 0.07);
          this.targets.splice(i, 1);
          this.spawnTarget();
          this.emitHud();
          break;
        }
      }
      if (!hit && p.life > 0 && p.x > -20 && p.x < this.width + 20 && p.y > -20 && p.y < this.floorY + 20) {
        aliveProjectiles.push(p);
      } else if (!hit && (p.x <= 0 || p.x >= this.width || p.y <= 0 || p.y >= this.floorY)) {
        this.hud.combo = 0;
      }
    }
    this.projectiles = aliveProjectiles;

    // Particles
    this.particles = this.particles.filter((pt) => {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 420 * dt;
      pt.life -= dt;
      return pt.life > 0;
    });

    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.y += ft.vy * dt;
      ft.life -= dt;
      return ft.life > 0;
    });
  }

  private render() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    // Arena backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    bgGrad.addColorStop(0, '#101420');
    bgGrad.addColorStop(1, '#191f30');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < this.width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.floorY);
      ctx.stroke();
    }
    for (let y = 0; y < this.floorY; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    // Arena floor
    ctx.fillStyle = '#232b3e';
    ctx.fillRect(0, this.floorY, this.width, this.height - this.floorY);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, this.floorY, this.width, 3);

    // Targets
    for (const t of this.targets) {
      const r = t.radius + Math.sin(t.pulse) * 2;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = t.hue;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = t.hue;
      ctx.fill();
      ctx.restore();
    }

    // Projectiles
    for (const p of this.projectiles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    // Squishy White Bean Character
    ctx.save();
    ctx.translate(this.player.x, this.player.y + this.player.radius);
    ctx.scale(this.player.scaleX.value, this.player.scaleY.value);
    ctx.translate(0, -this.player.radius);

    // Soft shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, this.player.radius + 2, 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bean body
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-20, -28, 40, 52, 20);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    // Eyes
    const eyeOffsetX = this.player.facing * 5;
    const isBlinking = this.player.blinkTimer < 0;
    ctx.fillStyle = '#0f172a';
    if (isBlinking) {
      ctx.fillRect(eyeOffsetX - 9, -9, 6, 2);
      ctx.fillRect(eyeOffsetX + 3, -9, 6, 2);
    } else {
      ctx.beginPath();
      ctx.arc(eyeOffsetX - 6, -9, 3.2, 0, Math.PI * 2);
      ctx.arc(eyeOffsetX + 6, -9, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Blaster arm
    ctx.save();
    ctx.translate(0, -4);
    ctx.rotate(this.player.aimAngle);
    const recoilOffset = -this.player.recoil * 6;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(10 + recoilOffset, -5, 22, 10, 5);
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score text
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / 0.75);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Crosshair
    if (this.hud.phase === 'playing') {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.pointerX, this.pointerY, 11, 0, Math.PI * 2);
      ctx.moveTo(this.pointerX - 16, this.pointerY);
      ctx.lineTo(this.pointerX - 6, this.pointerY);
      ctx.moveTo(this.pointerX + 6, this.pointerY);
      ctx.lineTo(this.pointerX + 16, this.pointerY);
      ctx.moveTo(this.pointerX, this.pointerY - 16);
      ctx.lineTo(this.pointerX, this.pointerY - 6);
      ctx.moveTo(this.pointerX, this.pointerY + 6);
      ctx.lineTo(this.pointerX, this.pointerY + 16);
      ctx.stroke();
    }

    ctx.restore();
  }
}`,

  'src/App.tsx': `import React, { useEffect, useRef, useState } from 'react';
import { TargetRushEngine } from './game/engine';
import { GameHUDState } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<TargetRushEngine | null>(null);
  const [hud, setHud] = useState<GameHUDState>({
    phase: 'ready',
    score: 0,
    highScore: 0,
    timeLeft: 10.0,
    combo: 0,
    shotsHit: 0,
    shotsFired: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new TargetRushEngine(canvas, setHud);
    engineRef.current = engine;
    engine.startLoop();

    const onResize = () => engine.resize();
    const onKeyDown = (e: KeyboardEvent) => engine.setKey(e.code, true);
    const onKeyUp = (e: KeyboardEvent) => engine.setKey(e.code, false);

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      engine.destroy();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>, down?: boolean) => {
    const rect = e.currentTarget.getBoundingClientRect();
    engineRef.current?.setPointer(e.clientX - rect.left, e.clientY - rect.top, down);
  };

  const accuracy = hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0;

  return (
    <div className="relative w-full h-screen bg-[#0e1017] text-white overflow-hidden">
      <canvas
        ref={canvasRef}
        onPointerMove={(e) => handlePointer(e)}
        onPointerDown={(e) => handlePointer(e, true)}
        onPointerUp={(e) => handlePointer(e, false)}
        onPointerLeave={(e) => handlePointer(e, false)}
        className="w-full h-full block"
      />

      {/* Top HUD */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 flex items-center justify-between px-5 py-4">
        <div className="bg-slate-900/80 backdrop-blur border border-white/10 rounded-xl px-4 py-2">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">Score</div>
          <div className="text-2xl font-bold tabular-nums text-white">{hud.score}</div>
        </div>

        <div className="bg-slate-900/85 backdrop-blur border border-sky-400/30 rounded-xl px-5 py-2 text-center">
          <div className="text-[11px] text-sky-300 uppercase tracking-wider">Time</div>
          <div className={\`text-2xl font-bold tabular-nums \${hud.timeLeft <= 3 ? 'text-rose-400' : 'text-sky-300'}\`}>
            {hud.timeLeft.toFixed(1)}s
          </div>
        </div>

        <div className="bg-slate-900/80 backdrop-blur border border-white/10 rounded-xl px-4 py-2 text-right">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">Combo / Best</div>
          <div className="text-lg font-semibold tabular-nums text-amber-300">
            x{Math.max(1, hud.combo)} · {hud.highScore}
          </div>
        </div>
      </div>

      {/* Ready Overlay */}
      {hud.phase === 'ready' && (
        <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#181b26] border border-white/15 rounded-2xl p-6 text-center shadow-2xl">
            <h1 className="text-2xl font-bold text-white mb-2">10-Second Target Shooter</h1>
            <p className="text-sm text-slate-300 mb-5">
              Move with <span className="font-semibold text-white">A / D</span>, jump with <span className="font-semibold text-white">Space</span>, and aim + click or tap targets to rack up combos in 10 seconds.
            </p>
            <button
              onClick={() => engineRef.current?.startGame()}
              className="w-full py-3 px-6 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-base transition-colors cursor-pointer"
            >
              Start 10s Rush
            </button>
          </div>
        </div>
      )}

      {/* Ended Overlay */}
      {hud.phase === 'ended' && (
        <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#181b26] border border-white/15 rounded-2xl p-6 text-center shadow-2xl">
            <div className="text-xs uppercase tracking-wider text-sky-400 mb-1">Time&apos;s Up</div>
            <h2 className="text-3xl font-bold text-white mb-4 tabular-nums">{hud.score} pts</h2>
            <div className="grid grid-cols-3 gap-3 mb-5 text-sm">
              <div className="bg-slate-900/70 rounded-xl p-3 border border-white/10">
                <div className="text-slate-400 text-xs">Hits</div>
                <div className="font-bold tabular-nums mt-0.5">{hud.shotsHit}</div>
              </div>
              <div className="bg-slate-900/70 rounded-xl p-3 border border-white/10">
                <div className="text-slate-400 text-xs">Accuracy</div>
                <div className="font-bold tabular-nums mt-0.5">{accuracy}%</div>
              </div>
              <div className="bg-slate-900/70 rounded-xl p-3 border border-white/10">
                <div className="text-slate-400 text-xs">Best</div>
                <div className="font-bold tabular-nums text-amber-300 mt-0.5">{hud.highScore}</div>
              </div>
            </div>
            <button
              onClick={() => engineRef.current?.startGame()}
              className="w-full py-3 px-6 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-base transition-colors cursor-pointer"
            >
              Play Again
            </button>
          </div>
        </div>
      )}

      {/* Mobile Jump Button */}
      {hud.phase === 'playing' && (
        <div className="absolute bottom-4 left-4 flex gap-2 md:hidden">
          <button
            onPointerDown={() => engineRef.current?.setKey('KeyA', true)}
            onPointerUp={() => engineRef.current?.setKey('KeyA', false)}
            className="px-4 py-3 rounded-xl bg-slate-800/80 border border-white/15 text-sm font-semibold"
          >
            Left
          </button>
          <button
            onPointerDown={() => engineRef.current?.setKey('KeyD', true)}
            onPointerUp={() => engineRef.current?.setKey('KeyD', false)}
            className="px-4 py-3 rounded-xl bg-slate-800/80 border border-white/15 text-sm font-semibold"
          >
            Right
          </button>
          <button
            onPointerDown={() => engineRef.current?.jump()}
            className="px-4 py-3 rounded-xl bg-sky-500/90 text-slate-950 text-sm font-bold"
          >
            Jump
          </button>
        </div>
      )}
    </div>
  );
}`,
};

export function createPreloadedDemoProject(): ProjectRecord {
  const now = Date.now();
  const editedFiles = Object.keys(SQUISHY_TARGET_RUSH_FILES).map((path) => ({
    path,
    action: 'created' as const,
    addedLines: SQUISHY_TARGET_RUSH_FILES[path].split('\n').length,
    removedLines: 0,
  }));

  return {
    id: 'demo-squishy-target-rush',
    name: 'Squishy Target Rush',
    framework: 'Canvas 2D Game',
    files: { ...SQUISHY_TARGET_RUSH_FILES },
    lastModelId: 'puter:claude-sonnet-4',
    lastDurationMs: 121000,
    systemInstruction:
      'Build responsive, 60fps HTML5 Canvas / React games with tactile spring physics, clean HUD, and zero runtime errors.',
    createdAt: now - 180000,
    updatedAt: now - 60000,
    actionHistory: [
      {
        id: 'act-demo-1',
        timestamp: now - 60000,
        editedFiles,
        built: true,
        buildStatus: 'success',
        buildMessage: 'Built 8 virtual modules cleanly with zero runtime errors.',
      },
    ],
    messages: [
      {
        id: 'msg-demo-user',
        role: 'user',
        content:
          'Build a 10-second target shooter game with a squishy white bean character, spring jump physics, floating targets, combo scoring, and a restart screen.',
        timestamp: now - 180000,
      },
      {
        id: 'msg-demo-ai',
        role: 'assistant',
        modelName: 'Claude Sonnet 4',
        providerLabel: 'Puter.js Free',
        durationMs: 121000,
        timestamp: now - 60000,
        editedFiles,
        content: `I have created the **10-Second Target Shooter** game, closely replicating the visual style, physics, and gameplay mechanics from your reference images:

- **Squishy & Bouncy Player Physics:** Built a white bean character with dynamic squash-and-stretch springs that stretch vertically when jumping, compress on landing, and recoil when firing.
- **10-Second Arcade Loop:** Added floating multi-tier targets, combo multipliers, directional burst particles, Web Audio sound effects, and an instant **Play Again** summary screen.
- **Desktop & Touch Controls:** Move with \`A\` / \`D\` (or Arrow keys), jump with \`Space\`, and aim + click/tap anywhere to fire.`,
      },
    ],
  };
}
