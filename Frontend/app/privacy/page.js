"use client";

import {
  ShieldCheck, Database, Cog, Sparkles, Share2, Lock, Clock, SlidersHorizontal, Baby, RefreshCw, Mail, UserCheck, EyeOff,
} from "lucide-react";
import { useLanguage } from "../lib/LanguageContext";
import InfoPage from "../components/InfoPage";

const UPDATED = "Last updated: 28 November 2026";

const SECTIONS = [
  {
    id: "collect",
    icon: Database,
    title: "What we collect",
    paras: ["We collect only what the platform needs to work:"],
    list: [
      "Account details: your name, email address, phone number, city and role (client or lawyer). Your password is stored in a hashed form, never as plain text.",
      "Lawyer profiles: specialisation, experience, consultation fee, office address, languages, bar association ID, education, a short bio and an optional profile photo.",
      "What you do on the platform: the legal questions you ask and the answers you receive, documents you generate, the results of document analyses you request, cases, case requests, appointments, messages and reviews.",
      "Uploaded files for analysis: we read the file to produce your summary and keep the results (summary, key details and risks) together with the file name, size and a fingerprint used to avoid repeating the same analysis. We do not keep the uploaded file itself.",
      "Information in your browser: a sign-in token that keeps you logged in and your language choice. We do not use advertising trackers.",
    ],
  },
  {
    id: "use",
    icon: Cog,
    title: "How we use it",
    list: [
      "To create your account, keep you signed in and provide the features you ask for.",
      "To answer your questions and analyse your documents with our AI tools.",
      "To connect clients with lawyers, and to run cases, appointments and messages.",
      "To keep the service secure and to fix problems.",
      "We do not sell your personal information.",
    ],
  },
  {
    id: "ai",
    icon: Sparkles,
    title: "AI processing",
    paras: [
      "Your questions and the text of documents you analyse are processed by the AI models that run the Legal Path service, not posted to public AI websites. Answers are generated automatically and can contain mistakes; see the Terms of Service.",
    ],
  },
  {
    id: "sharing",
    icon: Share2,
    title: "Who can see your information",
    list: [
      "Lawyers: a lawyer sees a case only when you invite them to it or they are assigned to it, and sees the details and messages you share in it.",
      "Public profile information: a lawyer's profile (name, specialisation, experience, fee, city, rating, reviews and photo) is visible to people using the platform.",
      "Reviews you write are shown with your name.",
      "Service providers and authorities: we may share information only where it is needed to run the service, or where the law requires it.",
    ],
  },
  {
    id: "security",
    icon: Lock,
    title: "Keeping it safe",
    paras: [
      "Access to your account requires your password, passwords are stored hashed, and data is only shown to people who are allowed to see it. No online service can promise perfect security, so please choose a strong password and keep it private.",
    ],
  },
  {
    id: "retention",
    icon: Clock,
    title: "How long we keep it",
    paras: [
      "We keep your information while your account is active. You can ask us to remove content you added, and to delete your account and the information linked to it. We may keep limited records where the law requires.",
    ],
  },
  {
    id: "choices",
    icon: SlidersHorizontal,
    title: "Your choices",
    list: [
      "Update your name, contact details and (for lawyers) your profile and photo from your dashboard.",
      "Ask us to delete your account, or to give you a copy of the information we hold about you, through the Contact Us page.",
    ],
  },
  {
    id: "children",
    icon: Baby,
    title: "Children",
    paras: ["Legal Path is meant for adults. If you are under 18, please use it only with a parent or guardian."],
  },
  {
    id: "changes",
    icon: RefreshCw,
    title: "Changes to this policy",
    paras: ["If we change this policy in a significant way, we will update the date at the top of this page."],
  },
  {
    id: "contact",
    icon: Mail,
    title: "Questions",
    paras: ["For any question about your privacy, please use the Contact Us page."],
  },
];

const HIGHLIGHTS = [
  { icon: Lock, title: "Passwords are hashed", text: "Your password is never stored as plain text." },
  { icon: EyeOff, title: "We do not sell your data", text: "Your information is used to run Legal Path for you, nothing else." },
  { icon: UserCheck, title: "You stay in control", text: "Ask us to delete your account or send you a copy of your information." },
];

export default function PrivacyPage() {
  const { lang } = useLanguage();
  return (
    <InfoPage
      kicker={lang === "ur" ? "قانونی" : "Legal"}
      title={lang === "ur" ? "رازداری کی پالیسی" : "Privacy Policy"}
      intro="What information Legal Path collects, why, and who can see it."
      heroIcon={ShieldCheck}
      highlights={HIGHLIGHTS}
      updated={UPDATED}
      notice={lang === "ur" ? "یہ صفحہ فی الحال انگریزی میں دستیاب ہے۔" : undefined}
      sections={SECTIONS}
    />
  );
}
