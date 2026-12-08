"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Info, Mail, FileText, ShieldCheck, ArrowRight, Check, ShieldAlert, Search } from "lucide-react";
import { useLanguage } from "../lib/LanguageContext";
import Reveal from "./Reveal";

const RELATED = [
  { href: "/about", icon: Info, en: "About Legal Path", ur: "لیگل پاتھ کے بارے میں" },
  { href: "/contact", icon: Mail, en: "Contact Us", ur: "ہم سے رابطہ کریں" },
  { href: "/terms", icon: FileText, en: "Terms of Service", ur: "سروس کی شرائط" },
  { href: "/privacy", icon: ShieldCheck, en: "Privacy Policy", ur: "رازداری کی پالیسی" },
];

const UI = {
  en: {
    home: "Home", onPage: "On this page", ctaTitle: "Have a legal question right now?",
    ctaText: "Ask Legal Path AI in English or Urdu, or find a registered advocate to take your case.",
    ask: "Ask a question", find: "Find a lawyer", more: "Explore more",
  },
  ur: {
    home: "ہوم", onPage: "اس صفحے پر", ctaTitle: "کیا آپ کا ابھی کوئی قانونی سوال ہے؟",
    ctaText: "لیگل پاتھ اے آئی سے اردو یا انگریزی میں پوچھیں، یا اپنا کیس لینے کے لیے رجسٹرڈ وکیل تلاش کریں۔",
    ask: "سوال پوچھیں", find: "وکیل تلاش کریں", more: "مزید دیکھیں",
  },
};

// fixed positions so the server and the browser draw the same sparks
const SPARKS = [
  [6, 22, 3, 0.2], [14, 70, 2, 1.1], [24, 34, 4, 0.7], [33, 82, 2, 1.8], [41, 18, 3, 2.4], [52, 60, 2, 0.4],
  [61, 28, 3, 1.4], [70, 74, 4, 0.9], [78, 20, 2, 2.1], [86, 52, 3, 1.6], [93, 80, 2, 2.7], [47, 86, 3, 0.5],
];

function ReadingProgress() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const h = document.documentElement;
        const max = h.scrollHeight - h.clientHeight;
        setPct(max > 0 ? Math.min(100, (h.scrollTop / max) * 100) : 0);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-1">
      <div className="h-full bg-gradient-to-r from-[#ddc476] via-[#c29b3a] to-[#8a2a38] transition-[width] duration-150" style={{ width: `${pct}%` }} />
    </div>
  );
}

function useScrollSpy(ids) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    if (!ids.length) return;
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  return active;
}

function Cards({ cards, cols = "sm:grid-cols-2" }) {
  return (
    <div className={`mt-5 grid gap-4 ${cols}`}>
      {cards.map(({ icon: Icon, title, text }, k) => (
        <div
          key={title}
          style={{ "--i": k }}
          className="lp-li group/c flex gap-4 rounded-2xl border border-[#e8dfc6] bg-[#fbf8ee] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#c29b3a] hover:bg-white hover:shadow-lg"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1c1914] transition-transform duration-300 group-hover/c:rotate-6 group-hover/c:scale-110">
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-semibold text-[#1b1b1b]">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-gray-600">{text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function Flow({ steps }) {
  return (
    <div className="mt-6 flex flex-col items-stretch gap-3 md:flex-row md:items-center">
      {steps.map(({ icon: Icon, title, text }, k) => (
        <div key={title} className="contents">
          <div style={{ "--i": k * 2 }} className="lp-li flex-1 rounded-2xl border border-[#e8dfc6] bg-white p-5 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#c29b3a] hover:shadow-lg">
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1c1914]">
              <Icon className="h-5 w-5" />
            </span>
            <p className="font-semibold text-[#1b1b1b]">{title}</p>
            <p className="mt-1 text-xs leading-relaxed text-gray-600">{text}</p>
          </div>
          {k < steps.length - 1 && (
            <svg viewBox="0 0 40 12" className="mx-auto h-3 w-10 shrink-0 rotate-90 md:rotate-0 rtl:md:-scale-x-100" aria-hidden="true">
              <line x1="0" y1="6" x2="40" y2="6" stroke="#c29b3a" strokeWidth="2" strokeLinecap="round" className="lp-dashrun" />
            </svg>
          )}
        </div>
      ))}
    </div>
  );
}

function SectionCard({ s, index }) {
  const Icon = s.icon;
  return (
    <Reveal>
      <section
        id={s.id}
        className="group relative scroll-mt-28 overflow-hidden rounded-3xl border border-[#e8dfc6] bg-white p-6 shadow-[0_20px_45px_-30px_rgba(107,77,20,0.45)] transition-all duration-500 hover:-translate-y-0.5 hover:shadow-[0_30px_60px_-30px_rgba(107,77,20,0.55)] sm:p-9"
      >
        <span className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-[#ddc476] via-[#c29b3a] to-[#8a2a38] opacity-60 transition-all duration-500 group-hover:w-1.5 group-hover:opacity-100" />
        <span className="lp-font-display pointer-events-none absolute -top-5 end-5 select-none text-8xl font-semibold text-[#c29b3a]/10">
          {String(index + 1).padStart(2, "0")}
        </span>

        <div className="relative flex items-center gap-4">
          {Icon && (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1c1914] shadow-md transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110">
              <Icon className="h-6 w-6" />
            </span>
          )}
          <h2 className="text-xl font-semibold text-[#1b1b1b] sm:text-2xl">{s.title}</h2>
        </div>

        <div className="relative">
          {s.paras?.map((p, k) => (
            <p key={k} className="mt-4 leading-relaxed text-gray-600">{p}</p>
          ))}

          {s.cards && <Cards cards={s.cards} cols={s.cols} />}
          {s.flow && <Flow steps={s.flow} />}

          {s.list && (
            <ul className="mt-4 space-y-2.5">
              {s.list.map((li, k) => (
                <li key={k} style={{ "--i": k }} className="lp-li flex gap-3 leading-relaxed text-gray-600">
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#c29b3a]/15 text-[#a8812c]">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                  <span>{li}</span>
                </li>
              ))}
            </ul>
          )}

          {s.callout && (
            <div className="mt-5 flex gap-4 rounded-2xl border border-[#c29b3a]/30 bg-gradient-to-br from-[#c29b3a]/15 to-[#8a2a38]/10 p-5">
              <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[#a8812c]" />
              <p className="leading-relaxed text-[#463413]">{s.callout}</p>
            </div>
          )}
        </div>
      </section>
    </Reveal>
  );
}

/**
 * Shared layout for About / Contact / Terms / Privacy.
 * sections: [{ id, title, icon, paras?, list?, cards?, flow?, callout? }]
 * highlights: [{ icon, title, text }]
 */
export default function InfoPage({ kicker, title, intro, updated, notice, heroIcon: HeroIcon, highlights = [], sections = [], children }) {
  const { lang } = useLanguage();
  const pathname = usePathname();
  const ur = lang === "ur";
  const ui = UI[ur ? "ur" : "en"];
  const ids = sections.map((s) => s.id);
  const active = useScrollSpy(ids);
  const hasToc = sections.length > 1;

  return (
    <div className="bg-[#f7f3e8]">
      <ReadingProgress />

      {/* ================= hero ================= */}
      <header className="lp-dark-bg relative overflow-hidden">
        <div className="lp-grid-pattern pointer-events-none absolute inset-0 opacity-50" />
        <div className="lp-glow pointer-events-none absolute -top-24 end-8 h-80 w-80 rounded-full bg-[#c29b3a]/30 blur-3xl" />
        <div className="lp-glow pointer-events-none absolute -bottom-24 start-0 h-72 w-72 rounded-full bg-[#8a2a38]/30 blur-3xl" style={{ animationDelay: "2s" }} />
        {SPARKS.map(([l, t, size, d], i) => (
          <span key={i} className="lp-twinkle pointer-events-none absolute rounded-full bg-[#ddc476]"
            style={{ left: `${l}%`, top: `${t}%`, width: size, height: size, animationDelay: `${d}s`, boxShadow: "0 0 10px rgba(221,196,118,0.9)" }} />
        ))}

        <div className="relative mx-auto max-w-6xl px-6 pb-28 pt-14 lg:px-8">
          <nav aria-label="Breadcrumb" className="lp-line-in mb-8 flex items-center gap-1.5 text-xs text-white/60">
            <Link href="/" className="transition-colors hover:text-white">{ui.home}</Link>
            <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
            <span className="text-[#ddc476]">{title}</span>
          </nav>

          <div className="flex flex-col gap-8 md:flex-row md:items-center">
            {HeroIcon && (
              <div className="lp-line-in relative shrink-0" style={{ animationDelay: "0.1s" }}>
                <span className="absolute inset-0 animate-ping rounded-3xl bg-[#c29b3a]/25" />
                <span className="animate-float relative flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-[#ddc476] via-[#c29b3a] to-[#876622] text-[#1c1914] shadow-[0_25px_50px_-15px_rgba(194,155,58,0.7)] ring-4 ring-white/10">
                  <HeroIcon className="h-11 w-11" />
                </span>
              </div>
            )}
            <div className="min-w-0">
              <p className="lp-line-in text-xs font-semibold uppercase tracking-[0.3em] text-[#ddc476]" style={{ animationDelay: "0.2s" }}>{kicker}</p>
              <h1 className="lp-line-in lp-font-display lp-title-shine mt-3 pb-2 text-4xl font-medium leading-[1.25] sm:text-5xl" style={{ animationDelay: "0.35s" }}>{title}</h1>
              {intro && <p className="lp-line-in mt-5 max-w-2xl text-base leading-relaxed text-white/70" style={{ animationDelay: "0.55s" }}>{intro}</p>}
              {updated && (
                <p className="lp-line-in mt-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/55" style={{ animationDelay: "0.7s" }}>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#ddc476]" />
                  {updated}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* flowing wave into the page */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 overflow-hidden">
          <svg viewBox="0 0 2880 80" preserveAspectRatio="none" className="lp-hero-wave-2 absolute bottom-0 start-0 h-12 w-[200%]" aria-hidden="true">
            <path d="M0 40 Q 360 0 720 40 T 1440 40 T 2160 40 T 2880 40 V80 H0 Z" fill="#c29b3a" fillOpacity="0.28" />
          </svg>
          <svg viewBox="0 0 2880 80" preserveAspectRatio="none" className="lp-hero-wave absolute -bottom-px start-0 h-10 w-[200%]" aria-hidden="true">
            <path d="M0 40 Q 360 0 720 40 T 1440 40 T 2160 40 T 2880 40 V80 H0 Z" fill="#f7f3e8" />
          </svg>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-6 pb-24 lg:px-8">
        {/* ================= at a glance ================= */}
        {highlights.length > 0 && (
          <div className="-mt-6 mb-10 grid gap-4 md:grid-cols-3">
            {highlights.map(({ icon: Icon, title: ht, text }, i) => (
              <Reveal key={ht} delay={i * 110}>
                <div className="group flex h-full gap-4 rounded-2xl border border-[#e8dfc6] bg-white p-5 shadow-[0_18px_40px_-28px_rgba(107,77,20,0.55)] transition-all duration-300 hover:-translate-y-1.5 hover:border-[#c29b3a] hover:shadow-xl">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f4ecd0] text-[#876622] transition-all duration-300 group-hover:bg-gradient-to-br group-hover:from-[#ddc476] group-hover:to-[#a8812c] group-hover:text-[#1c1914]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-semibold text-[#1b1b1b]">{ht}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-gray-600">{text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        )}

        {notice && (
          <p className="mb-8 rounded-2xl border border-[#c29b3a]/30 bg-[#c29b3a]/10 p-4 text-sm leading-relaxed text-[#664d1a]">{notice}</p>
        )}

        <div className={hasToc ? "lg:grid lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10" : "mx-auto max-w-4xl"}>
          {/* ================= contents ================= */}
          {hasToc && (
            <aside className="hidden lg:block">
              <div className="sticky top-28 rounded-3xl border border-[#e8dfc6] bg-white p-4 shadow-[0_20px_45px_-30px_rgba(107,77,20,0.45)]">
                <p className="mb-2 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#876622]">
                  <Search className="h-3.5 w-3.5" />
                  {ui.onPage}
                </p>
                <nav className="space-y-0.5">
                  {sections.map((s, i) => {
                    const on = active === s.id;
                    return (
                      <a
                        key={s.id}
                        href={`#${s.id}`}
                        className={`group/t flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all duration-300 ${
                          on ? "bg-[#fbf8ee] font-semibold text-[#463413]" : "text-gray-600 hover:bg-[#fbf8ee] hover:text-[#463413]"
                        }`}
                      >
                        <span className={`h-5 w-1 rounded-full transition-all duration-300 ${on ? "bg-gradient-to-b from-[#ddc476] to-[#a8812c]" : "bg-[#e8dfc6] group-hover/t:bg-[#c29b3a]"}`} />
                        <span className="lp-font-display text-xs text-[#c29b3a]">{String(i + 1).padStart(2, "0")}</span>
                        <span className="truncate">{s.title}</span>
                      </a>
                    );
                  })}
                </nav>
              </div>
            </aside>
          )}

          <div className="min-w-0 space-y-6">
            {/* phone / tablet: jump chips */}
            {hasToc && (
              <nav aria-label="On this page" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden [scrollbar-width:none]">
                {sections.map((s, i) => (
                  <a key={s.id} href={`#${s.id}`} className="shrink-0 rounded-full border border-[#e8dfc6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#664d1a] transition-all hover:border-[#c29b3a] hover:bg-[#c29b3a] hover:text-white">
                    {i + 1}. {s.title}
                  </a>
                ))}
              </nav>
            )}

            {sections.map((s, i) => (
              <SectionCard key={s.id} s={s} index={i} />
            ))}

            {children}
          </div>
        </div>

        {/* ================= call to action ================= */}
        <Reveal className="mt-16">
          <div className="lp-dark-bg relative overflow-hidden rounded-[2rem] px-8 py-12 text-center text-white sm:px-14">
            <div className="lp-grid-pattern pointer-events-none absolute inset-0 opacity-40" />
            <div className="lp-glow pointer-events-none absolute -top-20 start-1/2 h-60 w-60 -translate-x-1/2 rounded-full bg-[#c29b3a]/30 blur-3xl" />
            <div className="relative">
              <h2 className="lp-font-display text-2xl font-light sm:text-3xl">{ui.ctaTitle}</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/65">{ui.ctaText}</p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link href="/ai-qa" className="lp-gold-btn inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold">
                  {ui.ask}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
                <Link href="/find-lawyers" className="inline-flex items-center gap-2 rounded-full border border-white/30 px-7 py-3 text-sm font-semibold text-white transition-all hover:bg-white/10 hover:border-white/60">
                  {ui.find}
                </Link>
              </div>
            </div>
          </div>
        </Reveal>

        {/* ================= related pages ================= */}
        <p className="mb-4 mt-12 text-center text-xs font-semibold uppercase tracking-[0.25em] text-[#876622]">{ui.more}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {RELATED.filter((l) => l.href !== pathname).map(({ href, icon: Icon, en, ur: urLabel }, i) => (
            <Reveal key={href} delay={i * 90}>
              <Link
                href={href}
                className="group flex items-center gap-2.5 rounded-2xl border border-[#e8dfc6] bg-white px-4 py-3 text-sm font-medium text-[#1b1b1b] transition-all hover:-translate-y-1 hover:border-[#c29b3a] hover:shadow-lg"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f4ecd0] text-[#876622] transition-colors group-hover:bg-[#c29b3a] group-hover:text-white">
                  <Icon className="h-4 w-4" />
                </span>
                {ur ? urLabel : en}
              </Link>
            </Reveal>
          ))}
        </div>
      </main>
    </div>
  );
}
