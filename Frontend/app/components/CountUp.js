"use client";

import { useEffect, useRef, useState } from "react";

export default function CountUp({ end, suffix = "", duration = 1600 }) {
  const ref = useRef(null);
  const [value, setValue] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let started = false;
    let anim;
    const run = () => {
      const start = performance.now();
      const tick = (now) => {
        const p = Math.min(Math.max((now - start) / duration, 0), 1);
        setValue(Math.round(end * (1 - Math.pow(1 - p, 3))));
        if (p < 1) anim = requestAnimationFrame(tick);
      };
      anim = requestAnimationFrame(tick);
    };
    const begin = () => {
      if (started) return;
      started = true;
      cleanup();
      run();
    };
    const check = () => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.95 && r.bottom > 0) begin();
    };

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([e]) => e.isIntersecting && begin(), { threshold: 0.1 })
        : null;
    io?.observe(el);
    window.addEventListener("scroll", check, { passive: true });
    const raf = requestAnimationFrame(check);
    const failsafe = setTimeout(begin, 4000);

    function cleanup() {
      io?.disconnect();
      window.removeEventListener("scroll", check);
      cancelAnimationFrame(raf);
      clearTimeout(failsafe);
    }
    return () => {
      cleanup();
      cancelAnimationFrame(anim);
    };
  }, [end, duration]);

  return <span ref={ref}>{value}{suffix}</span>;
}
