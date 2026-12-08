"use client";

import { useRouter } from "next/navigation";
import {
  Scale,
  Gavel,
  Landmark,
  User,
  Briefcase,
  FileText,
  MessageSquare,
  Calendar,
  Building2,
  ArrowRight,
} from "lucide-react";
import { useLanguage } from "../lib/LanguageContext";
import Reveal from "./Reveal";

const TONES = {
  gold: "from-[#ddc476] to-[#a8812c] text-[#1c1914]",
  ink: "from-[#2b2118] to-[#0f0d0a] text-[#ddc476]",
  burgundy: "from-[#8a2a38] to-[#664d1a] text-white",
  cream: "from-[#f0e9d6] to-[#e2d6b1] text-[#876622]",
};

// size = % of the orbit width, dur = seconds per turn, dir = spin direction
// avatar: a = angle on the ring, s = diameter (px at 560 wide)
const RINGS = [
  {
    size: 34, dur: 60, dir: 1,
    avatars: [
      { a: 25, s: 46, kind: "icon", Icon: Scale, tone: "gold", label: "Legal guidance" },
      { a: 205, s: 56, kind: "person", src: "/images/lawyers/lawyer-1.jpg", label: "Advocate" },
    ],
    dots: [{ a: 115 }],
  },
  {
    size: 54, dur: 85, dir: -1,
    avatars: [
      { a: 70, s: 58, kind: "photo", label: "Advocates" },
      { a: 160, s: 42, kind: "icon", Icon: Gavel, tone: "ink", label: "Courts" },
      { a: 300, s: 64, kind: "person", src: "/images/lawyers/lawyer-2.jpg", label: "Advocate" },
    ],
    dots: [{ a: 15 }, { a: 232, hollow: true }],
  },
  {
    size: 76, dur: 110, dir: 1,
    avatars: [
      { a: 10, s: 52, kind: "icon", Icon: Landmark, tone: "burgundy", label: "Institutions" },
      { a: 120, s: 44, kind: "icon", Icon: User, tone: "cream", label: "Clients" },
      { a: 215, s: 68, kind: "person", src: "/images/lawyers/lawyer-3.jpg", label: "Advocate" },
      { a: 322, s: 40, kind: "icon", Icon: FileText, tone: "gold", label: "Documents" },
    ],
    dots: [{ a: 65, hollow: true }, { a: 262 }],
  },
  {
    size: 98, dur: 140, dir: -1,
    avatars: [
      { a: 42, s: 46, kind: "icon", Icon: Briefcase, tone: "ink", label: "Companies" },
      { a: 150, s: 52, kind: "icon", Icon: MessageSquare, tone: "cream", label: "Messages" },
      { a: 255, s: 42, kind: "icon", Icon: Building2, tone: "gold", label: "Firms" },
      { a: 335, s: 48, kind: "icon", Icon: Calendar, tone: "burgundy", label: "Appointments" },
    ],
    dots: [{ a: 100 }, { a: 205, hollow: true }, { a: 292 }],
  },
];

const pos = (deg) => {
  const r = (deg * Math.PI) / 180;
  return { left: `${50 + 50 * Math.cos(r)}%`, top: `${50 + 50 * Math.sin(r)}%` };
};

// diameters are in "px at 560 wide" and scale with the orbit through container units
const cqw = (px) => `${(px / 5.6).toFixed(2)}cqw`;

function Face({ s, label, children, big = false }) {
  return (
    <div
      title={label}
      className={`relative flex items-center justify-center overflow-hidden rounded-full border-[3px] border-white shadow-[0_10px_24px_-8px_rgba(60,40,10,0.5)] transition-transform duration-300 ${
        big ? "hover:z-30 hover:scale-[1.8]" : "hover:scale-125"
      }`}
      style={{ width: cqw(s), height: cqw(s), minWidth: 26, minHeight: 26 }}
    >
      {children}
    </div>
  );
}

function Avatar({ spec }) {
  if (spec.kind === "photo") {
    return (
      <Face s={spec.s} label={spec.label}>
        <img
          src="/images/advocate-office.jpg"
          alt=""
          className="h-full w-full object-cover"
          style={{ transform: "scale(2.7)", transformOrigin: "55% 22%", objectPosition: "55% 22%" }}
        />
      </Face>
    );
  }
  if (spec.kind === "person") {
    return (
      <Face s={spec.s} label={spec.label} big>
        <img src={spec.src} alt={spec.label} className="h-full w-full object-cover object-[50%_30%]" />
      </Face>
    );
  }
  const Icon = spec.Icon;
  return (
    <Face s={spec.s} label={spec.label}>
      <span className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${TONES[spec.tone]}`}>
        <Icon className="h-1/2 w-1/2" />
      </span>
    </Face>
  );
}

export default function CommunityOrbit() {
  const router = useRouter();
  const { t } = useLanguage();

  const audience = [
    { key: "clients", icon: User },
    { key: "lawyers", icon: Scale },
    { key: "companies", icon: Building2 },
  ];

  return (
    <section className="relative overflow-hidden bg-white py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-6 lg:grid-cols-[1fr_1.05fr] lg:px-12">
        {/* ---------- text ---------- */}
        <Reveal>
          <div className="flex items-center gap-3">
            <span className="h-px w-10 bg-[#876622]" />
            <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#876622]">{t("home.community.kicker")}</span>
          </div>
          <h2 className="lp-font-display mt-5 text-4xl font-light leading-tight text-[#1b1b1b] lg:text-5xl">
            {t("home.community.title")}
          </h2>
          <p className="mt-5 max-w-lg leading-relaxed text-gray-500">{t("home.community.desc")}</p>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {audience.map(({ key, icon: Icon }, i) => (
              <Reveal key={key} delay={150 + i * 100}>
                <div className="group h-full rounded-2xl border border-[#e8dfc6] bg-[#fbf8ee] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-[#c29b3a] hover:shadow-lg">
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1c1914] transition-transform group-hover:scale-110 group-hover:-rotate-6">
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-semibold text-[#1b1b1b]">{t(`home.community.${key}`)}</p>
                  <p className="mt-1 text-xs leading-relaxed text-gray-500">{t(`home.community.${key}Desc`)}</p>
                </div>
              </Reveal>
            ))}
          </div>

          <button
            type="button"
            onClick={() => router.push("/register/user")}
            className="lp-gold-btn mt-9 inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold"
          >
            {t("home.community.join")}
            <ArrowRight className="h-4 w-4 rtl:rotate-180" />
          </button>
        </Reveal>

        {/* ---------- orbit ---------- */}
        <Reveal delay={150}>
          <div
            className="relative mx-auto aspect-square w-full max-w-[560px] lg:translate-x-10"
            style={{ containerType: "inline-size" }}
          >
            {RINGS.map((ring, ri) => {
              const spin = ring.dir === 1 ? "lp-orbit" : "lp-orbit-rev";
              const counter = ring.dir === 1 ? "lp-orbit-rev" : "lp-orbit";
              return (
                <div
                  key={ri}
                  className={`${spin} absolute rounded-full border border-dotted border-[#cdbf99]`}
                  style={{
                    width: `${ring.size}%`,
                    height: `${ring.size}%`,
                    left: `${(100 - ring.size) / 2}%`,
                    top: `${(100 - ring.size) / 2}%`,
                    "--dur": `${ring.dur}s`,
                  }}
                >
                  {ring.dots.map((d, di) => (
                    <span
                      key={`d${di}`}
                      className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                      style={{
                        ...pos(d.a),
                        width: "max(6px, 1.8cqw)",
                        height: "max(6px, 1.8cqw)",
                        background: d.hollow ? "transparent" : "#c29b3a",
                        border: d.hollow ? "2px solid #c29b3a" : "none",
                        boxShadow: d.hollow ? "none" : "0 0 10px rgba(194,155,58,0.8)",
                      }}
                    />
                  ))}
                  {ring.avatars.map((a, ai) => (
                    <div
                      key={`a${ai}`}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      style={pos(a.a)}
                    >
                      <div className={counter} style={{ "--dur": `${ring.dur}s` }}>
                        <Avatar spec={a} />
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}

            {/* centre */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <span className="animate-pulse-ring flex items-center justify-center rounded-full bg-gradient-to-br from-[#ddc476] via-[#c29b3a] to-[#876622] text-[#1c1914] shadow-[0_20px_40px_-12px_rgba(168,129,44,0.8)] ring-4 ring-white"
                style={{ width: "13cqw", height: "13cqw" }}>
                <Scale className="h-1/2 w-1/2" />
              </span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
