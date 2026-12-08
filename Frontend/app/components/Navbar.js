"use client";

import { Scale, ChevronDown, LogOut, LayoutDashboard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useAuthStore } from "../lib/authStore";
import { clearSession } from "@/lib/api";
import { useLanguage } from "../lib/LanguageContext";
import { useUiStore } from "../lib/uiStore";

export default function Navbar() {
  const router = useRouter();
  const drawerOpen = useUiStore((s) => s.drawerOpen);
  const toggleDrawer = useUiStore((s) => s.toggleDrawer);
  const { user, isLoggedIn, logout, authInitialized } = useAuthStore();
  const { lang, toggleLanguage, t } = useLanguage();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleLogout() {
    logout();
    clearSession();
    setMenuOpen(false);
    router.push("/");
  }

  function goToDashboard() {
    setMenuOpen(false);
    router.push(user?.role === "lawyer" ? "/dashboard/lawyer" : "/dashboard/user");
  }

  const initials = user?.name
    ? user.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
    : "?";

  return (
    <header className="bg-ink-900/95 backdrop-blur border-b border-gold-500/25 sticky top-0 z-50 shadow-lg shadow-black/20">
      <div className="max-w-7xl mx-auto px-6 lg:px-12">
        <div className="flex items-center justify-between h-20">

          <div className="flex items-center gap-3 sm:gap-4">
          {isLoggedIn && (
          <button
            type="button"
            onClick={toggleDrawer}
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            className="group/burger md:hidden w-11 h-11 rounded-xl flex flex-col items-center justify-center gap-[5px] border border-gold-500/30 bg-white/5 hover:bg-gold-500/15 transition-colors"
          >
            <span className={`block h-0.5 rounded-full bg-gold-400 transition-all duration-300 ${drawerOpen ? "w-5 translate-y-[7px] rotate-45" : "w-5 group-hover/burger:w-4"}`} />
            <span className={`block h-0.5 rounded-full bg-gold-400 transition-all duration-300 ${drawerOpen ? "w-0 opacity-0" : "w-4 group-hover/burger:w-5"}`} />
            <span className={`block h-0.5 rounded-full bg-gold-400 transition-all duration-300 ${drawerOpen ? "w-5 -translate-y-[7px] -rotate-45" : "w-5 group-hover/burger:w-3"}`} />
          </button>
          )}

          <div
            className="group flex items-center gap-3 cursor-pointer"
            onClick={() => router.push("/")}
          >
            <div className="w-11 h-11 bg-gradient-to-br from-gold-300 via-gold-500 to-gold-700 rounded-xl flex items-center justify-center shadow-lg shadow-ink-900/25 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-105">
              <Scale className="w-6 h-6 text-ink-900" />
            </div>
            <div className="leading-tight">
              <span className="block text-xl font-bold tracking-tight text-white">
                Legal <span className="text-gold-400">Path</span>
              </span>
              <span className="hidden sm:block text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-300/70">
                Law made accessible
              </span>
            </div>
          </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">

            <button
              onClick={toggleLanguage}
              className="hidden sm:block px-4 py-2 text-sm font-medium text-gold-200 bg-transparent border border-gold-500/40 rounded-lg hover:bg-gold-500/10 transition-colors"
            >
              {lang === "en" ? t("nav.langToggle") : t("nav.langToggleUrdu")}
            </button>

            {!authInitialized ? (
              <div
                className="w-24 h-9 rounded-lg bg-white/10 animate-pulse"
                aria-hidden
              />
            ) : isLoggedIn ? (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/10 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-gold-300 to-gold-600 flex items-center justify-center text-ink-900 text-xs font-bold select-none ring-2 ring-gold-200/60 shadow">
                    {initials}
                  </div>
                  <span className="text-sm font-medium text-white max-w-[120px] truncate hidden sm:block">
                    {user?.name}
                  </span>
                  <ChevronDown className="w-4 h-4 text-gold-300" />
                </button>

                {menuOpen && (
                  <div className="animate-scale-in origin-top-right absolute end-0 mt-2 w-52 bg-white border border-gray-100 rounded-2xl shadow-2xl py-1 z-50">
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="text-xs text-gray-500 capitalize">{user?.role}</p>
                      <p className="text-sm font-medium text-gray-900 truncate">{user?.name}</p>
                    </div>
                    <button
                      onClick={goToDashboard}
                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      {t("nav.dashboard")}
                    </button>
                    <div className="border-t border-gray-100 mt-1" />
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      {t("nav.logout")}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => router.push("/login")}
                  className="px-4 py-2 text-sm font-medium text-white bg-white/10 rounded-lg hover:bg-white/20 transition-colors"
                >
                  {t("nav.login")}
                </button>
                <button
                  onClick={() => router.push("/register/user")}
                  className="lp-gold-btn px-5 py-2 text-sm font-semibold rounded-lg"
                >
                  {t("nav.register")}
                </button>
              </div>
            )}

          </div>
        </div>
      </div>
    </header>
  );
}
