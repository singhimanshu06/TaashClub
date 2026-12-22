import { useEffect, useRef } from "react";

export type CelebrationMode = "winner" | "loser" | "middle" | "tie";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  opacity: number;
  life: number;
  maxLife: number;
  kind: "ribbon" | "suit" | "emoji";
  color?: string;
  glyph?: string;
  wobblePhase: number;
  wobbleSpeed: number;
}

const GOLD_COLORS = ["#f6d365", "#ffd97a", "#e9c46a", "#7fe0a3", "#ff6b6b", "#ffffff"];
const SUITS = [
  { glyph: "♠", color: "#f2efe6" },
  { glyph: "♥", color: "#ff5c5c" },
  { glyph: "♣", color: "#f2efe6" },
  { glyph: "♦", color: "#ff5c5c" },
];
const LOSER_EMOJIS = ["🤡", "😭", "🤡", "😢", "😂", "😭"];

/**
 * Full-viewport transparent canvas overlay that runs a ~4s celebration:
 *  - "winner" / "tie": gold ribbons + card suits bursting from the sides & top
 *  - "loser": playful rain of clown & crying emojis tumbling down
 * Respects prefers-reduced-motion and cleans up automatically when done.
 */
export default function GameOverCelebration({
  mode,
  onDone,
}: {
  mode: CelebrationMode;
  onDone?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      onDone?.();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      if (!canvas || !ctx) return;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    const particles: Particle[] = [];

    if (mode === "loser") {
      // Staggered shower of clown & crying emojis falling from above the viewport.
      const count = width < 520 ? 34 : 52;
      for (let i = 0; i < count; i++) {
        const glyph = LOSER_EMOJIS[i % LOSER_EMOJIS.length];
        particles.push({
          x: Math.random() * width,
          y: -30 - Math.random() * height * 0.85,
          vx: (Math.random() - 0.5) * 45,
          vy: 130 + Math.random() * 140,
          size: 24 + Math.random() * 18,
          rotation: (Math.random() - 0.5) * 0.7,
          vRot: (Math.random() - 0.5) * 2.6,
          opacity: 1,
          life: 0,
          maxLife: 3.4 + Math.random() * 1.4,
          kind: "emoji",
          glyph,
          wobblePhase: Math.random() * Math.PI * 2,
          wobbleSpeed: 2.2 + Math.random() * 2.4,
        });
      }
    } else if (mode === "middle") {
      // Cheerful thumbs-up emojis drifting upward across the screen.
      const count = width < 520 ? 28 : 42;
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: height * 0.55 + Math.random() * height * 0.75,
          vx: (Math.random() - 0.5) * 50,
          vy: -(140 + Math.random() * 140),
          size: 24 + Math.random() * 16,
          rotation: (Math.random() - 0.5) * 0.45,
          vRot: (Math.random() - 0.5) * 1.6,
          opacity: 1,
          life: 0,
          maxLife: 3.0 + Math.random() * 1.4,
          kind: "emoji",
          glyph: "👍",
          wobblePhase: Math.random() * Math.PI * 2,
          wobbleSpeed: 2.0 + Math.random() * 2.2,
        });
      }
    } else {
      // Winner / tie: confetti cannons from left & right + gentle top cascade.
      const count = mode === "tie" ? 45 : width < 520 ? 70 : 105;
      for (let i = 0; i < count; i++) {
        const fromSide = i < count * 0.65;
        const leftSide = i % 2 === 0;
        const isSuit = i % 4 === 0;
        const suit = SUITS[Math.floor(i / 4) % SUITS.length];
        const x = fromSide
          ? leftSide
            ? -10
            : width + 10
          : Math.random() * width;
        const y = fromSide
          ? height * (0.25 + Math.random() * 0.45)
          : -15 - Math.random() * 120;
        const vx = fromSide
          ? (leftSide ? 1 : -1) * (240 + Math.random() * 340)
          : (Math.random() - 0.5) * 120;
        const vy = fromSide
          ? -(260 + Math.random() * 320)
          : 70 + Math.random() * 140;

        particles.push({
          x,
          y,
          vx,
          vy,
          size: isSuit ? 16 + Math.random() * 10 : 7 + Math.random() * 6,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 9,
          opacity: 1,
          life: 0,
          maxLife: 2.8 + Math.random() * 1.5,
          kind: isSuit ? "suit" : "ribbon",
          color: isSuit ? suit.color : GOLD_COLORS[i % GOLD_COLORS.length],
          glyph: isSuit ? suit.glyph : undefined,
          wobblePhase: Math.random() * Math.PI * 2,
          wobbleSpeed: 3 + Math.random() * 3,
        });
      }
    }

    let rafId = 0;
    let last = performance.now();

    function frame(now: number) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      let alive = 0;
      const gravity = mode === "loser" ? 95 : mode === "middle" ? -25 : 460;
      const drag = mode === "loser" || mode === "middle" ? 0.995 : 0.985;

      for (const p of particles) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;

        p.vx *= drag;
        p.vy += gravity * dt;
        p.wobblePhase += p.wobbleSpeed * dt;
        p.x += (p.vx + Math.sin(p.wobblePhase) * (mode === "loser" ? 38 : 28)) * dt;
        p.y += p.vy * dt;
        // Keep thumbs-up upright with a gentle sway so they never flip upside-down.
        if (mode === "middle") {
          p.rotation = Math.sin(p.wobblePhase) * 0.24;
        } else {
          p.rotation += p.vRot * dt;
        }

        // Fade out gently over the last 30% of lifetime.
        const progress = p.life / p.maxLife;
        p.opacity = progress > 0.7 ? Math.max(0, 1 - (progress - 0.7) / 0.3) : 1;

        if (mode === "middle" ? p.y < -60 : p.y > height + 60) continue;
        alive++;

        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);

        if (p.kind === "emoji" && p.glyph) {
          ctx.font = `${p.size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(p.glyph, 0, 0);
        } else if (p.kind === "suit" && p.glyph) {
          ctx.font = `700 ${p.size}px Georgia, serif`;
          ctx.fillStyle = p.color ?? "#ffd97a";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(p.glyph, 0, 0);
        } else {
          // Tumbling confetti ribbon
          const scaleY = 0.35 + 0.65 * Math.abs(Math.cos(p.wobblePhase * 1.4));
          ctx.scale(1, scaleY);
          ctx.fillStyle = p.color ?? "#ffd97a";
          ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        }

        ctx.restore();
      }

      if (alive > 0) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        onDone?.();
      }
    }

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [mode, onDone]);

  return <canvas ref={canvasRef} className="celebration-canvas" aria-hidden="true" />;
}
