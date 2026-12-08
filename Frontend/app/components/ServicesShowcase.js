"use client";

import { useRouter } from "next/navigation";
import { MessageSquare, FileSearch, FileCheck, Users, Calculator, MapPin, ArrowRight } from "lucide-react";
import { isLoggedIn } from "@/lib/api";
import { useLanguage } from "../lib/LanguageContext";
import Reveal from "./Reveal";
import CountUp from "./CountUp";

const SERVICES = [
  { key: "askAI", icon: MessageSquare, route: "/ai-qa" },
  { key: "docAnalysis", icon: FileSearch, route: "/document-analysis" },
  { key: "docGen", icon: FileCheck, route: "/document-generation" },
  { key: "searchLawyers", icon: Users, route: "/find-lawyers" },
  { key: "inheritance", icon: Calculator, route: "/inheritance-calculator" },
  { key: "institutions", icon: MapPin, route: "/institiutions" },
];

const STATS = [
  { end: 6, key: "templates" },
  { end: 4, key: "modes" },
];

const WAVE_H = 215;
const CREST = 34;
const TROUGH = 92;

// one smooth line that rises and falls through the six service points
const WAVE_POINTS = SERVICES.map((_, i) => ({ x: ((2 * i + 1) / 12) * 1000, y: i % 2 === 0 ? CREST : TROUGH }));
const WAVE_PATH = (() => {
  let d = `M0 ${(CREST + TROUGH) / 2} C 40 ${CREST}, 40 ${CREST}, ${WAVE_POINTS[0].x} ${CREST}`;
  for (let i = 1; i < WAVE_POINTS.length; i++) {
    const a = WAVE_POINTS[i - 1];
    const b = WAVE_POINTS[i];
    const mx = (a.x + b.x) / 2;
    d += ` C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`;
  }
  const last = WAVE_POINTS[WAVE_POINTS.length - 1];
  d += ` C ${last.x + 60} ${last.y}, 960 ${(CREST + TROUGH) / 2}, 1000 ${(CREST + TROUGH) / 2}`;
  return d;
})();

function WaveNode({ icon: Icon, index, title, text, label, onClick }) {
  const pt = WAVE_POINTS[index];
  return (
    <div className="absolute w-[168px] -ms-[84px]" style={{ left: `${pt.x / 10}%`, top: pt.y - 24 }}>
      <Reveal delay={index * 110}>
        <button type="button" onClick={onClick} aria-label={label} className="group flex w-full flex-col items-center text-center focus-visible:outline-none">
          <span className="lp-wave-bob relative block" style={{ animationDelay: `${index * -0.7}s` }}>
            <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1c1914] shadow-lg shadow-[#c29b3a]/40 ring-4 ring-[#f7f3e8] transition-transform duration-300 group-hover:scale-125 group-focus-visible:ring-[#c29b3a]">
              <Icon className="h-5 w-5" />
            </span>
            <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#c29b3a]/60 opacity-0 group-hover:animate-ping group-hover:opacity-100" />
          </span>
          <span className="mt-2.5 text-sm font-semibold text-[#1b1b1b] transition-colors group-hover:text-[#876622]">{title}</span>
          <span className="mt-0.5 line-clamp-2 text-xs leading-snug text-gray-600">{text}</span>
        </button>
      </Reveal>
    </div>
  );
}

function ServiceCell({ icon: Icon, index, title, text, label, onClick }) {
  // the gold spotlight follows the cursor across the card
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  return (
    // the whole card rides a travelling wave: every card bobs a little after the one before it
    <div className="lp-wave-bob" style={{ animationDelay: `${index * -0.7}s` }}>
      <button
        type="button"
        onClick={onClick}
        onMouseMove={onMove}
        className="group relative flex w-full items-center gap-3.5 overflow-hidden rounded-2xl border border-white/70 bg-white/90 p-3.5 text-start shadow-[0_10px_30px_-12px_rgba(107,77,20,0.45)] backdrop-blur transition-all duration-500 hover:-translate-y-1 hover:border-[#c29b3a]/70 hover:bg-white hover:shadow-xl hover:shadow-[#c29b3a]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c29b3a]"
      >
        <span className="lp-spot-glow pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
        <span className="relative shrink-0">
          <span className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1c1914] shadow-md shadow-[#c29b3a]/30 transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110">
            <Icon className="h-6 w-6" />
          </span>
          <span className="pointer-events-none absolute inset-0 rounded-xl border-2 border-[#c29b3a]/60 opacity-0 group-hover:animate-ping group-hover:opacity-100" />
        </span>
        <span className="relative min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-[15px] font-semibold text-[#1b1b1b] transition-colors group-hover:text-[#876622]">{title}</span>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#876622] transition-transform duration-300 group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" aria-label={label} />
          </span>
          <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-gray-700">{text}</span>
        </span>
      </button>
    </div>
  );
}

/**
 * The "Our Services" design: photo + intro, a card with every service, and the big numbers.
 * Used on the home page (withTitle) and on the /services page.
 */
export default function ServicesShowcase({ withTitle = false }) {
  const router = useRouter();
  const { t } = useLanguage();

  // protected tools send visitors to log in first, then straight back to the tool they picked
  const go = (path) => {
    if (!isLoggedIn()) {
      router.push(`/login?next=${encodeURIComponent(path)}`);
      return;
    }
    router.push(path);
  };

  return (
    <>
      {withTitle && (
        <Reveal className="px-6 pb-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#876622]">{t("servicesPage.kicker")}</p>
          <h2 className="lp-font-display mt-4 text-4xl font-medium text-[#1b1b1b] sm:text-5xl lg:text-6xl">{t("servicesPage.title")}</h2>
          <div className="mx-auto mt-5 h-px w-24 bg-gradient-to-r from-transparent via-[#c29b3a] to-transparent" />
        </Reveal>
      )}

      {/* ---------- experts + photo ---------- */}
      <div id="about" className="relative mx-auto max-w-6xl scroll-mt-24 px-6 py-10 lg:px-12">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <Reveal>
            <div className="relative">
              <span className="absolute -inset-3 translate-x-3 translate-y-3 rounded-[2rem] border-2 border-[#c29b3a]/35 rtl:-translate-x-3" aria-hidden="true" />
              <div className="group relative overflow-hidden rounded-3xl shadow-[0_35px_70px_-30px_rgba(60,40,10,0.6)] ring-1 ring-black/5">
                <img
                  src="/images/services-notary.jpg"
                  alt="A notary stamping and sealing a legal document at a desk"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f0d0a]/25 via-transparent to-transparent" />
              </div>
            </div>
          </Reveal>

          <Reveal delay={150}>
            <div className="flex items-center gap-3">
              <span className="h-px w-10 bg-[#876622]" />
              <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#876622]">{t("servicesPage.aboutKicker")}</span>
            </div>
            <h3 className="lp-font-display mt-5 text-3xl font-medium leading-tight text-[#1b1b1b] sm:text-4xl lg:text-5xl">
              {t("servicesPage.heading")}
            </h3>
            <p className="mt-5 max-w-lg leading-relaxed text-gray-600">{t("servicesPage.text")}</p>

            <div className="mt-8 flex gap-10">
              {STATS.map(({ end, key }) => (
                <div key={key}>
                  <p className="lp-font-display text-5xl font-medium text-[#1b1b1b]">
                    <CountUp end={end} />
                  </p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-gray-500">{t(`home.global.stats.${key}`)}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => go("/ai-qa")}
              className="lp-gold-btn mt-9 inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
            >
              {t("servicesPage.ctaAsk")}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </Reveal>
        </div>
      </div>

      {/* ---------- the services, sitting on a wave ---------- */}
      <div className="relative overflow-hidden pb-12 pt-2">
        {/* wide screens: one flowing wave with the six services on it */}
        <div className="relative mx-auto hidden max-w-6xl px-6 lg:block lg:px-12" style={{ height: WAVE_H }}>
          <svg className="absolute inset-x-6 top-0 h-full w-[calc(100%-3rem)] lg:inset-x-12 lg:w-[calc(100%-6rem)]" viewBox={`0 0 1000 ${WAVE_H}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="waveFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#c29b3a" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#c29b3a" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={`${WAVE_PATH} V${WAVE_H} H0 Z`} fill="url(#waveFill)" />
            <path d={WAVE_PATH} fill="none" stroke="#c29b3a" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <path d={WAVE_PATH} fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="2" strokeDasharray="4 22" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="lp-dashrun" />
          </svg>
          <div className="relative mx-auto h-full w-full">
            {SERVICES.map(({ key, icon, route }, i) => (
              <WaveNode
                key={key}
                icon={icon}
                index={i}
                title={t(`home.services.${key}.title`)}
                text={t(`servicesPage.items.${key}`)}
                label={t("servicesPage.explore")}
                onClick={() => go(route)}
              />
            ))}
          </div>
        </div>

        {/* small screens: a compact list */}
        <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-x-4 gap-y-4 px-4 sm:grid-cols-2 sm:px-6 lg:hidden">
          {SERVICES.map(({ key, icon, route }, i) => (
            <Reveal key={key} delay={(i % 2) * 120}>
              <ServiceCell
                icon={icon}
                index={i}
                title={t(`home.services.${key}.title`)}
                text={t(`servicesPage.items.${key}`)}
                label={t("servicesPage.explore")}
                onClick={() => go(route)}
              />
            </Reveal>
          ))}
        </div>

        {/* soft water at the bottom edge */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 overflow-hidden" aria-hidden="true">
          <svg className="lp-water absolute bottom-0 h-16 w-[200%]" style={{ animationDuration: "12s" }} viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="M0 60 Q 75 10 150 60 T 300 60 T 450 60 T 600 60 T 750 60 T 900 60 T 1050 60 T 1200 60 V120 H0Z" fill="#c29b3a" fillOpacity="0.14" /></svg>
          <svg className="lp-water absolute bottom-0 h-10 w-[200%]" style={{ animationDuration: "7s", animationDirection: "reverse" }} viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="M0 60 Q 75 10 150 60 T 300 60 T 450 60 T 600 60 T 750 60 T 900 60 T 1050 60 T 1200 60 V120 H0Z" fill="#ddc476" fillOpacity="0.2" /></svg>
        </div>
      </div>
    </>
  );
}
