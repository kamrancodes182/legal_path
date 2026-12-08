"use client";

import Link from "next/link";
import { Scale, ShieldCheck } from "lucide-react";
import { useLanguage } from "../lib/LanguageContext";

function Column({ title, links }) {
  return (
    <div>
      <h4 className="mb-4 text-sm font-bold text-ink-900">{title}</h4>
      <ul className="space-y-2.5">
        {links.map(([href, label]) => (
          <li key={href + label}>
            <Link
              href={href}
              className="inline-block text-[13px] text-gray-500 transition-all hover:translate-x-1 hover:text-ink-900 rtl:hover:-translate-x-1"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Footer() {
  const { t, lang } = useLanguage();
  const wordmarkSize =
    lang === "ur"
      ? "pt-4 text-[14vw] leading-[1.7] sm:text-[11vw] lg:text-[9rem]"
      : "pt-8 text-[19vw] leading-[0.8] sm:text-[15vw] lg:text-[13rem]";

  const services = [
    ["/ai-qa", t("subNav.aiQA")],
    ["/document-generation", t("subNav.documentGeneration")],
    ["/document-analysis", t("subNav.documentAnalysis")],
    ["/find-lawyers", t("subNav.findLawyers")],
  ];
  const resources = [
    ["/services", t("home.ourServices")],
    ["/inheritance-calculator", t("subNav.inheritanceCalculator")],
    ["/institiutions", t("subNav.institutions")],
    ["/register/lawyer", t("footer.forLawyers")],
  ];
  const company = [
    ["/about", t("footer.aboutLink")],
    ["/contact", t("footer.contactUs")],
    ["/terms", t("footer.terms")],
    ["/privacy", t("footer.privacy")],
  ];

  return (
    <footer className="relative mt-4 overflow-hidden rounded-t-[2.5rem] border-t border-[#e8dfc6] bg-white">
      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-8 lg:px-12 lg:pt-12">
        {/* floating card */}
        <div className="relative z-10 rounded-3xl border border-[#efe6cc] bg-white p-6 shadow-[0_18px_50px_-20px_rgba(60,45,15,0.25)] sm:p-9">
          <div className="grid gap-10 lg:grid-cols-[1.4fr_2fr]">
            <div>
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#1c1914] to-[#2b2118] shadow-md">
                  <Scale className="h-5 w-5 text-gold-300" />
                </span>
                <span className="text-xl font-bold tracking-tight text-ink-900">
                  Legal <span className="text-gold-600">Path</span>
                </span>
              </div>
              <p className="max-w-sm text-[13px] leading-relaxed text-gray-500">{t("footer.tagline")}</p>
              <p className="mt-4 inline-flex items-start gap-2 text-xs font-medium text-gold-700">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{t("footer.trust")}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
              <Column title={t("footer.servicesHeading")} links={services} />
              <Column title={t("footer.resourcesHeading")} links={resources} />
              <div className="col-span-2 sm:col-span-1">
                <Column title={t("footer.companyHeading")} links={company} />
              </div>
            </div>
          </div>

          <div className="mt-9 flex flex-col items-center justify-between gap-3 border-t border-[#efe6cc] pt-5 text-xs text-gray-500 sm:flex-row">
            <p>{t("footer.copyright", { year: new Date().getFullYear() })}</p>
            <div className="flex items-center gap-5">
              <Link href="/terms" className="underline underline-offset-4 transition hover:text-ink-900">{t("footer.terms")}</Link>
              <Link href="/privacy" className="underline underline-offset-4 transition hover:text-ink-900">{t("footer.privacy")}</Link>
            </div>
          </div>
        </div>
      </div>

      {/* giant faded wordmark, cut off by the bottom edge */}
      <div className="pointer-events-none relative -mt-3 select-none overflow-hidden" aria-hidden="true">
        <p className={`whitespace-nowrap bg-gradient-to-b from-[#e8dfc6] to-white bg-clip-text text-center font-black tracking-tighter text-transparent ${wordmarkSize}`}>
          {t("footer.wordmark")}
        </p>
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-white to-transparent" />
      </div>
    </footer>
  );
}
