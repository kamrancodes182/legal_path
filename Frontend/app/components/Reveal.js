"use client";

import { useEffect, useRef, useState } from "react";

export default function Reveal({ children, delay = 0, className = "", as: Tag = "div" }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let done = false;
    const show = () => {
      if (done) return;
      done = true;
      setVisible(true);
      cleanup();
    };

    // Reveal when any part is within the viewport (covers elements already on screen at load).
    const check = () => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.92 && r.bottom > 0) show();
    };

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => entry.isIntersecting && show(), { threshold: 0.08 })
        : null;
    io?.observe(el);

    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    const raf = requestAnimationFrame(check);
    // Failsafe so content can never stay hidden
    const failsafe = setTimeout(show, 4000);

    function cleanup() {
      io?.disconnect();
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
      cancelAnimationFrame(raf);
      clearTimeout(failsafe);
    }
    return cleanup;
  }, []);

  return (
    <Tag
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`lp-reveal ${visible ? "is-visible" : ""} ${className}`}
    >
      {children}
    </Tag>
  );
}
