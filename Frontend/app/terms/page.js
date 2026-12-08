"use client";

import {
  ScrollText, CheckCircle2, Scale, User, Sparkles, Users, Ban, FileText, Briefcase, Activity, ShieldAlert, Landmark, Mail, ShieldCheck,
} from "lucide-react";
import { useLanguage } from "../lib/LanguageContext";
import InfoPage from "../components/InfoPage";

const UPDATED = "Last updated: 28 November 2026";

const SECTIONS = [
  {
    id: "acceptance",
    icon: CheckCircle2,
    title: "Accepting these terms",
    paras: [
      "By creating an account or using Legal Path you agree to these Terms of Service and to our Privacy Policy. If you do not agree, please do not use the platform.",
    ],
  },
  {
    id: "what-it-is",
    icon: Scale,
    title: "What Legal Path is, and is not",
    paras: [
      "Legal Path is a technology platform that provides legal information, document tools and a way to find and work with registered advocates. It is not a law firm.",
      "Nothing on Legal Path, including AI answers, analyses and generated documents, is legal advice, and using the platform does not create a lawyer-client relationship with Legal Path.",
    ],
  },
  {
    id: "accounts",
    icon: User,
    title: "Your account",
    list: [
      "You must give accurate information when you register and keep it up to date.",
      "You are responsible for keeping your password private and for what happens under your account.",
      "Lawyers must provide truthful professional details, including their bar association ID, and must only practise within their licence.",
      "Tell us straight away if you think someone else has used your account.",
    ],
  },
  {
    id: "ai-and-documents",
    icon: Sparkles,
    title: "AI answers and documents",
    paras: [
      "AI answers and document analyses are generated automatically from legal texts and from what you provide. They can be incomplete, out of date or wrong. Please check anything important with a registered lawyer before you rely on it.",
      "Documents you generate are templates filled in with the details you enter. You are responsible for checking them, and some documents may need to be stamped, signed, witnessed or notarised before they have legal effect.",
    ],
  },
  {
    id: "lawyers-and-clients",
    icon: Users,
    title: "Lawyers and clients",
    list: [
      "Advocates on Legal Path are independent professionals. They are responsible for their own advice, conduct and fees.",
      "A lawyer-client relationship exists only between you and the lawyer you choose to engage, on the terms you agree with them.",
      "Fees shown on a profile are the lawyer's own and may change. Agree fees with your lawyer before work begins.",
      "Legal Path does not guarantee any outcome in a legal matter.",
    ],
  },
  {
    id: "acceptable-use",
    icon: Ban,
    title: "Acceptable use",
    paras: ["You agree not to:"],
    list: [
      "break the law, or use Legal Path to help someone else break it;",
      "pretend to be another person, or claim to be a lawyer when you are not;",
      "upload material that is unlawful, abusive, or that you have no right to share;",
      "try to access other people's accounts or data, or to disrupt or overload the service;",
      "scrape the platform or use it to build a competing product without our written permission.",
    ],
  },
  {
    id: "your-content",
    icon: FileText,
    title: "Your content",
    paras: [
      "You keep ownership of the questions, documents, messages and other content you provide. You allow Legal Path to store and process it only to run the service for you, as described in the Privacy Policy.",
      "You can ask us to remove content you have added, and to delete your account.",
    ],
  },
  {
    id: "our-property",
    icon: Briefcase,
    title: "Our property",
    paras: [
      "The Legal Path name, logo, design and software belong to Legal Path or its licensors. You may use the platform for its intended purpose but may not copy or resell it.",
    ],
  },
  {
    id: "availability",
    icon: Activity,
    title: "Availability and changes",
    paras: [
      "We work to keep Legal Path available and accurate, but we cannot promise it will always be uninterrupted or error-free. We may change or withdraw features, and we may update these terms. When we make a significant change we will update the date at the top of this page.",
    ],
  },
  {
    id: "liability",
    icon: ShieldAlert,
    title: "Limits on our responsibility",
    paras: [
      "To the extent the law allows, Legal Path is provided \"as is\", and we are not liable for losses that come from relying on information or documents from the platform, or from the advice, acts or omissions of any lawyer. Nothing in these terms limits any liability that cannot be limited by law.",
    ],
  },
  {
    id: "law",
    icon: Landmark,
    title: "Governing law",
    paras: ["These terms are governed by the laws of Pakistan, and the courts of Pakistan have jurisdiction over any dispute about them."],
  },
  {
    id: "contact",
    icon: Mail,
    title: "Questions",
    paras: ["If you have a question about these terms, please use the Contact Us page."],
  },
];

const HIGHLIGHTS = [
  { icon: Scale, title: "Information, not advice", text: "AI answers and documents help you understand the law. They are not legal advice." },
  { icon: Users, title: "Independent lawyers", text: "Advocates set their own fees and are responsible for their own advice." },
  { icon: ShieldCheck, title: "Your content stays yours", text: "We only process what you add in order to run the service for you." },
];

export default function TermsPage() {
  const { lang } = useLanguage();
  return (
    <InfoPage
      kicker={lang === "ur" ? "قانونی" : "Legal"}
      title={lang === "ur" ? "سروس کی شرائط" : "Terms of Service"}
      intro="The rules for using Legal Path, in plain language."
      heroIcon={ScrollText}
      highlights={HIGHLIGHTS}
      updated={UPDATED}
      notice={lang === "ur" ? "یہ صفحہ فی الحال انگریزی میں دستیاب ہے۔" : undefined}
      sections={SECTIONS}
    />
  );
}
