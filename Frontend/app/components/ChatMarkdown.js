"use client";

import React from "react";

// Renders the small subset of markdown the chatbot uses (headings, bullets, numbered steps, bold, rules).
// Built from React elements, never from raw HTML, so model text cannot inject markup.

function inline(text, keyPrefix) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[\d{1,2}\])/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyPrefix}-${i++}`;
    if (tok.startsWith("**")) out.push(<strong key={key} className="font-semibold text-gray-900">{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith("[")) out.push(<sup key={key} className="ms-0.5 rounded bg-[#c29b3a]/20 px-1 text-[10px] font-semibold text-[#8a6a1f]">{tok.slice(1, -1)}</sup>);
    else out.push(<em key={key}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function ChatMarkdown({ text }) {
  const lines = String(text || "").replace(/\r/g, "").split("\n");
  const blocks = [];
  let para = [];
  let list = null; // { ordered, items }

  const flushPara = () => {
    if (para.length) {
      blocks.push({ type: "p", text: para.join(" ") });
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push({ type: list.ordered ? "ol" : "ul", items: list.items });
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const trimmed = line.trim();
    let m;
    if (!trimmed) {
      flushPara();
      flushList();
    } else if ((m = trimmed.match(/^#{1,6}\s+(.*)$/))) {
      flushPara();
      flushList();
      blocks.push({ type: "h", text: m[1] });
    } else if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      flushPara();
      flushList();
      blocks.push({ type: "hr" });
    } else if ((m = trimmed.match(/^[-*•]\s+(.*)$/))) {
      flushPara();
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(m[1]);
    } else if ((m = trimmed.match(/^\d{1,2}[.)]\s+(.*)$/))) {
      flushPara();
      if (!list || !list.ordered) {
        flushList();
        list = { ordered: true, items: [] };
      }
      list.items.push(m[1]);
    } else {
      flushList();
      para.push(trimmed);
    }
  }
  flushPara();
  flushList();

  return (
    <div className="space-y-2.5 text-[15px] leading-relaxed text-gray-800 break-words">
      {blocks.map((b, i) => {
        if (b.type === "h")
          return (
            <h3 key={i} className="mt-4 first:mt-0 text-[15px] font-bold text-gray-900">
              {inline(b.text, `h${i}`)}
            </h3>
          );
        if (b.type === "hr") return <hr key={i} className="my-3 border-gray-200" />;
        if (b.type === "ul")
          return (
            <ul key={i} className="list-disc space-y-1.5 ps-5 marker:text-[#c29b3a]">
              {b.items.map((it, j) => (
                <li key={j}>{inline(it, `u${i}-${j}`)}</li>
              ))}
            </ul>
          );
        if (b.type === "ol")
          return (
            <ol key={i} className="list-decimal space-y-1.5 ps-5 marker:font-semibold marker:text-[#8a6a1f]">
              {b.items.map((it, j) => (
                <li key={j}>{inline(it, `o${i}-${j}`)}</li>
              ))}
            </ol>
          );
        return <p key={i}>{inline(b.text, `p${i}`)}</p>;
      })}
    </div>
  );
}
