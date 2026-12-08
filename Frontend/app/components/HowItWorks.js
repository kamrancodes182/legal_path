"use client";

import { useRouter } from "next/navigation";
import { FileText, Users, MessageSquare, MessagesSquare, CalendarCheck, Scale, Search, Briefcase } from "lucide-react";
import { isLoggedIn } from "@/lib/api";
import { useLanguage } from "../lib/LanguageContext";
import Reveal from "./Reveal";

// the scene is drawn in a 1000 x 640 box; nodes are positioned in percentages of it
const SCENE_W = 1000;
const SCENE_H = 670;
const NODES = [
  { key: "docs", icon: FileText, route: "/document-analysis", x: 100, top: 112 },
  { key: "lawyers", icon: Users, route: "/find-lawyers", x: 290, top: 62 },
  { key: "ai", icon: MessageSquare, route: "/ai-qa", x: 500, top: 14 },
  { key: "chat", icon: MessagesSquare, route: "/chat", x: 710, top: 62 },
  { key: "appts", icon: CalendarCheck, route: "/appointments", x: 900, top: 112 },
];
const NODE = 96; // card size in scene units
const STARTS = [310, 405, 500, 595, 690]; // where the curves begin, under the title
const CURVE_TOP = 388;
const DROP_END = 250; // the thin lines fade out above the title
const LOGO_TOP = 574;

const STEPS = [
  { icon: Search, key: "s1" },
  { icon: Scale, key: "s2" },
  { icon: Briefcase, key: "s3" },
];

export default function HowItWorks() {
  const router = useRouter();
  const { t } = useLanguage();

  const go = (path) => {
    if (!isLoggedIn()) {
      router.push(`/login?next=${encodeURIComponent(path)}`);
      return;
    }
    router.push(path);
  };

  const pct = (v, total) => `${(v / total) * 100}%`;
  const nodeBottom = (n) => n.top + NODE;

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#f7f3e8] via-[#f7f3e8] to-[#f4ecd0] py-24">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[40rem] w-[40rem] -translate-x-1/2 rounded-full bg-[#c29b3a]/10 blur-3xl" />

      <div className="relative mx-auto max-w-5xl px-6 lg:px-12">
        <Reveal className="mb-6 text-center md:mb-2">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#876622]">{t("home.howKicker")}</p>
        </Reveal>

        {/* ================= desktop: tools converge on the logo ================= */}
        <Reveal className="mt-8 hidden md:block">
          <div className="relative mx-auto w-full max-w-[1000px]" style={{ aspectRatio: `${SCENE_W} / ${SCENE_H}` }}>
            <svg
              viewBox={`0 0 ${SCENE_W} ${SCENE_H}`}
              className="absolute inset-0 h-full w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                {NODES.map((n, i) => (
                  <linearGradient key={n.key} id={`hw-drop-${i}`} gradientUnits="userSpaceOnUse" x1={n.x} y1={nodeBottom(n)} x2={n.x} y2={DROP_END}>
                    <stop offset="0" stopColor="#c29b3a" stopOpacity="0.95" />
                    <stop offset="1" stopColor="#c29b3a" stopOpacity="0.05" />
                  </linearGradient>
                ))}
                {STARTS.map((sx, i) => (
                  <linearGradient key={i} id={`hw-curve-${i}`} gradientUnits="userSpaceOnUse" x1="0" y1={CURVE_TOP} x2="0" y2={LOGO_TOP}>
                    <stop offset="0" stopColor="#d4c9ac" stopOpacity="0.15" />
                    <stop offset="0.35" stopColor="#c29b3a" />
                    <stop offset="0.75" stopColor="#c4623a" />
                    <stop offset="1" stopColor="#8a2a38" />
                  </linearGradient>
                ))}
              </defs>

              {/* thin lines dropping from each tool */}
              {NODES.map((n, i) => (
                <line key={n.key} x1={n.x} y1={nodeBottom(n)} x2={n.x} y2={DROP_END} stroke={`url(#hw-drop-${i})`} strokeWidth="1.6" />
              ))}

              {/* curves that gather into the logo */}
              {STARTS.map((sx, i) => {
                const d = `M ${sx} ${CURVE_TOP} C ${sx} ${CURVE_TOP + 95}, 500 ${LOGO_TOP - 85}, 500 ${LOGO_TOP}`;
                return (
                  <g key={i}>
                    <path d={d} fill="none" stroke={`url(#hw-curve-${i})`} strokeWidth="1.6" strokeLinecap="round" />
                    <path
                      d={d}
                      fill="none"
                      stroke="#fff"
                      strokeOpacity="0.9"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      className="lp-flowdown"
                      style={{ animationDelay: `${i * 0.7}s` }}
                    />
                  </g>
                );
              })}
            </svg>

            {/* tool cards */}
            {NODES.map((n, i) => {
              const Icon = n.icon;
              return (
                <button
                  key={n.key}
                  type="button"
                  onClick={() => go(n.route)}
                  className="lp-node group absolute aspect-square rounded-2xl border border-[#e8dfc6] bg-white shadow-[0_14px_30px_-14px_rgba(107,77,20,0.45)] ring-4 ring-white/70 transition-all duration-300 hover:scale-105 hover:border-[#c29b3a] hover:shadow-[0_22px_40px_-14px_rgba(168,129,44,0.6)]"
                  style={{
                    left: pct(n.x, SCENE_W),
                    marginLeft: pct(-NODE / 2, SCENE_W), // centres the card without using translate (the float animation owns it)
                    top: pct(n.top, SCENE_H),
                    width: pct(NODE, SCENE_W),
                    animationDelay: `${i * 0.5}s`,
                  }}
                >
                  <span className="flex h-full w-full flex-col items-center justify-center gap-2">
                    <Icon className="h-7 w-7 text-[#a8812c] transition-transform duration-300 group-hover:scale-110" />
                    <span className="text-xs font-semibold text-[#1b1b1b]">{t(`home.how.nodes.${n.key}`)}</span>
                  </span>
                </button>
              );
            })}

            {/* title in the gap between the tools and the curves */}
            <div
              className="absolute left-1/2 -translate-x-1/2 text-center"
              style={{ top: pct(262, SCENE_H), width: "94%" }}
            >
              <h2 className="lp-font-display whitespace-nowrap text-[clamp(1.5rem,3.3vw,2.5rem)] font-light leading-tight text-[#1b1b1b]">
                {t("home.how.title")}
              </h2>
              <p className="mx-auto mt-3 max-w-md text-[clamp(0.7rem,1.1vw,0.9rem)] leading-relaxed text-gray-500">
                {t("home.how.subtitle")}
              </p>
            </div>

            {/* the logo everything flows into */}
            <div className="absolute left-1/2 -translate-x-1/2" style={{ top: pct(LOGO_TOP, SCENE_H) }}>
              <div className="relative">
                <span className="lp-glow absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-[#ddc476] via-[#c4623a] to-[#8a2a38] opacity-60 blur-xl" />
                <span className="relative flex h-[5.2rem] w-[5.2rem] items-center justify-center rounded-[1.4rem] bg-white shadow-[0_18px_40px_-12px_rgba(138,42,56,0.55)] ring-1 ring-[#e8dfc6]">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ddc476] via-[#c29b3a] to-[#876622] text-[#1c1914]">
                    <Scale className="h-6 w-6" />
                  </span>
                </span>
              </div>
            </div>
          </div>
        </Reveal>

        {/* ================= phones: simple version ================= */}
        <Reveal className="md:hidden">
          <h2 className="lp-font-display text-center text-3xl font-light text-[#1b1b1b]">{t("home.how.title")}</h2>
          <p className="mx-auto mt-3 max-w-sm text-center text-sm text-gray-500">{t("home.how.subtitle")}</p>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {NODES.map((n) => {
              const Icon = n.icon;
              return (
                <button
                  key={n.key}
                  type="button"
                  onClick={() => go(n.route)}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-[#e8dfc6] bg-white px-2 py-4 shadow-md"
                >
                  <Icon className="h-6 w-6 text-[#a8812c]" />
                  <span className="text-[11px] font-semibold text-[#1b1b1b]">{t(`home.how.nodes.${n.key}`)}</span>
                </button>
              );
            })}
          </div>
          <div className="mx-auto mt-8 flex h-12 w-px bg-gradient-to-b from-[#c29b3a] to-[#8a2a38]" />
          <div className="mx-auto -mt-1 flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-[0_14px_30px_-10px_rgba(138,42,56,0.5)] ring-1 ring-[#e8dfc6]">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#ddc476] to-[#876622] text-[#1c1914]">
              <Scale className="h-5 w-5" />
            </span>
          </div>
        </Reveal>

        {/* ================= the three steps ================= */}
        <div className="mt-14 grid gap-6 md:mt-10 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, key }, i) => (
            <Reveal key={key} delay={i * 120}>
              <div className="relative h-full rounded-3xl border border-[#e8dfc6] bg-white p-7 text-center transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
                <span className="absolute -top-4 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-sm font-bold text-[#1c1914] shadow-lg">
                  {i + 1}
                </span>
                <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4ecd0] text-[#876622]">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mb-2 text-lg font-semibold">{t(`home.steps.${key}.title`)}</h3>
                <p className="text-sm leading-relaxed text-gray-600">{t(`home.steps.${key}.desc`)}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
