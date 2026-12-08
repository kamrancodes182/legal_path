"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Check,
  Camera,
  ChevronRight,
  ChevronLeft,
  UploadCloud,
  ShieldCheck,
  FileText,
  Briefcase,
  User,
  Phone,
  GraduationCap,
  Loader2,
  Scale,
  ArrowRight,
  Languages,
  AlertCircle
} from 'lucide-react';
import { useRouter } from "next/navigation";
import { registerLawyer, checkLicenceCard } from "../../lib/api";
import CameraCapture from "../../components/CameraCapture";
import { useAuthStore } from "../../lib/authStore";
import { useLanguage } from "../../lib/LanguageContext";
import GavelBackdrop from "../../components/GavelBackdrop";

// glass-pill fields on the dark backdrop
const FIELD =
  "w-full rounded-full border border-white/25 bg-white/[0.09] px-6 py-3 text-sm text-white placeholder:text-white/55 " +
  "backdrop-blur-sm transition-all duration-300 focus:border-[#ddc476] focus:bg-white/[0.14] focus:ring-4 focus:ring-[#ddc476]/20 focus:outline-none";
const SELECT = FIELD + " [&>option]:bg-[#1c1914] [&>option]:text-white";
const AREA = FIELD.replace("rounded-full", "rounded-3xl") + " resize-none";
const LABEL = "block ps-2 text-[11px] font-semibold uppercase tracking-wider text-white/80";
const GLASS_PILL =
  "inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/85 backdrop-blur transition-colors hover:bg-white/20 hover:text-white";

export default function LawyerRegistration() {
  const router = useRouter();
  const { isLoggedIn, user, authInitialized } = useAuthStore();
  const { t, lang, toggleLanguage } = useLanguage();

  useEffect(() => {
    if (!authInitialized) return;
    if (isLoggedIn && user) {
      router.replace(user.role === 'lawyer' ? '/dashboard/lawyer' : '/dashboard/user');
    }
  }, [authInitialized, isLoggedIn, user, router]);

  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    lhcNumber: '',
    pbcNumber: '',
    jurisdiction: 'lahore',
    experience: '',
    specialization: '',
    firmName: '',
    email: '',
    phone: '',
    officeAddress: '',
    city: '',
    lawSchool: '',
    gradYear: '',
    degreeType: 'LLB',
    lhcLicenseFile: null,
    pbcLicenseFile: null,
    password: '',
    confirmPassword: '',
    bio: '',
    hourlyRate: '',
    languages: []
  });

  const steps = [
    { id: 1, titleKey: 'registerLawyer.steps.professional', icon: <Briefcase className="w-5 h-5" /> },
    { id: 2, titleKey: 'registerLawyer.steps.contact', icon: <Phone className="w-5 h-5" /> },
    { id: 3, titleKey: 'registerLawyer.steps.education', icon: <GraduationCap className="w-5 h-5" /> },
    { id: 4, titleKey: 'registerLawyer.steps.documents', icon: <FileText className="w-5 h-5" /> },
    { id: 5, titleKey: 'registerLawyer.steps.security', icon: <ShieldCheck className="w-5 h-5" /> },
    { id: 6, titleKey: 'registerLawyer.steps.additional', icon: <User className="w-5 h-5" /> },
  ];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // per-document screening result: { state: 'checking' | 'ok' | 'bad', message }
  const [cardCheck, setCardCheck] = useState({ lhc: null, pbc: null });

  useEffect(() => {
    if (error) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [error]);

  const [cameraFor, setCameraFor] = useState(null); // 'lhcLicenseFile' | 'pbcLicenseFile' | null

  const processFile = async (name, file) => {
    const which = name === 'lhcLicenseFile' ? 'lhc' : 'pbc';
    const reject = (message) => {
      setFormData(prev => ({ ...prev, [name]: null }));
      setCardCheck(prev => ({ ...prev, [which]: { state: 'bad', message } }));
      setError(message);
    };
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
      reject(t("registerLawyer.errFileType"));
      return;
    }
    setError('');
    setFormData(prev => ({ ...prev, [name]: file }));
    setCardCheck(prev => ({ ...prev, [which]: { state: 'checking', message: '' } }));
    try {
      const number = which === 'lhc' ? formData.lhcNumber : formData.pbcNumber;
      const result = await checkLicenceCard(which, number, file);
      if (result.ok) {
        setCardCheck(prev => ({ ...prev, [which]: { state: 'ok', message: '' } }));
      } else {
        reject(result.problems.join('. '));
      }
    } catch (err) {
      reject(err.message);
    }
  };

  const handleFileChange = (e) => {
    const input = e.target;
    const file = input.files[0];
    const name = input.name;
    input.value = '';
    if (file) processFile(name, file);
  };

  const handleCameraShot = (file) => {
    const name = cameraFor;
    setCameraFor(null);
    if (name) processFile(name, file);
  };

  const NUMBER_OK = /^[A-Za-z0-9][A-Za-z0-9/\-. ]{2,28}[A-Za-z0-9]$/;
  const norm = (v) => v.replace(/\s+/g, '').toUpperCase();
  const numberValid = (v) => NUMBER_OK.test(v.trim()) && (v.match(/\d/g) || []).length >= 3;
  const fileValid = (f) =>
    !!f && f.size <= 5 * 1024 * 1024 && /\.(pdf|jpe?g|png)$/i.test(f.name);

  // returns an error message for the step, or '' when it is complete
  const stepProblem = (step) => {
    if (step === 1) {
      if (!formData.fullName.trim() || !formData.jurisdiction || !formData.experience || !formData.specialization) {
        return t("registerLawyer.errRequiredFields");
      }
      if (
        !numberValid(formData.lhcNumber) ||
        !numberValid(formData.pbcNumber) ||
        norm(formData.lhcNumber) === norm(formData.pbcNumber)
      ) {
        return t("registerLawyer.errLicenceFormat");
      }
    }
    if (step === 2 && (!formData.email.trim() || !formData.phone.trim())) {
      return t("registerLawyer.errRequiredFields");
    }
    if (step === 4) {
      if (!formData.lhcLicenseFile || !formData.pbcLicenseFile) return t("registerLawyer.errFilesRequired");
      if (cardCheck.lhc?.state === 'checking' || cardCheck.pbc?.state === 'checking') return 'Please wait while your documents are being checked.';
      if (cardCheck.lhc?.state !== 'ok' || cardCheck.pbc?.state !== 'ok') return 'Both documents must pass the card check. Upload the correct card again.';
      if (!fileValid(formData.lhcLicenseFile) || !fileValid(formData.pbcLicenseFile)) return t("registerLawyer.errFileType");
    }
    return '';
  };

  const handleNext = () => {
    const problem = stepProblem(currentStep);
    if (problem) {
      setError(problem);
      window.scrollTo(0, 0);
      return;
    }
    setError('');
    if (currentStep < steps.length) {
      setCurrentStep(prev => prev + 1);
      window.scrollTo(0, 0);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
      window.scrollTo(0, 0);
    }
  };

  const handleSubmit = async () => {
    for (let step = 1; step <= 4; step++) {
      const problem = stepProblem(step);
      if (problem) {
        setError(problem);
        setCurrentStep(step);
        window.scrollTo(0, 0);
        return;
      }
    }
    if (formData.password !== formData.confirmPassword) {
      setError(t("registerLawyer.errPasswordMatch"));
      setCurrentStep(5);
      return;
    }
    if (formData.password.length < 6) {
      setError(t("registerLawyer.errPasswordLength"));
      setCurrentStep(5);
      return;
    }
    setLoading(true);
    setError('');
    try {
      await registerLawyer(formData);
      setSubmitted(true);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err.message || t("registerLawyer.errRegistrationFailed"));
    } finally {
      setLoading(false);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.fullLegalName")} <span className="text-[#ddc476]">*</span></label>
              <input type="text" name="fullName" value={formData.fullName} onChange={handleChange}
                placeholder="Advocate Name"
                className={FIELD} />
            </div>
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.lhcNumber")} <span className="text-[#ddc476]">*</span></label>
              <input type="text" name="lhcNumber" value={formData.lhcNumber} onChange={handleChange}
                placeholder="e.g. LHC/2015/12345"
                className={FIELD} />
              <p className="text-xs text-white/55">{t("registerLawyer.lhcNumberHint")}</p>
            </div>
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.pbcNumber")} <span className="text-[#ddc476]">*</span></label>
              <input type="text" name="pbcNumber" value={formData.pbcNumber} onChange={handleChange}
                placeholder="e.g. P-54321"
                className={FIELD} />
              <p className="text-xs text-white/55">{t("registerLawyer.pbcNumberHint")}</p>
            </div>
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.jurisdiction")} <span className="text-[#ddc476]">*</span></label>
              <select name="jurisdiction" value={formData.jurisdiction} onChange={handleChange}
                className={SELECT}>
                <option value="lahore">{t("registerLawyer.onlyLahore")}</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.experienceYears")} <span className="text-[#ddc476]">*</span></label>
              <input type="number" name="experience" value={formData.experience} onChange={handleChange}
                placeholder="e.g. 5"
                className={FIELD} />
            </div>
            <div className="col-span-1 md:col-span-2 space-y-2">
              <label className={LABEL}>{t("registerLawyer.primarySpec")} <span className="text-[#ddc476]">*</span></label>
              <select name="specialization" value={formData.specialization} onChange={handleChange}
                className={SELECT}>
                <option value="">{t("registerLawyer.selectSpec")}</option>
                <option value="criminal">Criminal Law</option>
                <option value="family">Family Law</option>
                <option value="corporate">Corporate Law</option>
                <option value="property">Property/Real Estate</option>
              </select>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.emailLabel")} <span className="text-[#ddc476]">*</span></label>
              <input type="email" name="email" value={formData.email} onChange={handleChange}
                className={FIELD} />
            </div>
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.phoneLabel")} <span className="text-[#ddc476]">*</span></label>
              <input type="tel" name="phone" value={formData.phone} onChange={handleChange}
                className={FIELD} />
            </div>
            <div className="col-span-1 md:col-span-2 space-y-2">
              <label className={LABEL}>{t("registerLawyer.officeAddress")}</label>
              <input type="text" name="officeAddress" value={formData.officeAddress} onChange={handleChange}
                className={FIELD} />
            </div>
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.city")}</label>
              <input type="text" name="city" value={formData.city} onChange={handleChange}
                placeholder="e.g. Lahore"
                className={FIELD} />
            </div>
          </div>
        );

      case 3:
        return (
          <div className="grid grid-cols-1 gap-6">
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.lawSchool")}</label>
              <input type="text" name="lawSchool" value={formData.lawSchool} onChange={handleChange}
                className={FIELD} />
            </div>
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className={LABEL}>{t("registerLawyer.gradYear")}</label>
                <input type="number" name="gradYear" value={formData.gradYear} onChange={handleChange}
                  className={FIELD} />
              </div>
              <div className="space-y-2">
                <label className={LABEL}>{t("registerLawyer.degreeType")}</label>
                <select name="degreeType" value={formData.degreeType} onChange={handleChange}
                  className={SELECT}>
                  <option value="LLB">LLB</option>
                  <option value="LLM">LLM</option>
                  <option value="BarAtLaw">Bar-at-Law</option>
                </select>
              </div>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#c29b3a]/30 bg-[#c29b3a]/15 p-4 text-sm text-[#ddc476]">
              {t("registerLawyer.licenceNote")}
            </div>

            <div className="relative cursor-pointer rounded-2xl border-2 border-dashed border-white/30 p-8 text-center transition-all hover:-translate-y-0.5 hover:border-[#ddc476]/70 hover:bg-white/5">
              <input type="file" name="lhcLicenseFile" onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer" accept=".pdf,.jpg,.jpeg,.png" />
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/10">
                <UploadCloud className="h-6 w-6 text-[#ddc476]" />
              </div>
              <p className="text-sm font-medium text-white">{t("registerLawyer.uploadLhc")} <span className="text-[#ddc476]">*</span></p>
              <p className="mt-1 text-xs text-white/60">{formData.lhcLicenseFile ? formData.lhcLicenseFile.name : t("registerLawyer.fileSizeNote")}</p>
              {cardCheck.lhc?.state === 'checking' && <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-[#ddc476]"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking the card...</p>}
              {cardCheck.lhc?.state === 'ok' && <p className="mt-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-300"><Check className="h-3.5 w-3.5" /> Card accepted</p>}
              {cardCheck.lhc?.state === 'bad' && <p className="mt-2 text-xs font-semibold text-red-300">Rejected: {cardCheck.lhc.message}</p>}
</div>
            <button
              type="button"
              onClick={() => setCameraFor('lhcLicenseFile')}
              className="-mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-[#ddc476]/50 bg-[#c29b3a]/15 px-5 py-2.5 text-sm font-semibold text-[#ddc476] transition hover:bg-[#c29b3a]/25"
            >
              <Camera className="h-4 w-4" /> No photo saved? Take it with your camera
            </button>

            <div className="relative cursor-pointer rounded-2xl border-2 border-dashed border-white/30 p-8 text-center transition-all hover:-translate-y-0.5 hover:border-[#ddc476]/70 hover:bg-white/5">
              <input type="file" name="pbcLicenseFile" onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer" accept=".pdf,.jpg,.jpeg,.png" />
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/10">
                <UploadCloud className="h-6 w-6 text-[#ddc476]" />
              </div>
              <p className="text-sm font-medium text-white">{t("registerLawyer.uploadPbc")} <span className="text-[#ddc476]">*</span></p>
              <p className="mt-1 text-xs text-white/60">{formData.pbcLicenseFile ? formData.pbcLicenseFile.name : t("registerLawyer.fileSizeNote")}</p>
              {cardCheck.pbc?.state === 'checking' && <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-[#ddc476]"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking the card...</p>}
              {cardCheck.pbc?.state === 'ok' && <p className="mt-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-300"><Check className="h-3.5 w-3.5" /> Card accepted</p>}
              {cardCheck.pbc?.state === 'bad' && <p className="mt-2 text-xs font-semibold text-red-300">Rejected: {cardCheck.pbc.message}</p>}
</div>
            <button
              type="button"
              onClick={() => setCameraFor('pbcLicenseFile')}
              className="-mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-[#ddc476]/50 bg-[#c29b3a]/15 px-5 py-2.5 text-sm font-semibold text-[#ddc476] transition hover:bg-[#c29b3a]/25"
            >
              <Camera className="h-4 w-4" /> No photo saved? Take it with your camera
            </button>
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.createPassword")}</label>
              <input type="password" name="password" value={formData.password} onChange={handleChange}
                className={FIELD} />
            </div>
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.confirmPassword")}</label>
              <input type="password" name="confirmPassword" value={formData.confirmPassword} onChange={handleChange}
                className={FIELD} />
            </div>
          </div>
        );

      case 6:
        return (
          <div className="space-y-6">
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.shortBio")}</label>
              <textarea name="bio" rows="4" value={formData.bio} onChange={handleChange}
                placeholder={t("registerLawyer.bioPlaceholder")}
                className={AREA} />
            </div>
            <div className="space-y-2">
              <label className={LABEL}>{t("registerLawyer.consultationFee")}</label>
              <input type="number" name="hourlyRate" value={formData.hourlyRate} onChange={handleChange}
                placeholder="e.g. 5000"
                className={FIELD} />
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (submitted) {
    return (
      <div className="relative min-h-screen overflow-x-hidden">
        <GavelBackdrop />
        <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-16">
          <div className="animate-scale-in w-full max-w-lg rounded-3xl border border-white/25 bg-white/[0.08] p-8 text-center shadow-[0_40px_90px_-25px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:p-10">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1a1608] shadow-lg shadow-[#c29b3a]/30 animate-pulse-ring">
              <ShieldCheck className="h-8 w-8" />
            </span>
            <h1 className="mt-6 text-3xl font-extrabold text-white">{t("registerLawyer.submittedTitle")}</h1>
            <p className="mt-3 text-sm leading-relaxed text-white/75">{t("registerLawyer.submittedText")}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link href="/login/lawyer" className="lp-gold-btn inline-flex items-center justify-center gap-2 rounded-full px-7 py-3 text-sm font-semibold">
                {t("registerLawyer.submittedLogin")}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </Link>
              <Link href="/" className="inline-flex items-center justify-center rounded-full border border-white/25 px-7 py-3 text-sm font-semibold text-white/85 transition-colors hover:bg-white/10">
                {t("registerLawyer.submittedHome")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <GavelBackdrop />

      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between p-5">
        <Link href="/" className={GLASS_PILL}>
          <ArrowRight className="h-3.5 w-3.5 rotate-180 rtl:rotate-0" />
          {t("auth.backToSite")}
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/login/lawyer" className={GLASS_PILL}>
            {t("auth.lawyerLoginTitle")}
          </Link>
          <button type="button" onClick={toggleLanguage} className={GLASS_PILL}>
            <Languages className="h-3.5 w-3.5" />
            {lang === "en" ? t("nav.langToggle") : t("nav.langToggleUrdu")}
          </button>
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center px-4 pb-16 pt-20">
        <div className="animate-fade-up mb-8 flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ddc476] via-[#c29b3a] to-[#876622] text-ink-900 shadow-lg shadow-[#c29b3a]/30 animate-pulse-ring">
            <Scale className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{t("registerLawyer.heading")}</h1>
          <p className="mt-2 max-w-md text-sm text-white/70">{t("registerLawyer.subheading")}</p>
        </div>

        {error && (
          <div role="alert" className="animate-fade-up mb-4 flex w-full max-w-4xl items-start gap-2 rounded-2xl border border-red-300/30 bg-red-500/15 px-4 py-3 text-sm text-red-100 backdrop-blur">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="animate-scale-in relative flex w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/25 bg-white/[0.08] p-3 shadow-[0_40px_90px_-25px_rgba(0,0,0,0.75)] backdrop-blur-xl md:flex-row md:gap-3">
          <div className="pointer-events-none absolute inset-y-0 start-0 w-1/3 overflow-hidden">
            <div className="lp-sheen h-full w-full bg-gradient-to-r from-transparent via-white/10 to-transparent" />
          </div>

          {/* photo + steps */}
          <div className="relative min-h-[240px] w-full shrink-0 overflow-hidden rounded-2xl md:min-h-[600px] md:w-72">
            <img
              src="/images/advocate-office.jpg"
              alt="An advocate working at her desk"
              className="absolute inset-0 h-full w-full object-cover object-[50%_15%]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/75 to-ink-900/5" />
            <div className="relative flex h-full min-h-[240px] flex-col justify-end p-5 md:min-h-[600px] md:p-6">
              <div className="flex justify-center gap-3 md:block md:gap-0 md:space-y-1">
                {steps.map((step) => {
                  const isActive = step.id === currentStep;
                  const isCompleted = step.id < currentStep;

                  return (
                    <div key={step.id} className="flex items-center gap-3 md:py-2.5">
                      <div className={`
                        flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-all duration-300
                        ${isActive ? 'scale-110 bg-gold-400 text-ink-900 ring-4 ring-gold-400/30' :
                          isCompleted ? 'bg-emerald-500 text-white' : 'border border-white/30 bg-white/10 text-white/70'}
                      `}>
                        {isCompleted ? <Check className="h-4 w-4" /> : step.id}
                      </div>
                      <div className="hidden md:block">
                        <p className={`text-sm transition-colors ${isActive ? 'font-semibold text-white' : 'font-medium text-white/60'}`}>
                          {t(step.titleKey)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* form */}
          <div className="relative flex flex-1 flex-col p-5 sm:p-8">
            <div className="mb-6 md:hidden">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#ddc476] to-[#c29b3a] transition-all duration-500"
                  style={{ width: `${(currentStep / steps.length) * 100}%` }}
                />
              </div>
              <p className="mt-2 text-end text-xs text-white/60">
                {t("registerLawyer.stepOf", { n: currentStep, m: steps.length })}
              </p>
            </div>

            <div key={`head-${currentStep}`} className="animate-fade-up mb-6">
              <h2 className="text-xl font-semibold text-white">
                {t(steps[currentStep - 1].titleKey)} {t("registerLawyer.information")}
              </h2>
              <p className="mt-1 text-sm text-white/60">{t("registerLawyer.provideDetails")}</p>
            </div>

            <div key={`step-${currentStep}`} className="animate-fade-up delay-100 flex-1">
              {renderStepContent()}
            </div>

            <div className="mt-10 flex items-center justify-between border-t border-white/10 pt-6">
              <button
                onClick={handleBack}
                disabled={currentStep === 1}
                className={`flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium transition-all
                  ${currentStep === 1
                    ? 'cursor-not-allowed text-white/25'
                    : 'border border-white/25 text-white/85 hover:-translate-x-0.5 hover:bg-white/10 hover:text-white'}`}
              >
                <ChevronLeft className="h-4 w-4" />
                {t("registerLawyer.back")}
              </button>

              <button
                onClick={handleNext}
                disabled={loading}
                className="group flex items-center gap-2 rounded-full bg-white px-8 py-2.5 text-sm font-bold text-ink-900 shadow-lg shadow-black/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#f4ecd0] hover:shadow-xl hover:shadow-[#c29b3a]/30 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("registerLawyer.processing")}
                  </>
                ) : (
                  <>
                    {currentStep === steps.length ? t("registerLawyer.submitApplication") : t("registerLawyer.next")}
                    {currentStep !== steps.length && <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    {cameraFor && (
      <CameraCapture
        title={cameraFor === 'lhcLicenseFile' ? 'Photograph your Lahore High Court card' : 'Photograph your Punjab Bar Council card'}
        onCapture={handleCameraShot}
        onClose={() => setCameraFor(null)}
      />
    )}
    </div>
  );
}
