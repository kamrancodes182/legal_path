"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Briefcase, CalendarCheck, Star, Brain, FileCheck, Users } from "lucide-react";
import { useLanguage } from "../lib/LanguageContext";
import Reveal from "./Reveal";

const POINT_ICONS = { p1: Briefcase, p2: CalendarCheck, p3: Star };

/** Dark, photo-led banner that invites lawyers to join. */
export function ForLawyers() {
  const router = useRouter();
  const { t } = useLanguage();
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-12 lg:py-24">
      <Reveal>
        <div className="group relative overflow-hidden rounded-[2.5rem] bg-[#0f0d0a] text-white">
          <div className="lp-grid-bg pointer-events-none absolute inset-0" />
          <div className="lp-glow pointer-events-none absolute -start-24 top-1/3 h-96 w-96 rounded-full bg-[#c29b3a]/25 blur-3xl" />
          <div className="relative grid items-stretch lg:grid-cols-[1fr_1.1fr]">
            <div className="relative min-h-[260px] overflow-hidden lg:min-h-[480px]">
              <img
                src="/images/advocate-office.jpg"
                alt="An advocate at work in chambers"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1600ms] group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0f0d0a] via-[#0f0d0a]/30 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#0f0d0a] lg:rtl:bg-gradient-to-l" />
            </div>

            <div className="px-6 py-10 sm:px-10 lg:px-14 lg:py-14">
              <h2 className="lp-font-display text-3xl font-normal leading-tight lg:text-5xl">{t("home.forLawyers.title")}</h2>
              <p className="mt-4 max-w-xl leading-relaxed text-gray-300">{t("home.forLawyers.desc")}</p>
              <ul className="mt-8 space-y-3">
                {["p1", "p2", "p3"].map((p, i) => {
                  const Icon = POINT_ICONS[p];
                  return (
                    <li
                      key={p}
                      style={{ animation: `lp-slide-x .7s ${0.2 + i * 0.15}s both` }}
                      className="group/li flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 backdrop-blur transition-all duration-300 hover:translate-x-2 hover:border-[#c29b3a]/60 hover:bg-white/10 rtl:hover:-translate-x-2"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1c1914] transition-transform duration-300 group-hover/li:rotate-12">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="font-medium">{t(`home.forLawyers.points.${p}`)}</span>
                      <CheckCircle2 className="ms-auto h-5 w-5 shrink-0 text-[#ddc476]/70" />
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={() => router.push("/register/lawyer")}
                className="lp-gold-btn lp-shine relative mt-9 inline-flex items-center gap-2 overflow-hidden rounded-full px-7 py-3.5 text-sm font-semibold"
              >
                {t("home.forLawyers.cta")}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </button>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/** Bright, centred call-to-action with a rotating gold sunburst behind the gavel. */
export function FinalCTA() {
  const router = useRouter();
  const { t } = useLanguage();
  const chips = [
    { Icon: Brain, label: t("subNav.aiQA") },
    { Icon: FileCheck, label: t("subNav.documentGeneration") },
    { Icon: Users, label: t("subNav.findLawyers") },
  ];
  const rays = "repeating-conic-gradient(from 0deg, rgba(255,255,255,.65) 0deg 6deg, transparent 6deg 18deg)";
  const fade = "radial-gradient(circle, #000 15%, transparent 68%)";
  return (
    <section className="px-4 pb-20 sm:px-6 lg:px-12">
      <Reveal className="relative mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[#f3e7c3] via-[#ead7a0] to-[#d9b45e] px-6 py-16 text-center shadow-[0_40px_80px_-35px_rgba(107,77,20,0.7)] sm:px-12 lg:py-20">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[900px] w-[900px] -translate-x-1/2 -translate-y-1/2 opacity-40">
          <div className="lp-rays h-full w-full rounded-full" style={{ background: rays, maskImage: fade, WebkitMaskImage: fade }} />
        </div>
        <div className="relative mx-auto flex max-w-2xl flex-col items-center">
          <img
            src="/images/gavel-books.png"
            alt="Judge's gavel resting on law books"
            className="animate-float mb-2 h-auto w-44 drop-shadow-[0_24px_28px_rgba(60,40,10,0.45)] sm:w-56"
          />
          <h2 className="lp-font-display text-3xl font-medium text-[#1b1b1b] sm:text-4xl lg:text-5xl">{t("home.finalTitle")}</h2>
          <p className="mt-4 text-[#4a3c1d]">{t("home.finalDesc")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {chips.map(({ Icon, label }, i) => (
              <span
                key={label}
                style={{ animation: `lp-slide-x .6s ${0.3 + i * 0.12}s both` }}
                className="inline-flex items-center gap-2 rounded-full border border-[#876622]/30 bg-white/60 px-4 py-2 text-sm font-medium text-[#4a3c1d] backdrop-blur transition-transform hover:-translate-y-1"
              >
                <Icon className="h-4 w-4 text-[#876622]" /> {label}
              </span>
            ))}
          </div>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/register/user")}
              className="animate-pulse-ring lp-shine relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-[#1c1914] px-9 py-4 font-semibold text-[#ddc476] shadow-xl transition-transform hover:scale-105"
            >
              {t("home.getStarted")}
              <ArrowRight className="h-5 w-5 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => router.push("/login")}
              className="inline-flex items-center gap-2 rounded-full border-2 border-[#1c1914]/70 px-8 py-4 font-semibold text-[#1c1914] transition-colors hover:bg-[#1c1914] hover:text-[#ddc476]"
            >
              {t("nav.login")}
            </button>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
