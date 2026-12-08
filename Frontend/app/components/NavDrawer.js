"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Scale, X, LogOut, LayoutDashboard, Languages, LogIn, UserPlus } from "lucide-react";
import { useAuthStore } from "../lib/authStore";
import { useLanguage } from "../lib/LanguageContext";
import { useUiStore } from "../lib/uiStore";
import { clearSession } from "@/lib/api";
import { getNavItems, isActivePath } from "../lib/navItems";

export default function NavDrawer() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoggedIn, logout } = useAuthStore();
  const { lang, toggleLanguage, t } = useLanguage();
  const open = useUiStore((s) => s.drawerOpen);
  const closeDrawer = useUiStore((s) => s.closeDrawer);

  const items = getNavItems(user?.role);

  // Close after navigating
  useEffect(() => {
    closeDrawer();
  }, [pathname, closeDrawer]);

  // Esc to close + lock page scroll while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && closeDrawer();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, closeDrawer]);

  const initials = user?.name
    ? user.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
    : "?";

  function go(path) {
    closeDrawer();
    router.push(path);
  }

  function handleLogout() {
    logout();
    clearSession();
    closeDrawer();
    router.push("/");
  }

  return (
    <div className={`md:hidden fixed inset-0 z-[60] ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      {/* Backdrop */}
      <div
        onClick={closeDrawer}
        className={`absolute inset-0 bg-[#0f0d0a]/50 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Panel */}
      <aside
        className={`absolute top-0 bottom-0 start-0 w-[310px] max-w-[85vw] bg-white shadow-2xl flex flex-col
          transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]
          ${open ? "translate-x-0" : "ltr:-translate-x-full rtl:translate-x-full"}`}
      >
        <div className="lp-dark-bg relative overflow-hidden px-5 pt-5 pb-6 text-white">
          <div className="absolute inset-0 lp-grid-pattern opacity-60 pointer-events-none" />
          <div className="relative flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 bg-white/15 border border-white/25 rounded-xl flex items-center justify-center">
                <Scale className="w-5 h-5" />
              </div>
              <span className="text-lg font-bold tracking-tight">
                Legal <span className="text-gold-300">Path</span>
              </span>
            </div>
            <button
              onClick={closeDrawer}
              aria-label="Close menu"
              className="w-9 h-9 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 hover:rotate-90 transition-all duration-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {isLoggedIn ? (
            <div className="relative flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-white/20 border border-white/30 flex items-center justify-center font-bold">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="font-semibold truncate">{user?.name}</p>
                <p className="text-xs text-gold-200 capitalize">{user?.role}</p>
              </div>
            </div>
          ) : (
            <p className="relative text-sm text-gold-100/80">{t("home.subheading")}</p>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {items.map(({ Icon, labelKey, href }, i) => {
            const active = isActivePath(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                style={{ transitionDelay: open ? `${80 + i * 35}ms` : "0ms" }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium
                  transition-all duration-300
                  ${open ? "opacity-100 translate-x-0" : "opacity-0 ltr:-translate-x-4 rtl:translate-x-4"}
                  ${active
                    ? "bg-gradient-to-r from-[#1c1914] to-[#1c1914] text-white shadow-md shadow-ink-900/20"
                    : "text-gray-700 hover:bg-gold-50 hover:text-[#1c1914]"}`}
              >
                <Icon className="w-5 h-5" />
                {t(labelKey)}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-gray-100 p-4 space-y-2">
          <button
            onClick={toggleLanguage}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <Languages className="w-5 h-5 text-[#a8812c]" />
            {lang === "en" ? t("nav.langToggle") : t("nav.langToggleUrdu")}
          </button>

          {isLoggedIn ? (
            <>
              <button
                onClick={() => go(user?.role === "lawyer" ? "/dashboard/lawyer" : "/dashboard/user")}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <LayoutDashboard className="w-5 h-5 text-[#a8812c]" />
                {t("nav.dashboard")}
              </button>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-5 h-5" />
                {t("nav.logout")}
              </button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => go("/login")}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                {t("nav.login")}
              </button>
              <button
                onClick={() => go("/register/user")}
                className="lp-btn-primary flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold"
              >
                <UserPlus className="w-4 h-4" />
                {t("nav.register")}
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
