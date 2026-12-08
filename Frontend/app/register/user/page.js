"use client";

import { useState, useEffect } from 'react';
import { Mail, Lock, Eye, EyeOff, User, Phone, Loader2, AlertCircle } from 'lucide-react';
import { useRouter } from "next/navigation";
import { registerUser } from "@/lib/api";
import { useAuthStore } from "../../lib/authStore";
import { useLanguage } from "../../lib/LanguageContext";
import AuthShell, { authInput, authLabel, authIcon } from "../../components/AuthShell";

export default function LegalPathRegister() {
  const router = useRouter();
  const { isLoggedIn, user, authInitialized } = useAuthStore();
  const { t } = useLanguage();

  useEffect(() => {
    if (!authInitialized) return;
    if (isLoggedIn && user) {
      router.replace(user.role === 'lawyer' ? '/dashboard/lawyer' : '/dashboard/user');
    }
  }, [authInitialized, isLoggedIn, user, router]);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    name: '', email: '', password: '', confirmPassword: '', phone: ''
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError('');
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      setError(t("registerUser.errPasswordMatch"));
      return;
    }
    if (formData.password.length < 6) {
      setError(t("registerUser.errPasswordLength"));
      return;
    }
    if (!/\d/.test(formData.password)) {
      setError(t("registerUser.errPasswordNumber"));
      return;
    }
    if (formData.phone.length < 8) {
      setError(t("registerUser.errPhoneLength"));
      return;
    }
    if (formData.phone.length > 15) {
      setError(t("registerUser.errPhoneLength"));
      return;
    }
    if (
          !formData.email.includes("@") ||
          !formData.email.includes(".com") ||
          formData.email.startsWith("@") ||
          formData.email.endsWith("@") ||
          formData.email.indexOf("@") === formData.email.length - 1 ||
          formData.email.split("@")[0].length === 0 ||
          formData.email.split("@")[1].split(".com")[0].length === 0
        ) {
          setError(t("registerUser.errEmailInvalid"));
          return;
        }
    setLoading(true);
    setError('');
    try {
      await registerUser(formData);
      router.push('/login');
    } catch (err) {
      setError(err.message || t("registerUser.errRegistrationFailed"));
    } finally {
      setLoading(false);
    }
  };

  const eyeBtn = "absolute end-3 top-1/2 -translate-y-1/2 text-white/45 transition-colors hover:text-white focus:outline-none";

  return (
    <AuthShell
      title={t("auth.createTitle")}
      subtitle={
        <>
          {t("registerUser.haveAccount")}{" "}
          <button
            type="button"
            onClick={() => router.push("/login")}
            className="font-medium text-[#ddc476] underline underline-offset-4 transition-colors hover:text-white"
          >
            {t("registerUser.login")}
          </button>
        </>
      }
    >
      {error && (
        <div role="alert" className="mb-5 flex items-center gap-2 rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleRegister} className="space-y-4">
        <div>
          <label className={authLabel} htmlFor="reg-name">{t("registerUser.nameLabel")}</label>
          <div className="relative">
            <User className={authIcon} />
            <input id="reg-name" type="text" name="name" required autoComplete="name" value={formData.name} onChange={handleChange}
              placeholder={t("registerUser.namePlaceholder")} className={authInput} />
          </div>
        </div>

        <div>
          <label className={authLabel} htmlFor="reg-email">{t("registerUser.emailLabel")}</label>
          <div className="relative">
            <Mail className={authIcon} />
            <input id="reg-email" type="email" name="email" required autoComplete="email" value={formData.email} onChange={handleChange}
              placeholder={t("registerUser.emailPlaceholder")} className={authInput} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={authLabel} htmlFor="reg-password">{t("registerUser.passwordLabel")}</label>
            <div className="relative">
              <Lock className={authIcon} />
              <input id="reg-password" type={showPassword ? "text" : "password"} name="password" required autoComplete="new-password"
                value={formData.password} onChange={handleChange} placeholder="••••••••"
                className={`${authInput} pe-11`} />
              <button type="button" onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")} className={eyeBtn}>
                {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
              </button>
            </div>
          </div>

          <div>
            <label className={authLabel} htmlFor="reg-confirm">{t("registerUser.confirmPasswordLabel")}</label>
            <div className="relative">
              <Lock className={authIcon} />
              <input id="reg-confirm" type={showConfirmPassword ? "text" : "password"} name="confirmPassword" required autoComplete="new-password"
                value={formData.confirmPassword} onChange={handleChange} placeholder="••••••••"
                className={`${authInput} pe-11`} />
              <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? t("auth.hidePassword") : t("auth.showPassword")} className={eyeBtn}>
                {showConfirmPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
              </button>
            </div>
          </div>
        </div>

        <div>
          <label className={authLabel} htmlFor="reg-phone">{t("registerUser.contactLabel")}</label>
          <div className="relative">
            <Phone className={authIcon} />
            <input id="reg-phone" type="tel" name="phone" autoComplete="tel" value={formData.phone} onChange={handleChange}
              placeholder="+923001234567" className={authInput} />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="lp-gold-btn mt-2 flex w-full items-center justify-center gap-2 rounded-lg py-3.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" />{t("registerUser.creatingAccount")}</> : t("registerUser.register")}
        </button>
      </form>

      <div className="mt-6">
        <div className="flex items-center gap-3 text-xs text-white/40">
          <span className="h-px flex-1 bg-white/10" />
          {t("registerUser.orRegisterAs")}
          <span className="h-px flex-1 bg-white/10" />
        </div>
        <button
          type="button"
          onClick={() => router.push("/register/lawyer")}
          className="mt-4 w-full rounded-lg border border-white/15 px-3 py-3 text-sm font-medium text-white/85 transition-all hover:-translate-y-0.5 hover:border-[#d0ae52]/60 hover:bg-white/5 hover:text-white"
        >
          {t("registerUser.lawyer")}
        </button>
      </div>
    </AuthShell>
  );
}
