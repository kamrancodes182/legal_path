"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../lib/LanguageContext";
import { WORLD_DOTS, MAP_W, MAP_H, LAT_TOP, LAT_BOTTOM } from "../lib/worldDots";
import Reveal from "./Reveal";

const project = (lon, lat) => ({
  x: ((lon + 180) / 360) * MAP_W,
  y: ((LAT_TOP - lat) / (LAT_TOP - LAT_BOTTOM)) * MAP_H,
});

const REGIONS = [
  { id: "pk", lon: 74.35, lat: 31.55, hub: true },
  { id: "uk", lon: -0.13, lat: 51.5 },
  { id: "ae", lon: 55.3, lat: 25.2 },
  { id: "sa", lon: 46.7, lat: 24.7 },
  { id: "us", lon: -74.0, lat: 40.7 },
  { id: "ca", lon: -79.4, lat: 43.7 },
  { id: "au", lon: 151.2, lat: -33.9 },
].map((r) => ({ ...r, ...project(r.lon, r.lat) }));

const HUB = REGIONS[0];
const BANDS = 60;
const DOT_COUNT = WORLD_DOTS.length / 2;

// curved route from the hub to a region
function arcPath(a, b) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${(my - dist * 0.3).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/**
 * The dotted world map. Dots are pushed away from the cursor and spring back when it leaves.
 * Drawn on a canvas so ~3,900 dots stay smooth.
 */
function DotField({ wrapRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const baseX = new Float32Array(DOT_COUNT);
    const baseY = new Float32Array(DOT_COUNT);
    const offX = new Float32Array(DOT_COUNT);
    const offY = new Float32Array(DOT_COUNT);
    const velX = new Float32Array(DOT_COUNT);
    const velY = new Float32Array(DOT_COUNT);
    const bandOf = new Uint8Array(DOT_COUNT);
    const bandLists = Array.from({ length: BANDS }, () => []);
    for (let i = 0; i < DOT_COUNT; i++) {
      const b = Math.min(BANDS - 1, Math.floor((WORLD_DOTS[2 * i] / MAP_W) * BANDS));
      bandOf[i] = b;
      bandLists[b].push(i);
    }

    let W = 1;
    let H = 1;
    let scale = 1;
    const pointer = { x: -9999, y: -9999 };

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scale = W / MAP_W;
      for (let i = 0; i < DOT_COUNT; i++) {
        baseX[i] = WORLD_DOTS[2 * i] * scale;
        baseY[i] = WORLD_DOTS[2 * i + 1] * scale;
      }
    };

    const onMove = (e) => {
      const r = wrap.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
    };
    const onLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerdown", onMove);
    wrap.addEventListener("pointerleave", onLeave);
    wrap.addEventListener("pointercancel", onLeave);

    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(wrap);

    let raf = 0;
    let last = 0;
    const TAU = Math.PI * 2;

    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) {
        last = t;
        return;
      }
      const dt = Math.min(2, last ? (t - last) / 16.67 : 1);
      last = t;

      ctx.clearRect(0, 0, W, H);
      const R = Math.max(70, W * 0.09); // reach of the cursor
      const R2 = R * R;
      const rBase = Math.max(0.9, 1.9 * scale);
      const hot = [];

      for (let b = 0; b < BANDS; b++) {
        ctx.globalAlpha = reduce ? 0.7 : 0.55 + 0.35 * Math.sin(t * 0.0012 - b * 0.3);
        ctx.fillStyle = "#c9b98a";
        ctx.beginPath();
        const list = bandLists[b];
        for (let k = 0; k < list.length; k++) {
          const i = list[k];
          if (!reduce) {
            const x = baseX[i] + offX[i];
            const y = baseY[i] + offY[i];
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const d2 = dx * dx + dy * dy;
            let fx = 0;
            let fy = 0;
            if (d2 < R2 && d2 > 0.01) {
              const d = Math.sqrt(d2);
              const f = 1 - d / R;
              const push = f * f * 1.9;
              fx = (dx / d) * push;
              fy = (dy / d) * push;
            }
            velX[i] = (velX[i] + fx * dt - offX[i] * 0.04 * dt) * Math.pow(0.91, dt);
            velY[i] = (velY[i] + fy * dt - offY[i] * 0.04 * dt) * Math.pow(0.91, dt);
            offX[i] += velX[i] * dt;
            offY[i] += velY[i] * dt;
          }
          const px = baseX[i] + offX[i];
          const py = baseY[i] + offY[i];
          if (Math.abs(offX[i]) + Math.abs(offY[i]) > 2) {
            hot.push(px, py);
          } else {
            ctx.moveTo(px + rBase, py);
            ctx.arc(px, py, rBase, 0, TAU);
          }
        }
        ctx.fill();
      }

      // dots that have been pushed aside light up gold
      if (hot.length) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#c29b3a";
        ctx.beginPath();
        const rHot = rBase * 1.35;
        for (let k = 0; k < hot.length; k += 2) {
          ctx.moveTo(hot[k] + rHot, hot[k + 1]);
          ctx.arc(hot[k], hot[k + 1], rHot, 0, TAU);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerdown", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
      wrap.removeEventListener("pointercancel", onLeave);
    };
  }, [wrapRef]);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}

export default function GlobalReach() {
  const { t } = useLanguage();
  const [selected, setSelected] = useState("pk");
  const userPicked = useRef(false);
  const wrapRef = useRef(null);

  // cycle through the regions until the visitor picks one
  useEffect(() => {
    const id = setInterval(() => {
      if (userPicked.current) return;
      setSelected((cur) => {
        const i = REGIONS.findIndex((r) => r.id === cur);
        return REGIONS[(i + 1) % REGIONS.length].id;
      });
    }, 4200);
    return () => clearInterval(id);
  }, []);

  const choose = (id) => {
    userPicked.current = true;
    setSelected(id);
  };

  const active = REGIONS.find((r) => r.id === selected) || HUB;

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#f4ecd0] to-[#f7f3e8] py-24">
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-[#c29b3a]/10 blur-3xl" />

      <div className="relative mx-auto max-w-6xl px-6 lg:px-12">
        <Reveal className="text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-[#876622]">{t("home.global.kicker")}</p>
          <h2 className="lp-font-display text-4xl font-medium text-[#1b1b1b] lg:text-5xl">{t("home.global.title")}</h2>
          <p className="mx-auto mt-4 max-w-2xl text-gray-500">{t("home.global.subtitle")}</p>
        </Reveal>

        {/* dotted world map: move the cursor over it and the dots spread apart */}
        <Reveal delay={150} className="mx-auto mt-12 w-full">
          <div ref={wrapRef} className="relative w-full touch-pan-y">
            <DotField wrapRef={wrapRef} />

            <svg
              viewBox={`0 0 ${MAP_W} ${MAP_H}`}
              className="relative block h-auto w-full overflow-visible"
              role="img"
              aria-label={t("home.global.mapLabel")}
            >
              {/* routes from the hub */}
              {REGIONS.slice(1).map((r) => (
                <path
                  key={r.id}
                  d={arcPath(HUB, r)}
                  fill="none"
                  stroke="#c29b3a"
                  strokeLinecap="round"
                  strokeWidth={r.id === selected ? 1.8 : 1}
                  opacity={r.id === selected ? 0.95 : 0.3}
                  className="lp-arc"
                  style={{ transition: "opacity 0.6s ease, stroke-width 0.6s ease" }}
                />
              ))}

              {/* markers */}
              {REGIONS.map((r, i) => {
                const isActive = r.id === selected;
                return (
                  <g key={r.id} transform={`translate(${r.x.toFixed(1)} ${r.y.toFixed(1)})`}>
                    <circle r="7" fill="#c29b3a" opacity="0.5" className="lp-ping" style={{ animationDelay: `${i * 0.35}s` }} />
                    {isActive && <circle r="11" fill="none" stroke="#c29b3a" strokeWidth="1.4" opacity="0.8" />}
                    <circle r={r.hub ? 5.2 : 3.6} fill={r.hub ? "#664d1a" : "#c29b3a"} stroke="#fff" strokeWidth="1.6" />
                    <circle r="16" fill="transparent" className="cursor-pointer" onClick={() => choose(r.id)} />
                  </g>
                );
              })}
            </svg>

            {/* popup card for the highlighted region */}
            <div
              key={active.id}
              className="animate-scale-in pointer-events-none absolute z-10"
              style={{
                left: `${(active.x / MAP_W) * 100}%`,
                top: `${(active.y / MAP_H) * 100}%`,
                transform: "translate(-50%, calc(-100% - 18px))",
              }}
            >
              <div className="relative min-w-[130px] rounded-xl border border-[#e8dfc6] bg-white px-4 py-2.5 text-center shadow-[0_14px_30px_-12px_rgba(107,77,20,0.55)]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#876622]">{t(`home.global.regions.${active.id}`)}</p>
                <p className="text-sm font-semibold text-[#1b1b1b]">{t(`home.global.cities.${active.id}`)}</p>
                <p className="mt-0.5 hidden text-[10px] text-gray-500 sm:block">{t("home.global.cardLine")}</p>
                <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-[#e8dfc6] bg-white" />
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
