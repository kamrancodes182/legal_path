"use client";

import React from "react";
import {
  MapPin,
  ArrowRight,
  CheckCircle2,
  BookOpen,
  Languages,
  ChevronDown,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { isLoggedIn } from "@/lib/api";
import { useLanguage } from "./lib/LanguageContext";
import Reveal from "./components/Reveal";
import GlobalReach from "./components/GlobalReach";
import AdvocateShowcase from "./components/AdvocateShowcase";
import HowItWorks from "./components/HowItWorks";
import ServicesShowcase from "./components/ServicesShowcase";
import CommunityOrbit from "./components/CommunityOrbit";
import { ForLawyers, FinalCTA } from "./components/LowerSections";

export default function HomePage() {
  const router = useRouter();
  const { t } = useLanguage();

  const goToModule = (path) => {
    if (!isLoggedIn()) {
      router.push(`/login?next=${encodeURIComponent(path)}`);
      return;
    }
    router.push(path);
  };

  return (
    <div className="bg-[#f7f3e8] overflow-x-hidden text-[#1b1b1b]">
      {/* ================= HERO ================= */}
      <section className="relative min-h-[620px] lg:min-h-[min(80vh,820px)] overflow-hidden rounded-es-[5rem] lg:rounded-es-[10rem] bg-[#0f0d0a]">
        <img
          src="/images/lhc-building.jpg"
          alt="Lahore High Court"
          className="lp-kenburns absolute inset-0 w-full h-full object-cover object-[center_35%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0f0d0a] via-[#0f0d0a]/80 to-[#0f0d0a]/10 rtl:bg-gradient-to-l" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f0d0a]/80 via-transparent to-[#0f0d0a]/40" />
        <div className="absolute -bottom-24 start-1/3 w-[30rem] h-[30rem] rounded-full bg-[#c29b3a]/20 blur-3xl lp-glow pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-6 lg:px-12 min-h-[620px] lg:min-h-[min(80vh,820px)] flex items-center">
          <div className="max-w-2xl py-20">
            <div className="lp-line-in flex items-center gap-3 mb-6" style={{ animationDelay: "0.1s" }}>
              <span className="h-px w-12 bg-[#c29b3a]" />
              <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#ddc476]">Legal Path</span>
            </div>
            <h1 className="lp-font-display font-light text-white leading-[1.15] text-4xl sm:text-5xl lg:text-6xl">
              <span className="lp-line-in block" style={{ animationDelay: "0.25s" }}>
                {t("home.v2.heroTitle1")}
              </span>
              <span className="lp-line-in block text-[#ddc476] font-normal" style={{ animationDelay: "0.45s" }}>
                {t("home.v2.heroTitle2")}
              </span>
            </h1>
            <p className="lp-line-in mt-6 text-base sm:text-lg text-gray-300 leading-relaxed max-w-xl" style={{ animationDelay: "0.65s" }}>
              {t("home.v2.heroText")}
            </p>
            <div className="lp-line-in mt-9 flex flex-wrap items-center gap-4" style={{ animationDelay: "0.85s" }}>
              <button
                type="button"
                onClick={() => goToModule("/ai-qa")}
                className="lp-gold-btn inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold"
              >
                {t("home.askLegal")}
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>
              <button
                type="button"
                onClick={() => goToModule("/find-lawyers")}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold text-white border border-white/30 hover:bg-white/10 hover:border-white/60 transition-all"
              >
                {t("home.findLawyer")}
              </button>
            </div>
          </div>
        </div>

        <div className="absolute bottom-6 end-6 lg:end-12 flex items-center gap-2 text-[11px] text-white/60">
          <MapPin className="w-3.5 h-3.5" />
          {t("home.v2.credit")}
        </div>
        <a
          href="#expertise"
          aria-label="Scroll down"
          className="absolute bottom-6 start-1/2 -translate-x-1/2 w-10 h-10 rounded-full border border-white/30 text-white/80 flex items-center justify-center animate-bounce hover:bg-white/10"
        >
          <ChevronDown className="w-5 h-5" />
        </a>
      </section>


      {/* ================= EXPERTISE ================= */}
      <section id="expertise" className="max-w-7xl mx-auto px-6 lg:px-12 py-24">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          <Reveal className="relative flex items-center justify-center">
            <div className="absolute top-0 start-0 text-[#876622]">
              <p className="lp-font-display text-3xl font-light">24/7</p>
              <p className="text-[11px] leading-tight max-w-[8rem] text-gray-500">{t("home.v2.expKickerText")}</p>
            </div>
            <div className="absolute w-72 h-72 rounded-full bg-[#c29b3a]/25 blur-3xl lp-glow" />
            <div className="relative mt-10">
              <img
                src="/images/scales-fist.png"
                alt="Bronze statue of justice: a raised fist holding the scales"
                className="relative h-[380px] sm:h-[500px] w-auto animate-float drop-shadow-[0_28px_30px_rgba(60,40,10,0.45)]"
              />
              <div className="absolute inset-x-10 -bottom-3 h-6 rounded-[50%] bg-black/25 blur-xl" />
            </div>
          </Reveal>

          <Reveal delay={120}>
            <h2 className="lp-font-display text-4xl lg:text-5xl font-medium leading-tight text-[#1b1b1b]">
              {t("home.v2.expTitle1")}
              <br />
              <span className="font-normal text-[#876622]">{t("home.v2.expTitle2")}</span>
            </h2>
            <p className="mt-6 text-gray-600 leading-relaxed max-w-lg">{t("home.v2.expDesc")}</p>
            <div className="mt-8 flex flex-wrap gap-4">
              {[
                { icon: BookOpen, text: t("home.v2.feat1") },
                { icon: Languages, text: t("home.v2.feat2") },
              ].map(({ icon: Icon, text }) => (
                <div
                  key={text}
                  className="group flex items-center gap-3 px-4 py-3 rounded-2xl bg-white border border-[#e8dfc6] hover:border-[#c29b3a] hover:-translate-y-1 hover:shadow-lg transition-all"
                >
                  <span className="w-9 h-9 rounded-full bg-[#f4ecd0] text-[#876622] flex items-center justify-center group-hover:bg-[#c29b3a] group-hover:text-white transition-colors">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-medium">{text}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ================= STATS + CARDS ================= */}
      <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-24">
        <Reveal>
          <button
            type="button"
            onClick={() => goToModule("/find-lawyers")}
            className="group w-full flex items-center justify-between gap-4 rounded-full bg-white border border-[#e8dfc6] ps-8 pe-2 py-2 text-sm text-gray-600 hover:border-[#c29b3a] hover:shadow-lg transition-all"
          >
            <span>{t("home.v2.discoverLawyers")}</span>
            <span className="w-11 h-11 rounded-full bg-[#c29b3a] text-white flex items-center justify-center group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform">
              <ArrowRight className="w-5 h-5 rtl:rotate-180" />
            </span>
          </button>
        </Reveal>

        <div className="mt-6 grid md:grid-cols-5 gap-6">
          <Reveal className="md:col-span-2">
            <div
              onClick={() => goToModule("/institiutions")}
              className="group relative h-full min-h-[320px] cursor-pointer overflow-hidden rounded-3xl bg-[#efe6cc] p-4 flex flex-col"
            >
              <span className="self-start z-10 px-3 py-1 rounded-full bg-white/90 text-xs font-semibold text-[#876622]">
                {t("home.v2.historyTitle")}
              </span>
              <div className="relative mt-3 flex-1 overflow-hidden rounded-2xl">
                <img
                  src="/images/lhc-1880s.jpg"
                  alt="Lahore High Court in the 1880s"
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-[1200ms]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
              </div>
              <div className="flex items-center justify-between mt-4 px-1">
                <p className="text-sm font-medium text-gray-700">{t("home.v2.historyDesc")}</p>
                <ArrowRight className="w-4 h-4 text-[#876622] group-hover:translate-x-1 rtl:rotate-180 transition-transform" />
              </div>
            </div>
          </Reveal>

          <Reveal className="md:col-span-3" delay={120}>
            <div className="group relative h-full min-h-[320px] overflow-hidden rounded-3xl bg-[#0f0d0a]">
              <img
                src="/images/lhc-building.jpg"
                alt="Lahore High Court minarets"
                className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-[1400ms]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0f0d0a] via-[#0f0d0a]/40 to-transparent" />
              <div className="relative h-full min-h-[320px] flex flex-col justify-end p-8">
                <h3 className="lp-font-display text-2xl sm:text-3xl font-normal text-white mb-2">
                  {t("home.v2.courtsCardTitle")}
                </h3>
                <p className="text-gray-300 mb-5 max-w-md">{t("home.v2.courtsCardDesc")}</p>
                <button
                  type="button"
                  onClick={() => goToModule("/institiutions")}
                  className="lp-gold-btn self-start inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold"
                >
                  {t("home.v2.courtsCardCta")}
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                </button>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ================= OUR REGISTERED LAWYERS ================= */}
      <AdvocateShowcase />

      {/* ================= SERVICES ================= */}
      <section id="services" className="relative overflow-hidden bg-gradient-to-b from-[#f7f3e8] via-[#f4ecd0] to-[#f7f3e8] pt-24">
        <div className="lp-glow pointer-events-none absolute -top-24 start-1/4 h-[28rem] w-[28rem] rounded-full bg-[#c29b3a]/15 blur-3xl" />
        <div className="lp-glow pointer-events-none absolute top-[36rem] -end-28 h-[26rem] w-[26rem] rounded-full bg-[#8a2a38]/10 blur-3xl" style={{ animationDelay: "2s" }} />
        <ServicesShowcase withTitle />
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <HowItWorks />

      {/* ================= GLOBAL REACH ================= */}
      <GlobalReach />

      {/* ================= COMMUNITY ORBIT ================= */}
      <CommunityOrbit />

      <ForLawyers />

      <FinalCTA />

      <p className="text-center text-[11px] text-gray-400 px-6 pb-8">{t("home.v2.credits")}</p>
    </div>
  );
}
