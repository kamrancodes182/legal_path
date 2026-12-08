"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import Navbar from "./Navbar";
import SideRail from "./SideRail";
import NavDrawer from "./NavDrawer";
import Footer from "./Footer";
import {
  verifySession,
  isAccessTokenExpired,
  clearSession,
  getToken,
} from "@/lib/api";
import { useAuthStore } from "../lib/authStore";
import { LanguageProvider } from "../lib/LanguageContext";

export default function ClientLayout({ children }) {
  const pathname = usePathname();
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const login = useAuthStore((s) => s.login);
  const logout = useAuthStore((s) => s.logout);
  const setAuthInitialized = useAuthStore((s) => s.setAuthInitialized);

  useEffect(() => {
    let cancelled = false;

    async function hydrateAuth() {
      try {
        const token = getToken();
        if (!token) return;
        if (isAccessTokenExpired(token)) {
          clearSession();
          logout();
          return;
        }
        const result = await verifySession();
        if (cancelled) return;
        if (result.ok && result.user) {
          login(result.user, token);
        }
      } finally {
        if (!cancelled) setAuthInitialized(true);
      }
    }

    hydrateAuth();
    return () => {
      cancelled = true;
    };
  }, [login, logout, setAuthInitialized]);

  // Login / register pages render their own full-page header
  const hideAll =
    pathname.startsWith("/login") ||
    pathname.startsWith("/register");

  return (
    <LanguageProvider>
      {!hideAll && <Navbar />}
      {!hideAll && isLoggedIn && <NavDrawer />}
      {!hideAll && isLoggedIn && <SideRail />}
      <div className={`transition-[padding] duration-300 ${!hideAll && isLoggedIn ? "md:ps-[72px]" : ""}`}>
        <main>{children}</main>
        {!hideAll && !pathname.startsWith("/ai-qa") && <Footer />}
      </div>
    </LanguageProvider>
  );
}
