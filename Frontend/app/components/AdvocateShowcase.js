"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ShieldCheck, Briefcase, Landmark, ArrowRight } from "lucide-react";
import { isLoggedIn } from "@/lib/api";
import { useLanguage } from "../lib/LanguageContext";
import Reveal from "./Reveal";

// the advocates featured on the home page (their names live in the translations)
const ADVOCATES = [
  { key: "a1", photo: "/images/lawyers/lawyer-1.jpg", years: 20, pos: "50% 8%", bg: "#7ec7fc" },
  { key: "a2", photo: "/images/lawyers/lawyer-2.jpg", years: 15, pos: "50% 8%", bg: "#a0d6fb" },
  { key: "a3", photo: "/images/lawyers/lawyer-3.jpg", years: 20, pos: "42% 8%", bg: "#8ac8f4" },
];
const DEFAULT_ACTIVE = 1; // the middle profile is open until someone hovers another

export default function AdvocateShowcase() {
  const router = useRouter();
  const { t } = useLanguage();
  const [active, setActive] = useState(DEFAULT_ACTIVE);

  const step = (d) => setActive((i) => (i + d + ADVOCATES.length) % ADVOCATES.length);

  const goToFinder = () => {
    if (!isLoggedIn()) {
      router.push(`/login?next=${encodeURIComponent("/find-lawyers")}`);
      return;
    }
    router.push("/find-lawyers");
  };

  const arrow =
    "flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1c1914] shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg active:scale-95";

  return (
    <section className="bg-white py-24">
      <div className="mx-auto max-w-6xl px-6 lg:px-12">
        <Reveal className="mb-10 flex items-end justify-between gap-6">
          <div>
            <h2 className="lp-font-display text-4xl font-medium lg:text-5xl">{t("home.v2.lawyersTitle")}</h2>
            <p className="mt-4 max-w-xl text-gray-500">{t("home.v2.lawyersSub")}</p>
          </div>
          <div className="hidden shrink-0 gap-2 sm:flex">
            <button type="button" onClick={() => step(-1)} aria-label="Previous advocate" className={arrow}>
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Next advocate" className={arrow}>
              <ChevronRight className="h-5 w-5 rtl:rotate-180" />
            </button>
          </div>
        </Reveal>

        <Reveal delay={100}>
          <div className="rounded-[2rem] border border-[#e8dfc6] bg-[#fbf8ee] p-3 shadow-[0_30px_60px_-35px_rgba(107,77,20,0.5)] sm:p-4">
            <div
              role="list"
              onMouseLeave={() => setActive(DEFAULT_ACTIVE)}
              className="flex h-[640px] flex-col gap-3 md:h-[620px] md:flex-row md:justify-center"
            >
              {ADVOCATES.map((a, i) => {
                const on = i === active;
                const name = `${t("home.v2.advocate")} ${t(`home.v2.advocates.${a.key}`)}`;
                return (
                  <div
                    key={a.key}
                    role="listitem"
                    tabIndex={0}
                    aria-label={name}
                    aria-current={on}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onClick={() => setActive(i)}
                    style={{ background: a.bg }}
                    className={`group relative min-h-0 min-w-0 cursor-pointer overflow-hidden rounded-3xl outline-none
                      transition-[flex-grow,width,box-shadow] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]
                      focus-visible:ring-2 focus-visible:ring-[#c29b3a]
                      ${on
                        ? "flex-[6] shadow-[0_24px_50px_-20px_rgba(60,40,10,0.55)] ring-1 ring-[#c29b3a]/50 md:w-[560px] md:flex-none"
                        : "flex-[1] md:w-[140px] md:flex-none"}`}
                  >
                    <img
                      src={a.photo}
                      alt={name}
                      draggable={false}
                      className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ${
                        on ? "scale-100 grayscale-0" : "scale-110 brightness-95 grayscale group-hover:brightness-100"
                      }`}
                      style={{ objectPosition: a.pos }}
                    />

                    {/* profile: slides up when the card opens; it sits below the face, never over it */}
                    <div
                      className={`absolute inset-x-0 bottom-0 border-t border-[#c29b3a]/40 bg-[#fbf8ee] px-5 py-4 transition-all duration-500 sm:px-6 sm:py-5 ${
                        on ? "translate-y-0 opacity-100 delay-200" : "pointer-events-none translate-y-full opacity-0"
                      }`}
                    >
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#876622]">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#c29b3a]" />
                        {t("home.v2.registeredAdvocate")}
                      </p>
                      <h3 className="lp-font-display mt-1 text-xl font-medium text-[#1b1b1b] sm:text-2xl">{name}</h3>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#664d1a]">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e8dfc6] bg-white px-3 py-1.5">
                          <Briefcase className="h-3.5 w-3.5 text-[#c29b3a]" />
                          {t("home.v2.yearsExp", { n: a.years })}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e8dfc6] bg-white px-3 py-1.5">
                          <Landmark className="h-3.5 w-3.5 text-[#c29b3a]" />
                          {t("home.v2.highCourtLicensed")}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Reveal>

        <Reveal className="mt-10 text-center">
          <button
            type="button"
            onClick={goToFinder}
            className="lp-gold-btn inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold"
          >
            {t("home.v2.viewAllLawyers")}
            <ArrowRight className="h-4 w-4 rtl:rotate-180" />
          </button>
        </Reveal>
      </div>
    </section>
  );
}
