"use client";

import {
  Scale, MessageSquare, FileSearch, FileCheck, Users, CalendarCheck, Calculator, User, Building2, Globe,
  Search, PenLine, BookOpen, Sparkles, Eye, ShieldCheck, HeartHandshake, Languages, Briefcase, Info,
} from "lucide-react";
import { useLanguage } from "../lib/LanguageContext";
import InfoPage from "../components/InfoPage";

const CONTENT = {
  en: {
    kicker: "About",
    title: "About Legal Path",
    intro:
      "Legal Path is an online legal platform built for Pakistan. It helps people understand the law, prepare documents and reach registered advocates, in English and Urdu.",
    highlights: [
      { icon: Languages, title: "English and Urdu", text: "Ask, read and get answers in the language you think in." },
      { icon: BookOpen, title: "Sources shown", text: "Every AI answer points to the law it came from." },
      { icon: ShieldCheck, title: "Registered advocates", text: "Lawyers join with their bar association details." },
    ],
    sections: [
      {
        id: "what-we-do",
        title: "What we do",
        icon: Sparkles,
        paras: ["Everything you need to get started on a legal matter is in one place."],
        cards: [
          { icon: MessageSquare, title: "Ask AI", text: "Plain-language answers grounded in Pakistani law, with the sources shown so you can check them." },
          { icon: FileSearch, title: "Document analysis", text: "Upload a PDF, Word file, text file or photo and get a summary, key details and risks." },
          { icon: FileCheck, title: "Document generation", text: "Prepare an FIR, tenancy agreement, divorce notice, affidavit, power of attorney or legal notice as a PDF." },
          { icon: Users, title: "Find a lawyer", text: "Search registered advocates by specialisation, city, experience, fee and rating, then open a case." },
          { icon: CalendarCheck, title: "Cases and appointments", text: "Keep your case, your meetings and your conversations with your lawyer together." },
          { icon: Calculator, title: "Everyday tools", text: "An inheritance calculator and a map of courts and legal institutions near you." },
        ],
      },
      {
        id: "who-its-for",
        title: "Who it is for",
        icon: Users,
        cards: [
          { icon: User, title: "Individuals and families", text: "Clear guidance before you speak to a lawyer, or help preparing a document." },
          { icon: Briefcase, title: "Advocates", text: "A professional profile, client requests, appointments and secure messaging in one workspace." },
          { icon: Building2, title: "Companies", text: "Find counsel and prepare everyday legal documents without the back-and-forth." },
          { icon: Globe, title: "Overseas Pakistanis", text: "Deal with Pakistani law from another country, online and in your own language." },
        ],
      },
      {
        id: "how-ai-works",
        title: "How the AI works",
        icon: Sparkles,
        paras: [
          "When you ask a question, Legal Path searches a library of Pakistani legal texts, writes an answer from the passages it finds, and shows where each part came from.",
        ],
        flow: [
          { icon: Search, title: "Search", text: "Finds the passages of Pakistani law that matter" },
          { icon: PenLine, title: "Write", text: "Writes your answer from those passages" },
          { icon: BookOpen, title: "Cite", text: "Shows where each part came from" },
        ],
        callout: "If it cannot find reliable support for an answer, it says so instead of guessing. AI can still make mistakes, so treat answers as guidance and check anything important with a registered lawyer.",
      },
      {
        id: "principles",
        title: "What we care about",
        icon: HeartHandshake,
        cards: [
          { icon: Eye, title: "Clarity", text: "Law explained in words people actually use." },
          { icon: BookOpen, title: "Accuracy over speed", text: "Sources shown, and uncertain answers flagged." },
          { icon: ShieldCheck, title: "Privacy", text: "Your questions, documents and cases are yours." },
          { icon: Languages, title: "Access", text: "Useful tools to try, and an easy way to reach a lawyer." },
        ],
      },
      {
        id: "important",
        title: "An important note",
        icon: Info,
        callout:
          "Legal Path is a technology platform, not a law firm. It does not give legal advice and does not create a lawyer-client relationship. Advocates on the platform are independent professionals who set their own fees and are responsible for their own advice.",
      },
    ],
  },
  ur: {
    kicker: "ہمارے بارے میں",
    title: "لیگل پاتھ کے بارے میں",
    intro:
      "لیگل پاتھ پاکستان کے لیے بنایا گیا ایک آن لائن قانونی پلیٹ فارم ہے۔ یہ لوگوں کو قانون سمجھنے، دستاویزات تیار کرنے اور رجسٹرڈ وکلاء تک پہنچنے میں مدد دیتا ہے، اردو اور انگریزی دونوں میں۔",
    highlights: [
      { icon: Languages, title: "اردو اور انگریزی", text: "اسی زبان میں پوچھیں اور جواب پائیں جس میں آپ سوچتے ہیں۔" },
      { icon: BookOpen, title: "حوالے دکھائے جاتے ہیں", text: "ہر اے آئی جواب اس قانون کی طرف اشارہ کرتا ہے جس سے وہ لیا گیا۔" },
      { icon: ShieldCheck, title: "رجسٹرڈ وکلاء", text: "وکلاء اپنی بار ایسوسی ایشن کی تفصیلات کے ساتھ شامل ہوتے ہیں۔" },
    ],
    sections: [
      {
        id: "what-we-do",
        title: "ہم کیا کرتے ہیں",
        icon: Sparkles,
        paras: ["کسی بھی قانونی معاملے کو شروع کرنے کے لیے درکار سب کچھ ایک ہی جگہ۔"],
        cards: [
          { icon: MessageSquare, title: "اے آئی سے پوچھیں", text: "پاکستانی قانون کی بنیاد پر آسان زبان میں جوابات، حوالوں کے ساتھ تاکہ آپ خود جانچ سکیں۔" },
          { icon: FileSearch, title: "دستاویز کا تجزیہ", text: "پی ڈی ایف، ورڈ فائل، ٹیکسٹ یا تصویر اپ لوڈ کریں اور خلاصہ، اہم تفصیلات اور خطرات حاصل کریں۔" },
          { icon: FileCheck, title: "دستاویز کی تیاری", text: "ایف آئی آر، کرایہ نامہ، طلاق نوٹس، حلف نامہ، مختار نامہ یا قانونی نوٹس پی ڈی ایف میں تیار کریں۔" },
          { icon: Users, title: "وکیل تلاش کریں", text: "مہارت، شہر، تجربہ، فیس اور ریٹنگ کے مطابق رجسٹرڈ وکلاء تلاش کریں، پھر کیس کھولیں۔" },
          { icon: CalendarCheck, title: "کیسز اور ملاقاتیں", text: "اپنا کیس، ملاقاتیں اور وکیل سے گفتگو ایک جگہ رکھیں۔" },
          { icon: Calculator, title: "روزمرہ ٹولز", text: "وراثت کیلکولیٹر اور اپنے قریب عدالتوں و قانونی اداروں کا نقشہ۔" },
        ],
      },
      {
        id: "who-its-for",
        title: "یہ کس کے لیے ہے",
        icon: Users,
        cards: [
          { icon: User, title: "افراد اور خاندان", text: "وکیل سے بات کرنے سے پہلے واضح رہنمائی، یا دستاویز تیار کرنے میں مدد۔" },
          { icon: Briefcase, title: "وکلاء", text: "ایک ہی ورک اسپیس میں پیشہ ورانہ پروفائل، کلائنٹس کی درخواستیں، ملاقاتیں اور محفوظ پیغامات۔" },
          { icon: Building2, title: "کمپنیاں", text: "وکیل تلاش کریں اور روزمرہ قانونی دستاویزات آسانی سے تیار کریں۔" },
          { icon: Globe, title: "بیرونِ ملک پاکستانی", text: "دوسرے ملک سے آن لائن، اپنی زبان میں پاکستانی قانون کے معاملات نمٹائیں۔" },
        ],
      },
      {
        id: "how-ai-works",
        title: "اے آئی کیسے کام کرتا ہے",
        icon: Sparkles,
        paras: [
          "جب آپ سوال پوچھتے ہیں تو لیگل پاتھ پاکستانی قانونی متون میں تلاش کرتا ہے، ملنے والے حصوں سے جواب لکھتا ہے اور دکھاتا ہے کہ ہر بات کہاں سے لی گئی۔",
        ],
        flow: [
          { icon: Search, title: "تلاش", text: "پاکستانی قانون کے متعلقہ حصے ڈھونڈتا ہے" },
          { icon: PenLine, title: "تحریر", text: "انہی حصوں سے آپ کا جواب لکھتا ہے" },
          { icon: BookOpen, title: "حوالہ", text: "دکھاتا ہے کہ ہر بات کہاں سے آئی" },
        ],
        callout: "اگر جواب کے لیے قابلِ اعتماد بنیاد نہ ملے تو یہ اندازہ لگانے کے بجائے صاف بتا دیتا ہے۔ پھر بھی اے آئی غلطی کر سکتا ہے، اس لیے جوابات کو رہنمائی سمجھیں اور اہم معاملات کسی رجسٹرڈ وکیل سے جانچ لیں۔",
      },
      {
        id: "principles",
        title: "ہمارے اصول",
        icon: HeartHandshake,
        cards: [
          { icon: Eye, title: "وضاحت", text: "قانون ایسی زبان میں جو لوگ حقیقت میں بولتے ہیں۔" },
          { icon: BookOpen, title: "رفتار پر درستگی", text: "حوالے دکھائے جاتے ہیں اور غیر یقینی جوابات کی نشاندہی ہوتی ہے۔" },
          { icon: ShieldCheck, title: "رازداری", text: "آپ کے سوالات، دستاویزات اور کیسز آپ کے اپنے ہیں۔" },
          { icon: Languages, title: "رسائی", text: "آزمانے کے مفید ٹولز اور وکیل تک پہنچنے کا آسان راستہ۔" },
        ],
      },
      {
        id: "important",
        title: "ایک اہم بات",
        icon: Info,
        callout:
          "لیگل پاتھ ایک ٹیکنالوجی پلیٹ فارم ہے، قانونی فرم نہیں۔ یہ قانونی مشورہ نہیں دیتا اور وکیل اور موکل کا رشتہ قائم نہیں کرتا۔ پلیٹ فارم پر موجود وکلاء آزاد پیشہ ور ہیں جو اپنی فیس خود طے کرتے ہیں اور اپنے مشورے کے خود ذمہ دار ہیں۔",
      },
    ],
  },
};

export default function AboutPage() {
  const { lang } = useLanguage();
  const c = CONTENT[lang === "ur" ? "ur" : "en"];
  return (
    <InfoPage
      kicker={c.kicker}
      title={c.title}
      intro={c.intro}
      heroIcon={Scale}
      highlights={c.highlights}
      sections={c.sections}
    />
  );
}
