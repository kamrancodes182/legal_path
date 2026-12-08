"use client";

import { useState, useEffect } from 'react';
import { Mail, Lock, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { useRouter } from "next/navigation";
import { loginUser } from "@/lib/api";
import { useAuthStore } from "../lib/authStore";
import { useLanguage } from "../lib/LanguageContext";
import AuthShell, { authInput, authLabel, authIcon } from "../components/AuthShell";

export default function LoginPage() {
  const router = useRouter();
  const loginStore = useAuthStore((state) => state.login);
  const { isLoggedIn, user, authInitialized } = useAuthStore();
  const { t } = useLanguage();

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("session") === "expired") {
      setSessionNotice("Your session has expired. Please sign in again.");
    }
  }, []);

  useEffect(() => {
    if (!authInitialized) return;
    if (!isLoggedIn || !user) return;
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    if (next && next.startsWith("/") && !next.startsWith("//")) {
      router.replace(next);
      return;
    }
    router.replace(user.role === 'admin' ? '/admin/lawyers' : user.role === 'lawyer' ? '/dashboard/lawyer' : '/dashboard/user');
  }, [authInitialized, isLoggedIn, user, router]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await loginUser(formData.email, formData.password);
      loginStore(data.user, data.access_token);

      const params = new URLSearchParams(window.location.search);
      const next = params.get("next");
      if (next && next.startsWith("/") && !next.startsWith("//")) {
        router.replace(next);
        return;
      }

      router.push(data.user.role === 'admin' ? '/admin/lawyers' : data.user.role === 'lawyer' ? '/dashboard/lawyer' : '/dashboard/user');
    } catch (err) {
      setError(err.message || t("login.loginFailed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={t("auth.welcomeBack")} subtitle={t("login.subtitle")}>
      {sessionNotice && (
        <div className="mb-5 flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{sessionNotice}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-5 flex items-center gap-2 rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <label className={authLabel} htmlFor="login-email">{t("login.emailLabel")}</label>
          <div className="relative">
            <Mail className={authIcon} />
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder={t("login.emailPlaceholder")}
              className={authInput}
            />
          </div>
        </div>

        <div>
          <label className={authLabel} htmlFor="login-password">{t("login.passwordLabel")}</label>
          <div className="relative">
            <Lock className={authIcon} />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder={t("login.passwordPlaceholder")}
              className={authInput}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
              className="absolute end-3 top-1/2 -translate-y-1/2 text-white/45 transition-colors hover:text-white focus:outline-none"
            >
              {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="lp-gold-btn flex w-full items-center justify-center gap-2 rounded-lg py-3.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" />{t("login.signingIn")}</> : t("login.signIn")}
        </button>
      </form>

      <div className="mt-8">
        <div className="flex items-center gap-3 text-xs text-white/40">
          <span className="h-px flex-1 bg-white/10" />
          {t("login.noAccount")}
          <span className="h-px flex-1 bg-white/10" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => router.push('/register/user')}
            className="rounded-lg border border-white/15 px-3 py-3 text-sm font-medium text-white/85 transition-all hover:-translate-y-0.5 hover:border-[#d0ae52]/60 hover:bg-white/5 hover:text-white"
          >
            {t("login.registerAsUser")}
          </button>
          <button
            type="button"
            onClick={() => router.push('/register/lawyer')}
            className="rounded-lg border border-white/15 px-3 py-3 text-sm font-medium text-white/85 transition-all hover:-translate-y-0.5 hover:border-[#d0ae52]/60 hover:bg-white/5 hover:text-white"
          >
            {t("login.registerAsLawyer")}
          </button>
        </div>
        <p className="mt-5 text-center text-xs text-white/50">
          <button
            type="button"
            onClick={() => router.push('/login/lawyer')}
            className="underline-offset-4 transition-colors hover:text-[#ddc476] hover:underline"
          >
            {t("auth.lawyerLoginLink")}
          </button>
        </p>
      </div>
    </AuthShell>
  );
}
