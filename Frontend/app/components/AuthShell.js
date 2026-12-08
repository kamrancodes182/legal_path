"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Scale, ArrowRight, Languages } from "lucide-react";
import { useLanguage } from "../lib/LanguageContext";

const SLIDES = [
  { src: "/images/lhc-building.jpg", alt: "Lahore High Court", key: "auth.slide1", pos: "50% 30%" },
  { src: "/images/lhc-1880s.jpg", alt: "Lahore High Court in the 1880s", key: "auth.slide2", pos: "50% 55%" },
  { src: "/images/advocate-office.jpg", alt: "An advocate working at her desk", key: "auth.slide3", pos: "50% 18%" },
];

// Shared field styles for the dark form card
export const authLabel = "block text-xs font-medium uppercase tracking-wider text-white/55 mb-2";
export const authInput =
  "w-full rounded-lg bg-white/[0.07] border border-white/10 ps-11 pe-4 py-3 text-sm text-white placeholder:text-white/35 " +
  "focus:border-[#d0ae52] focus:bg-white/[0.1] focus:ring-2 focus:ring-[#d0ae52]/30 focus:outline-none transition-all";
export const authIcon = "absolute start-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-white/40 pointer-events-none";

export default function AuthShell({ title, subtitle, children }) {
  const { t, lang, toggleLanguage } = useLanguage();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setIndex((n) => (n + 1) % SLIDES.length), 5500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center p-4 sm:p-8 bg-gradient-to-br from-[#efe6cc] via-[#f4efe3] to-[#cdbf99]">
      <div className="absolute -top-32 -start-32 w-[28rem] h-[28rem] rounded-full bg-white/40 blur-3xl animate-blob pointer-events-none" />
      <div className="absolute -bottom-40 -end-24 w-[32rem] h-[32rem] rounded-full bg-[#664d1a]/20 blur-3xl animate-blob delay-300 pointer-events-none" />

      <div className="animate-scale-in relative w-full max-w-[1040px] grid md:grid-cols-2 gap-3 rounded-[1.75rem] bg-ink-800 p-3 shadow-[0_40px_80px_-30px_rgba(15,13,10,0.75)] ring-1 ring-black/20">
        {/* ---------- photo panel ---------- */}
        <div className="relative min-h-[250px] md:min-h-[640px] overflow-hidden rounded-2xl bg-ink-900">
          {SLIDES.map((s, n) => (
            <img
              key={s.src}
              src={s.src}
              alt={s.alt}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
                n === index ? "opacity-100 lp-kenburns" : "opacity-0"
              }`}
              style={{ objectPosition: s.pos }}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/40" />

          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-5">
            <div className="flex items-center gap-2.5 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#ddc476] via-[#c29b3a] to-[#876622] text-ink-900 shadow-lg">
                <Scale className="h-5 w-5" />
              </span>
              <span className="text-lg font-bold tracking-tight">
                Legal <span className="text-[#ddc476]">Path</span>
              </span>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur transition-colors hover:bg-white/25"
            >
              {t("auth.backToSite")}
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
            <p key={index} className="animate-fade-up lp-font-display text-2xl sm:text-[28px] font-light leading-snug text-white max-w-[16rem]">
              {t(SLIDES[index].key)}
            </p>
            <div className="mt-5 flex items-center gap-2">
              {SLIDES.map((s, n) => (
                <button
                  key={s.src}
                  type="button"
                  onClick={() => setIndex(n)}
                  aria-label={`Slide ${n + 1}`}
                  className={`h-1 rounded-full transition-all duration-500 ${
                    n === index ? "w-12 bg-[#ddc476]" : "w-7 bg-white/40 hover:bg-white/60"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* ---------- form panel ---------- */}
        <div className="relative flex flex-col justify-center px-4 py-10 sm:px-10 lg:px-12">
          <button
            type="button"
            onClick={toggleLanguage}
            className="absolute end-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white/70 transition-colors hover:border-[#d0ae52]/60 hover:text-white"
          >
            <Languages className="h-3.5 w-3.5" />
            {lang === "en" ? t("nav.langToggle") : t("nav.langToggleUrdu")}
          </button>

          <h1 className="lp-font-display text-3xl sm:text-4xl font-medium text-white">{title}</h1>
          {subtitle && <p className="mt-3 text-sm text-white/55">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
