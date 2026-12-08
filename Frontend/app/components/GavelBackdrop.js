// Full-screen animated backdrop: gavel, books and handcuffs photo with a slow zoom,
// a warm gold glow and twinkling sparkles. Used by the lawyer login and registration pages.

// fixed positions so the server and the browser render the same sparkles
const SPARKLES = [
  [8, 14, 3, 0.2], [16, 62, 2, 1.1], [23, 28, 4, 0.7], [31, 80, 2, 1.8], [38, 10, 3, 2.4],
  [46, 48, 2, 0.4], [52, 90, 3, 1.4], [58, 22, 2, 2.1], [66, 70, 4, 0.9], [72, 36, 2, 1.6],
  [79, 8, 3, 2.7], [84, 56, 2, 0.5], [90, 84, 3, 1.9], [12, 92, 2, 2.2], [94, 30, 3, 1.2],
  [64, 4, 2, 0.1], [42, 68, 3, 2.9], [20, 44, 2, 0.8],
];

export default function GavelBackdrop() {
  return (
    <div className="fixed inset-0 bg-ink-900" aria-hidden="true">
      <img
        src="/images/lawyer-login-bg.jpg"
        alt=""
        className="lp-kenburns absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-[#1c1914]/55 to-black/85" />
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(55% 45% at 50% 48%, rgba(194,155,58,0.24), transparent 70%)" }}
      />
      <div className="lp-glow absolute -top-24 -start-20 h-80 w-80 rounded-full bg-[#c29b3a]/20 blur-3xl" />
      <div className="lp-glow absolute -bottom-28 -end-16 h-96 w-96 rounded-full bg-[#664d1a]/35 blur-3xl" style={{ animationDelay: "2s" }} />
      {SPARKLES.map(([left, top, size, delay], i) => (
        <span
          key={i}
          className="lp-twinkle absolute rounded-full bg-[#ddc476]"
          style={{
            left: `${left}%`,
            top: `${top}%`,
            width: size,
            height: size,
            animationDelay: `${delay}s`,
            boxShadow: "0 0 8px rgba(221,196,118,0.9)",
          }}
        />
      ))}
    </div>
  );
}
