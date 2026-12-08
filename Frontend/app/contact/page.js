"use client";

import Link from "next/link";
import { MessageSquare, MessagesSquare, Users, CalendarCheck, Scale, Mail, ArrowRight } from "lucide-react";
import Reveal from "../components/Reveal";
import { useLanguage } from "../lib/LanguageContext";
import InfoPage from "../components/InfoPage";

// optional: set NEXT_PUBLIC_SUPPORT_EMAIL in the frontend environment to show a support address here
const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";

const CONTENT = {
  en: {
    kicker: "Contact",
    title: "Contact Us",
    intro: "The quickest way to get help is inside Legal Path. Pick what you need below.",
    options: [
      { icon: MessageSquare, href: "/ai-qa", title: "Ask a legal question", text: "Get an answer in English or Urdu, with sources, any time of day." },
      { icon: Users, href: "/find-lawyers", title: "Talk to a lawyer", text: "Find a registered advocate, open a case and message them directly." },
      { icon: CalendarCheck, href: "/appointments", title: "Book an appointment", text: "Once a lawyer accepts your case, book a meeting by chat, phone, online or in person." },
      { icon: Scale, href: "/register/lawyer", title: "Join as a lawyer", text: "Create your professional profile and start receiving client requests." },
    ],
    emailTitle: "Write to us",
    emailText: "For questions about your account or this website, email us at",
    note: "Legal Path is not a law firm and cannot give legal advice by email. For legal advice, please speak to a registered lawyer through the platform. In an emergency, contact your local authorities.",
    open: "Open",
  },
  ur: {
    kicker: "رابطہ",
    title: "ہم سے رابطہ کریں",
    intro: "مدد حاصل کرنے کا سب سے تیز طریقہ لیگل پاتھ کے اندر ہی ہے۔ نیچے سے اپنی ضرورت منتخب کریں۔",
    options: [
      { icon: MessageSquare, href: "/ai-qa", title: "قانونی سوال پوچھیں", text: "دن کے کسی بھی وقت اردو یا انگریزی میں حوالوں کے ساتھ جواب حاصل کریں۔" },
      { icon: Users, href: "/find-lawyers", title: "وکیل سے بات کریں", text: "رجسٹرڈ وکیل تلاش کریں، کیس کھولیں اور براہِ راست پیغام بھیجیں۔" },
      { icon: CalendarCheck, href: "/appointments", title: "ملاقات بُک کریں", text: "وکیل کے کیس قبول کرنے کے بعد چیٹ، فون، آن لائن یا بالمشافہ ملاقات بُک کریں۔" },
      { icon: Scale, href: "/register/lawyer", title: "بطور وکیل شامل ہوں", text: "اپنا پیشہ ورانہ پروفائل بنائیں اور کلائنٹس کی درخواستیں وصول کرنا شروع کریں۔" },
    ],
    emailTitle: "ہمیں لکھیں",
    emailText: "اپنے اکاؤنٹ یا اس ویب سائٹ سے متعلق سوالات کے لیے ہمیں ای میل کریں:",
    note: "لیگل پاتھ قانونی فرم نہیں ہے اور ای میل پر قانونی مشورہ نہیں دے سکتا۔ قانونی مشورے کے لیے پلیٹ فارم کے ذریعے کسی رجسٹرڈ وکیل سے بات کریں۔ ہنگامی صورت میں اپنے مقامی حکام سے رابطہ کریں۔",
    open: "کھولیں",
  },
};

export default function ContactPage() {
  const { lang } = useLanguage();
  const c = CONTENT[lang === "ur" ? "ur" : "en"];

  return (
    <InfoPage kicker={c.kicker} title={c.title} intro={c.intro} heroIcon={MessagesSquare}>
      <div className="grid gap-5 sm:grid-cols-2">
        {c.options.map(({ icon: Icon, href, title, text }, i) => (
          <Reveal key={href} delay={i * 110}>
            <Link
              href={href}
              className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-[#e8dfc6] bg-white p-7 shadow-[0_20px_45px_-30px_rgba(107,77,20,0.5)] transition-all duration-500 hover:-translate-y-2 hover:border-[#c29b3a] hover:shadow-[0_35px_60px_-30px_rgba(168,129,44,0.65)]"
            >
              <span className="pointer-events-none absolute -end-10 -top-10 h-36 w-36 rounded-full bg-[#c29b3a]/10 transition-all duration-700 group-hover:scale-[2.2] group-hover:bg-[#c29b3a]/15" />
              <span className="lp-font-display pointer-events-none absolute end-5 top-3 select-none text-6xl font-semibold text-[#c29b3a]/10">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="relative mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1c1914] shadow-lg shadow-[#c29b3a]/30 transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
                <Icon className="h-6 w-6" />
              </span>
              <h2 className="relative text-lg font-semibold text-[#1b1b1b]">{title}</h2>
              <p className="relative mt-2 flex-1 text-sm leading-relaxed text-gray-600">{text}</p>
              <span className="relative mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#876622] transition-all duration-300 group-hover:gap-3">
                {c.open}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </span>
            </Link>
          </Reveal>
        ))}
      </div>

      {SUPPORT_EMAIL && (
        <div className="mt-8 flex flex-col items-start gap-3 rounded-2xl border border-[#e8dfc6] p-6 sm:flex-row sm:items-center">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f4ecd0] text-[#876622]">
            <Mail className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-semibold text-[#1b1b1b]">{c.emailTitle}</h2>
            <p className="text-sm text-gray-600">
              {c.emailText}{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-[#876622] underline underline-offset-4 hover:text-[#c29b3a]">
                {SUPPORT_EMAIL}
              </a>
            </p>
          </div>
        </div>
      )}

      <p className="mt-8 rounded-2xl border border-[#c29b3a]/30 bg-[#c29b3a]/10 p-4 text-sm leading-relaxed text-[#664d1a]">{c.note}</p>
    </InfoPage>
  );
}
