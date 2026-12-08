import {
  Home,
  Brain,
  FileText,
  FileCheck,
  Users,
  MapPin,
  Calculator,
  Briefcase,
  MessageSquare,
  Calendar,
  LayoutGrid,
  ShieldCheck,
} from "lucide-react";

const home = { Icon: Home, labelKey: "subNav.home", href: "/" };
const services = { Icon: LayoutGrid, labelKey: "subNav.services", href: "/services" };
const aiQA = { Icon: Brain, labelKey: "subNav.aiQA", href: "/ai-qa" };
const docAnalysis = { Icon: FileText, labelKey: "subNav.documentAnalysis", href: "/document-analysis" };
const docGeneration = { Icon: FileCheck, labelKey: "subNav.documentGeneration", href: "/document-generation" };
const findLawyers = { Icon: Users, labelKey: "subNav.findLawyers", href: "/find-lawyers" };
const myCases = { Icon: Briefcase, labelKey: "subNav.myCases", href: "/cases" };
const appointments = { Icon: Calendar, labelKey: "subNav.appointments", href: "/appointments" };
const messages = { Icon: MessageSquare, labelKey: "subNav.messages", href: "/chat" };
const institutions = { Icon: MapPin, labelKey: "subNav.institutions", href: "/institiutions" };
const inheritance = { Icon: Calculator, labelKey: "subNav.inheritanceCalculator", href: "/inheritance-calculator" };

const adminApprovals = { Icon: ShieldCheck, labelKey: "subNav.adminApprovals", href: "/admin/lawyers" };

export function getNavItems(role) {
  if (role === "admin") return [home, adminApprovals];
  if (role === "lawyer") {
    return [home, services, aiQA, docAnalysis, docGeneration, myCases, appointments, messages, institutions, inheritance];
  }
  return [home, services, aiQA, docAnalysis, docGeneration, findLawyers, myCases, appointments, messages, institutions, inheritance];
}

export function isActivePath(pathname, href) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}
