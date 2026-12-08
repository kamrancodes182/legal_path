"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User, Lock, EyeOff, Scale, Loader2, AlertCircle, ArrowRight, Languages } from "lucide-react";
import { loginUser, clearSession } from "@/lib/api";
import { useAuthStore } from "../../lib/authStore";
import { useLanguage } from "../../lib/LanguageContext";
import GavelBackdrop from "../../components/GavelBackdrop";

const REMEMBER_KEY = "legalpath_lawyer_email";

const pillInput =
  "w-full rounded-full border border-white/25 bg-white/[0.09] ps-6 pe-14 py-3.5 text-sm font-medium text-white " +
  "placeholder:text-white/70 backdrop-blur-sm transition-all duration-300 " +
  "focus:border-[#ddc476] focus:bg-white/[0.14] focus:ring-4 focus:ring-[#ddc476]/20 focus:outline-none";

export default function LawyerLoginPage() {
  const router = useRouter();
  const loginStore = useAuthStore((s) => s.login);
  const { isLoggedIn, user, authInitialized } = useAuthStore();
  const { lang, toggleLanguage, t } = useLanguage();

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // restore the remembered email (read after mount to keep server and browser output identical)
  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const saved = localStorage.getItem(REMEMBER_KEY);
        if (saved) {
          setFormData((f) => ({ ...f, email: saved }));
          setRemember(true);
        }
      } catch {}
    });
  }, []);

  useEffect(() => {
    if (!authInitialized || !isLoggedIn || !user) return;
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    if (next && next.startsWith("/") && !next.startsWith("//")) {
      router.replace(next);
      return;
    }
    router.replace(user.role === "lawyer" ? "/dashboard/lawyer" : "/dashboard/user");
  }, [authInitialized, isLoggedIn, user, router]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await loginUser(formData.email, formData.password);

      // this portal is for lawyers only: drop the session a client account just created
      if (data.user?.role !== "lawyer") {
        clearSession();
        setError(t("auth.notLawyer"));
        return;
      }

      try {
        if (remember) localStorage.setItem(REMEMBER_KEY, formData.email);
        else localStorage.removeItem(REMEMBER_KEY);
      } catch {}

      loginStore(data.user, data.access_token);
      router.push("/dashboard/lawyer");
    } catch (err) {
      setError(err.message || t("login.loginFailed"));
    } finally {
      setLoading(false);
    }
  };

  const glassPill =
    "inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/85 backdrop-blur transition-colors hover:bg-white/20 hover:text-white";

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink-900 flex items-center justify-center p-4">
      <GavelBackdrop />

      {/* ---------- top actions ---------- */}
      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between p-5">
        <Link href="/" className={glassPill}>
          <ArrowRight className="h-3.5 w-3.5 rotate-180 rtl:rotate-0" />
          {t("auth.backToSite")}
        </Link>
        <button type="button" onClick={toggleLanguage} className={glassPill}>
          <Languages className="h-3.5 w-3.5" />
          {lang === "en" ? t("nav.langToggle") : t("nav.langToggleUrdu")}
        </button>
      </div>

      {/* ---------- glass card ---------- */}
      <div className="animate-scale-in relative z-10 w-full max-w-[420px]">
        <div className="relative overflow-hidden rounded-3xl border border-white/25 bg-white/[0.08] px-7 py-9 shadow-[0_40px_90px_-25px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:px-9">
          <div className="pointer-events-none absolute inset-y-0 start-0 w-1/3 overflow-hidden">
            <div className="lp-sheen h-full w-full bg-gradient-to-r from-transparent via-white/15 to-transparent" />
          </div>

          <div className="relative">
            <div className="animate-fade-up flex flex-col items-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ddc476] via-[#c29b3a] to-[#876622] text-ink-900 shadow-lg shadow-[#c29b3a]/30 animate-pulse-ring">
                <Scale className="h-7 w-7" />
              </span>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.3em] text-[#ddc476]">{t("auth.lawyerPortal")}</p>
              <h1 className="mt-1 text-4xl font-extrabold tracking-tight text-white">{t("auth.lawyerLoginTitle")}</h1>
            </div>

            {error && (
              <div role="alert" className="animate-fade-up mt-6 flex items-start gap-2 rounded-2xl border border-red-300/30 bg-red-500/15 p-3 text-sm text-red-100">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-7 space-y-4">
              <div className="animate-fade-up delay-100 relative">
                <input
                  type="email"
                  required
                  autoComplete="email"
                  aria-label={t("auth.lawyerEmail")}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder={t("auth.lawyerEmail")}
                  className={pillInput}
                />
                <User className="pointer-events-none absolute end-5 top-1/2 h-5 w-5 -translate-y-1/2 text-white" />
              </div>

              <div className="animate-fade-up delay-200 relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  aria-label={t("auth.lawyerPassword")}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder={t("auth.lawyerPassword")}
                  className={pillInput}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                  className="absolute end-5 top-1/2 -translate-y-1/2 text-white transition-transform hover:scale-110 focus:outline-none"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                </button>
              </div>

              <label className="animate-fade-up delay-300 flex cursor-pointer items-center gap-2 px-1 text-xs font-medium text-white/85">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#c29b3a]"
                />
                {t("auth.rememberMe")}
              </label>

              <button
                type="submit"
                disabled={loading}
                className="animate-fade-up delay-400 group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-white py-3.5 text-sm font-bold text-ink-900 shadow-lg shadow-black/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#f4ecd0] hover:shadow-xl hover:shadow-[#c29b3a]/30 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? (
                  <><Loader2 className="h-4 w-4 animate-spin" />{t("login.signingIn")}</>
                ) : (
                  <>
                    {t("auth.lawyerSignIn")}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
                  </>
                )}
              </button>
            </form>

            <p className="animate-fade-up delay-500 mt-6 text-center text-sm text-white/85">
              {t("auth.lawyerNoAccount")}{" "}
              <button
                type="button"
                onClick={() => router.push("/register/lawyer")}
                className="font-bold text-white underline-offset-4 hover:text-[#ddc476] hover:underline"
              >
                {t("auth.lawyerRegister")}
              </button>
            </p>
            <p className="animate-fade-up delay-500 mt-2 text-center text-xs text-white/55">
              <Link href="/login" className="underline-offset-4 transition-colors hover:text-white hover:underline">
                {t("auth.clientLogin")}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
