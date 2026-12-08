"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Scale, ChevronRight, Languages, LogIn, LogOut, LayoutDashboard } from "lucide-react";
import { useAuthStore } from "../lib/authStore";
import { useLanguage } from "../lib/LanguageContext";
import { clearSession } from "@/lib/api";
import { getNavItems, isActivePath } from "../lib/navItems";

// Collapsed icon rail that expands on hover (or keyboard focus) and collapses when the cursor leaves.
export default function SideRail() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoggedIn, logout } = useAuthStore();
  const { lang, toggleLanguage, t } = useLanguage();

  const items = getNavItems(user?.role);
  const initials = user?.name
    ? user.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
    : "?";

  // Label that fades/slides in when the rail opens
  const label = "whitespace-nowrap opacity-0 -translate-x-2 rtl:translate-x-2 group-hover/rail:opacity-100 group-hover/rail:translate-x-0 group-focus-within/rail:opacity-100 group-focus-within/rail:translate-x-0 transition-all duration-300";

  function handleLogout() {
    logout();
    clearSession();
    router.push("/");
  }

  return (
    <aside
      aria-label="Main navigation"
      className="group/rail hidden md:flex fixed top-20 bottom-0 start-0 z-40 w-[72px] hover:w-[288px] focus-within:w-[288px]
        flex-col lp-dark-bg text-white overflow-hidden
        shadow-[4px_0_30px_-8px_rgba(3,22,81,0.55)]
        transition-[width] duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      {/* decoration */}
      <div className="absolute inset-0 lp-grid-pattern opacity-40 pointer-events-none" />
      <div className="absolute -bottom-24 -start-16 w-56 h-56 rounded-full bg-gold-400/20 blur-3xl animate-blob pointer-events-none" />
      <div
        className="absolute top-0 bottom-0 end-0 w-[3px] pointer-events-none opacity-80"
        style={{
          background: "linear-gradient(180deg,#ead9a3,#a8812c,#c29b3a,#ead9a3)",
          backgroundSize: "100% 300%",
          animation: "lp-gradient-shift 6s ease infinite",
        }}
      />

      {/* header */}
      <div className="relative flex items-center gap-3 px-[14px] pt-5 pb-4">
        <div className="shrink-0 w-11 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center animate-pulse-ring">
          <Scale className="w-6 h-6" />
        </div>
        <div className={`leading-tight ${label}`}>
          <p className="font-bold tracking-tight">Legal <span className="text-gold-300">Path</span></p>
          <p className="text-[10px] uppercase tracking-[0.2em] text-gold-200/80">Law made accessible</p>
        </div>
      </div>

      {/* hover hint, visible only while collapsed */}
      <div className="relative flex justify-center -mt-1 mb-1 h-5 group-hover/rail:opacity-0 group-focus-within/rail:opacity-0 transition-opacity duration-200">
        <ChevronRight className="w-4 h-4 text-gold-300 rtl:rotate-180 animate-[lp-nudge_1.4s_ease-in-out_infinite]" />
      </div>

      {/* links */}
      <nav className="relative flex-1 overflow-y-auto overflow-x-hidden px-[10px] py-2 space-y-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map(({ Icon, labelKey, href }, i) => {
          const active = isActivePath(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              title={t(labelKey)}
              style={{ animationDelay: `${120 + i * 60}ms` }}
              className={`group/item animate-rail-in relative flex items-center gap-3 h-12 rounded-xl px-[10px]
                transition-all duration-300
                ${active
                  ? "bg-white text-[#0f0d0a] shadow-lg shadow-black/20"
                  : "text-gold-100/90 hover:bg-white/12 hover:text-white hover:translate-x-1 rtl:hover:-translate-x-1"}`}
            >
              {active && (
                <span className="absolute -start-[10px] top-2 bottom-2 w-1 rounded-e-full bg-gold-300" />
              )}
              <span
                className={`shrink-0 w-7 h-7 flex items-center justify-center transition-transform duration-300
                  group-hover/item:scale-125 group-hover/item:-rotate-6
                  ${active ? "text-[#a8812c]" : ""}`}
              >
                <Icon className="w-[22px] h-[22px]" />
              </span>
              <span className={`text-sm font-medium ${label}`} style={{ transitionDelay: `${i * 18}ms` }}>
                {t(labelKey)}
              </span>
              {active && (
                <span className="ms-auto relative flex w-2 h-2 opacity-0 group-hover/rail:opacity-100 transition-opacity duration-300">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-gold-400 opacity-75 animate-ping" />
                  <span className="relative inline-flex w-2 h-2 rounded-full bg-[#a8812c]" />
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* footer actions */}
      <div className="relative border-t border-white/10 px-[10px] py-3 space-y-1.5">
        <button
          onClick={toggleLanguage}
          title={lang === "en" ? t("nav.langToggle") : t("nav.langToggleUrdu")}
          className="group/item w-full flex items-center gap-3 h-11 rounded-xl px-[10px] text-gold-100/90 hover:bg-white/12 hover:text-white transition-all"
        >
          <span className="shrink-0 w-7 h-7 flex items-center justify-center transition-transform group-hover/item:scale-125">
            <Languages className="w-[22px] h-[22px]" />
          </span>
          <span className={`text-sm font-medium ${label}`}>
            {lang === "en" ? t("nav.langToggle") : t("nav.langToggleUrdu")}
          </span>
        </button>

        {isLoggedIn ? (
          <>
            <button
              onClick={() => router.push(user?.role === "lawyer" ? "/dashboard/lawyer" : "/dashboard/user")}
              className="group/item w-full flex items-center gap-3 rounded-xl px-[6px] py-2 hover:bg-white/12 transition-all text-start"
            >
              <span className="shrink-0 w-9 h-9 rounded-full bg-gradient-to-br from-gold-400 to-[#1c1914] ring-2 ring-white/40 flex items-center justify-center text-xs font-bold transition-transform group-hover/item:scale-110">
                {initials}
              </span>
              <span className={`min-w-0 ${label}`}>
                <span className="block text-sm font-semibold truncate max-w-[170px]">{user?.name}</span>
                <span className="flex items-center gap-1 text-[11px] text-gold-200 capitalize">
                  <LayoutDashboard className="w-3 h-3" /> {user?.role} · {t("nav.dashboard")}
                </span>
              </span>
            </button>
            <button
              onClick={handleLogout}
              className="group/item w-full flex items-center gap-3 h-11 rounded-xl px-[10px] text-rose-200 hover:bg-rose-500/20 hover:text-white transition-all"
            >
              <span className="shrink-0 w-7 h-7 flex items-center justify-center transition-transform group-hover/item:scale-125">
                <LogOut className="w-[22px] h-[22px]" />
              </span>
              <span className={`text-sm font-medium ${label}`}>{t("nav.logout")}</span>
            </button>
          </>
        ) : (
          <button
            onClick={() => router.push("/login")}
            className="group/item w-full flex items-center gap-3 h-11 rounded-xl px-[10px] bg-white text-[#0f0d0a] font-semibold hover:-translate-y-0.5 transition-all"
          >
            <span className="shrink-0 w-7 h-7 flex items-center justify-center">
              <LogIn className="w-[22px] h-[22px]" />
            </span>
            <span className={`text-sm ${label}`}>{t("nav.login")}</span>
          </button>
        )}
      </div>
    </aside>
  );
}
