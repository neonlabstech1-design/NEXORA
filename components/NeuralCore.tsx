'use client';
import { useEffect, useRef, type MutableRefObject } from 'react';

export type CoreMode = 'idle' | 'listening' | 'thinking' | 'speaking';
const colors: Record<CoreMode, [number, number, number]> = {
  idle: [139, 112, 240], listening: [64, 210, 255], thinking: [190, 120, 255], speaking: [255, 130, 200],
};

/** Rede neural animada (visualização). `level` de 0 a 1 faz a rede pulsar com o som. */
export function NeuralCore({ mode, level, nodes = 150, still = false }: {
  mode: CoreMode; level?: MutableRefObject<number>; nodes?: number; still?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  useEffect(() => {
    const canvas = ref.current!, g = canvas.getContext('2d');
    if (!g) return;
    const reduced = still || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const points = Array.from({ length: nodes }, (_, i) => {
      const y = 1 - 2 * (i + .5) / nodes, r = Math.sqrt(1 - y * y), a = i * 2.39996, depth = i % 4 ? 1 : .62;
      return [Math.cos(a) * r * depth, y * depth, Math.sin(a) * r * depth];
    });
    const edges: [number, number][] = [];
    points.forEach((p, i) => points
      .map((q, j) => [j, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2])
      .filter(([j]) => j > i).sort((a, b) => a[1] - b[1]).slice(0, 3).forEach(([j]) => edges.push([i, j])));
    const pulses = Array.from({ length: Math.round(nodes / 5) }, (_, i) => ({ edge: (i * 37) % edges.length, t: Math.random() }));
    let frame = 0, last = performance.now(), time = 0, energy = 0;
    const color = [...colors[modeRef.current]];
    function draw(now: number) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      const m = modeRef.current;
      const target = Math.max(level?.current || 0, m === 'thinking' ? .35 : 0);
      energy += (target - energy) * Math.min(1, dt * 9);
      time += dt * (m === 'thinking' ? 2.6 : m === 'idle' ? .6 : 1.1);
      colors[m].forEach((c, i) => { color[i] += (c - color[i]) * Math.min(1, dt * 5); });
      const size = canvas.clientWidth, dpr = Math.min(2, devicePixelRatio || 1);
      if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
      g!.setTransform(dpr, 0, 0, dpr, 0, 0);
      g!.clearRect(0, 0, size, size);
      const rgb = color.map(Math.round).join(','), half = size / 2, radius = size * .33;
      const glow = g!.createRadialGradient(half, half, 0, half, half, radius * (1 + energy * .5));
      glow.addColorStop(0, `rgba(${rgb},${.28 + energy * .3})`); glow.addColorStop(1, `rgba(${rgb},0)`);
      g!.fillStyle = glow; g!.fillRect(0, 0, size, size);
      const sin = Math.sin(time * .35), cos = Math.cos(time * .35), tilt = Math.sin(time * .2) * .35;
      const flat = points.map(([x, y, z], i) => {
        const wave = 1 + energy * .28 * Math.sin(time * 7 + i * 1.7) + energy * .12;
        const rx = x * cos - z * sin, rz = x * sin + z * cos;
        const ry = y * Math.cos(tilt) - rz * Math.sin(tilt), depth = y * Math.sin(tilt) + rz * Math.cos(tilt);
        const scale = radius * wave * (1 + depth * .16);
        return [half + rx * scale, half + ry * scale, (depth + 1) / 2];
      });
      g!.lineWidth = 1;
      for (const [a, b] of edges) {
        g!.strokeStyle = `rgba(${rgb},${.07 + (flat[a][2] + flat[b][2]) * .14 + energy * .15})`;
        g!.beginPath(); g!.moveTo(flat[a][0], flat[a][1]); g!.lineTo(flat[b][0], flat[b][1]); g!.stroke();
      }
      for (const [x, y, d] of flat) {
        g!.fillStyle = `rgba(${rgb},${.3 + d * .7})`;
        g!.beginPath(); g!.arc(x, y, size * (.002 + d * .004) * (1 + energy), 0, 7); g!.fill();
      }
      g!.fillStyle = '#fff';
      for (const p of pulses) {
        p.t += dt * (.5 + energy * 2.5 + (m === 'thinking' ? 1.2 : 0));
        if (p.t > 1) { p.t = 0; p.edge = Math.floor(Math.random() * edges.length); }
        const [a, b] = edges[p.edge];
        g!.globalAlpha = .25 + flat[a][2] * .7;
        g!.beginPath(); g!.arc(flat[a][0] + (flat[b][0] - flat[a][0]) * p.t, flat[a][1] + (flat[b][1] - flat[a][1]) * p.t, size * .0036, 0, 7); g!.fill();
      }
      g!.globalAlpha = 1;
      // anéis do painel
      for (const [r, speed, arc, width] of [[.42, .5, 1.7, 2], [.455, -.3, .9, 1], [.485, .15, 4.6, .6]]) {
        g!.strokeStyle = `rgba(${rgb},.55)`; g!.lineWidth = width;
        for (let k = 0; k < 2; k++) { g!.beginPath(); g!.arc(half, half, size * r, time * speed + k * Math.PI, time * speed + k * Math.PI + Math.min(arc, 2.6)); g!.stroke(); }
      }
      if (!reduced) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [level, nodes, still]);
  return <canvas ref={ref} className="neural" aria-hidden="true"/>;
}
