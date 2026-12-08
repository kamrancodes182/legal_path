"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown, MessageSquare, Users, ArrowRight, Mail,
} from "lucide-react";
import { isLoggedIn } from "@/lib/api";
import { useLanguage } from "../lib/LanguageContext";
import Reveal from "../components/Reveal";
import ServicesShowcase from "../components/ServicesShowcase";

export default function ServicesPage() {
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

  const dock = [
    { icon: MessageSquare, label: t("home.how.nodes.ai"), onClick: () => go("/ai-qa") },
    { icon: Users, label: t("home.how.nodes.lawyers"), onClick: () => go("/find-lawyers") },
    { icon: Mail, label: t("footer.contactUs"), onClick: () => router.push("/contact") },
  ];

  return (
    <div className="relative overflow-hidden bg-[#f7f3e8]">
      <div className="lp-glow pointer-events-none absolute -top-32 start-1/4 h-[30rem] w-[30rem] rounded-full bg-[#c29b3a]/15 blur-3xl" />
      <div className="lp-glow pointer-events-none absolute top-[40rem] -end-32 h-[28rem] w-[28rem] rounded-full bg-[#8a2a38]/10 blur-3xl" style={{ animationDelay: "2s" }} />

      {/* ---------- floating quick tabs ---------- */}
      <div className="fixed end-0 top-1/3 z-40 hidden flex-col gap-2 md:flex">
        {dock.map(({ icon: Icon, label, onClick }, i) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            aria-label={label}
            style={{ animationDelay: `${0.6 + i * 0.15}s` }}
            className="lp-line-in group flex h-12 w-12 items-center overflow-hidden rounded-s-2xl bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1c1914] shadow-lg shadow-[#a8812c]/30 transition-[width] duration-300 hover:w-44 focus-visible:w-44"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center">
              <Icon className="h-5 w-5" />
            </span>
            <span className="whitespace-nowrap pe-4 text-sm font-semibold">{label}</span>
          </button>
        ))}
      </div>

      {/* ---------- title ---------- */}
      <section className="relative px-6 pb-6 pt-20 text-center">
        <p className="lp-line-in text-xs font-semibold uppercase tracking-[0.3em] text-[#876622]">{t("servicesPage.kicker")}</p>
        <h1 className="lp-line-in lp-font-display mt-4 text-4xl font-medium text-[#1b1b1b] sm:text-5xl lg:text-6xl" style={{ animationDelay: "0.15s" }}>
          {t("servicesPage.title")}
        </h1>
        <div className="lp-line-in mx-auto mt-5 h-px w-24 bg-gradient-to-r from-transparent via-[#c29b3a] to-transparent" style={{ animationDelay: "0.3s" }} />
        <a
          href="#about"
          aria-label={t("servicesPage.scroll")}
          className="lp-line-in mx-auto mt-8 flex h-11 w-11 animate-bounce items-center justify-center rounded-full border border-[#c29b3a]/50 text-[#876622] transition-colors hover:bg-[#c29b3a] hover:text-white"
          style={{ animationDelay: "0.45s" }}
        >
          <ChevronDown className="h-5 w-5" />
        </a>
      </section>

      <ServicesShowcase />

      {/* ---------- closing ---------- */}
      <section className="relative mx-auto max-w-6xl px-6 pb-24 lg:px-12">
        <Reveal>
          <div className="lp-dark-bg relative overflow-hidden rounded-[2rem] px-8 py-12 text-center text-white sm:px-14">
            <div className="lp-grid-pattern pointer-events-none absolute inset-0 opacity-40" />
            <div className="lp-glow pointer-events-none absolute -top-20 start-1/2 h-60 w-60 -translate-x-1/2 rounded-full bg-[#c29b3a]/30 blur-3xl" />
            <div className="relative">
              <h2 className="lp-font-display text-2xl font-light sm:text-3xl">{t("servicesPage.ctaTitle")}</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/65">{t("servicesPage.ctaText")}</p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => go("/ai-qa")} className="lp-gold-btn inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold">
                  {t("servicesPage.ctaAsk")}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </button>
                <Link href="/find-lawyers" className="inline-flex items-center gap-2 rounded-full border border-white/30 px-7 py-3 text-sm font-semibold text-white transition-all hover:border-white/60 hover:bg-white/10">
                  {t("servicesPage.ctaLawyer")}
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
