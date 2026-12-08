"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Plus, Search, Scale, User, Loader2, Square, Copy, RotateCcw, ChevronDown, ChevronUp, Trash2, Pencil,
  ArrowUp, Compass, FileText, FileSearch, Users, MoreHorizontal, Link2, Download, Menu, X, Sparkles,
  Paperclip, Globe, BookOpen, Gavel, Check,
} from "lucide-react";
import { ragAsk, ragAskStream, isLoggedIn, getUser, getAISessions, getAIHistory } from "@/lib/api";
import VoiceToText from "@/app/components/VoiceToText";
import ChatMarkdown from "@/app/components/ChatMarkdown";

const STORAGE_KEY = "lawgic_ai_qa_sessions_v1";

function userStorageKey() {
  const uid = getUser()?.user_id;
  return uid != null ? `${STORAGE_KEY}:${uid}` : STORAGE_KEY;
}

function normalizeUiOutputLang(lang) {
  if (!lang || typeof lang !== "string") return "en";
  const s = lang.trim().toLowerCase();
  if (s === "ur_latn" || s === "roman" || s === "roman_urdu") return "ur";
  return s === "ur" ? "ur" : "en";
}

function formatNowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function greetingMessage() {
  return {
    id: "greeting",
    role: "assistant",
    text:
      "Hello! I'm your AI legal assistant for Pakistani law. Ask in English or اردو — replies match your question's language.",
    outputLang: "en",
    timestamp: formatNowTime(),
  };
}

function sessionTitleFromMessages(messages) {
  const u = messages.find((m) => m.role === "user");
  if (!u?.text) return "New chat";
  const t = u.text.trim();
  return t.length > 56 ? `${t.slice(0, 53)}…` : t;
}

function formatRelativeTime(ts) {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "Just now";
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)}h ago`;
  return `${Math.floor(diff / 86400_000)}d ago`;
}

function groupSessions(list) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const day = 86400000;
  const buckets = [["Today", []], ["Yesterday", []], ["Previous 7 days", []], ["Older", []]];
  for (const item of list) {
    const t = item.updatedAt || 0;
    const i = t >= start.getTime() ? 0 : t >= start.getTime() - day ? 1 : t >= start.getTime() - 7 * day ? 2 : 3;
    buckets[i][1].push(item);
  }
  return buckets.filter(([, items]) => items.length);
}

function citationsToSources(citations = []) {
  return citations.map((c, i) => ({
    source_index: i + 1,
    act_name: c.source_title,
    source_reference: c.citation_ref,
    excerpt_text: c.snippet_text,
  }));
}

function qaHistoryToMessages(items) {
  const sorted = [...items].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
  const msgs = [greetingMessage()];
  for (const qa of sorted) {
    const ts = qa.created_at
      ? new Date(qa.created_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : formatNowTime();
    msgs.push({
      id: `u-${qa.qa_id}`,
      role: "user",
      text: qa.question,
      timestamp: ts,
    });
    if (qa.answer) {
      msgs.push({
        id: `a-${qa.qa_id}`,
        role: "assistant",
        text: qa.answer,
        outputLang: normalizeUiOutputLang(qa.language || "en"),
        sources: citationsToSources(qa.citations),
        retrievedSources: [],
        insufficientContext: false,
        usedSourceIndexes: [],
        retrievalMeta: null,
        timestamp: ts,
      });
    }
  }
  return msgs;
}

function sessionNeedsHistory(sess) {
  if (!sess?.messages?.length) return true;
  return !sess.messages.some((m) => m.role === "user");
}

function migrateStoredSessions(rawSessions) {
  return rawSessions.map((sess) => ({
    ...sess,
    messages: (sess.messages || []).map((m) =>
      m.role === "assistant"
        ? { ...m, outputLang: normalizeUiOutputLang(m.outputLang) }
        : m
    ),
  }));
}

function createEmptySession() {
  const id =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `s-${Date.now()}`;
  return {
    id,
    title: "New chat",
    updatedAt: Date.now(),
    messages: [greetingMessage()],
  };
}

function formatSourceOneLine(src) {
  if (src.chunk_type === "web") {
    return `Web — ${String(src.act_name || "page").trim()}${src.source_reference ? ` (${src.source_reference})` : ""}`;
  }
  const parts = [];
  if (src.act_name) parts.push(String(src.act_name).trim());
  const sec = src.section_number != null ? String(src.section_number).trim() : "";
  if (sec) parts.push(`Sec. ${sec}`);
  if (src.section_title) parts.push(String(src.section_title).trim());
  if (Array.isArray(src.page_numbers) && src.page_numbers.length > 0) {
    const pages = [...new Set(src.page_numbers)];
    parts.push(pages.length > 1 ? `Pages ${pages[0]}–${pages[pages.length - 1]}` : `Page ${pages[0]}`);
  }
  return parts.length ? parts.join(" — ") : "Source";
}

export default function AiQAPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [expandedSources, setExpandedSources] = useState({});
  const [editingUserMsgId, setEditingUserMsgId] = useState(null);
  const [editDraft, setEditDraft] = useState("");
  const abortRef = useRef(null);
  const editTextareaRef = useRef(null);

  const activeSession = sessions.find((s) => s.id === activeId);
  const messages = activeSession?.messages ?? [];
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [promptsOpen, setPromptsOpen] = useState(false);
  const [copiedChat, setCopiedChat] = useState(false);
  const [focused, setFocused] = useState(false);
  const taRef = useRef(null);
  useEffect(() => { if (isLoading) setFocused(false); }, [isLoading]);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  const bottomRef = useRef(null);
  const hasConversation = messages.some((m) => m.role === "user");
  const lastLen = messages[messages.length - 1]?.text?.length || 0;

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input, hasConversation]);

  useEffect(() => {
    if (hasConversation) bottomRef.current?.scrollIntoView({ block: "end", behavior: isLoading ? "auto" : "smooth" });
  }, [messages.length, lastLen, isLoading, hasConversation]);

  const hydrateSession = useCallback(async (sessionId) => {
    const history = await getAIHistory(sessionId);
    const nextMessages = qaHistoryToMessages(history || []);
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              messages: nextMessages,
              title: sessionTitleFromMessages(nextMessages),
              updatedAt: Date.now(),
            }
          : s
      )
    );
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isLoggedIn()) {
      router.replace("/login");
      return;
    }

    let cancelled = false;

    async function initSessions() {
      const key = userStorageKey();
      let localSessions = null;
      let localActiveId = null;

      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const data = JSON.parse(raw);
          if (Array.isArray(data.sessions) && data.sessions.length) {
            localSessions = migrateStoredSessions(data.sessions);
            localActiveId = data.activeId || localSessions[0].id;
          }
        }
      } catch (_) {
        /* ignore */
      }

      try {
        const serverList = await getAISessions();
        if (cancelled) return;

        if (Array.isArray(serverList) && serverList.length) {
          const localById = new Map((localSessions || []).map((s) => [s.id, s]));
          const serverIds = new Set(serverList.map((row) => row.session_id));
          const merged = serverList.map((row) => {
            const local = localById.get(row.session_id);
            if (local) {
              return {
                ...local,
                title: row.title || local.title,
                updatedAt: Math.max(
                  local.updatedAt || 0,
                  new Date(row.created_at).getTime()
                ),
              };
            }
            return {
              id: row.session_id,
              title: row.title || "Chat",
              updatedAt: new Date(row.created_at).getTime(),
              messages: [greetingMessage()],
            };
          });

          for (const sess of localSessions || []) {
            if (!serverIds.has(sess.id)) merged.push(sess);
          }

          merged.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          const pickId =
            localActiveId && merged.some((s) => s.id === localActiveId)
              ? localActiveId
              : merged[0].id;

          setSessions(merged);
          setActiveId(pickId);

          const active = merged.find((s) => s.id === pickId);
          if (!cancelled && active && sessionNeedsHistory(active)) {
            await hydrateSession(pickId);
          }
          return;
        }
      } catch (err) {
        console.error("Failed to load AI sessions:", err);
      }

      if (cancelled) return;

      if (localSessions?.length) {
        setSessions(localSessions);
        setActiveId(localActiveId || localSessions[0].id);
        return;
      }

      const initial = createEmptySession();
      setSessions([initial]);
      setActiveId(initial.id);
    }

    initSessions();
    return () => {
      cancelled = true;
    };
  }, [router, hydrateSession]);

  useEffect(() => {
    if (!sessions.length || !activeId || !isLoggedIn()) return;
    try {
      localStorage.setItem(
        userStorageKey(),
        JSON.stringify({ sessions, activeId })
      );
    } catch (_) {
      /* ignore */
    }
  }, [sessions, activeId]);

  useEffect(() => {
    setEditingUserMsgId(null);
    setEditDraft("");
  }, [activeId]);

  useEffect(() => {
    if (editingUserMsgId == null) return;
    const t = requestAnimationFrame(() => {
      editTextareaRef.current?.focus();
      editTextareaRef.current?.select();
    });
    return () => cancelAnimationFrame(t);
  }, [editingUserMsgId]);

  const patchActiveMessages = useCallback(
    (updater) => {
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== activeId) return s;
          const nextMsgs =
            typeof updater === "function" ? updater(s.messages) : updater;
          return {
            ...s,
            messages: nextMsgs,
            updatedAt: Date.now(),
            title: sessionTitleFromMessages(nextMsgs),
          };
        })
      );
    },
    [activeId]
  );

  const runAsk = async (text, { appendUser = true } = {}) => {
    if (!text.trim()) return;

    if (!isLoggedIn()) {
      router.replace("/login");
      return;
    }

    const currentTime = formatNowTime();
    const userMessage = {
      id: Date.now(),
      role: "user",
      text: text.trim(),
      timestamp: currentTime,
    };

    if (appendUser) {
      patchActiveMessages((prev) => [...prev, userMessage]);
      setInput("");
    }

    setIsLoading(true);
    setError(null);
    abortRef.current = new AbortController();

    const botId = Date.now() + 1;
    const ensureBot = (patch) =>
      patchActiveMessages((prev) => {
        const base = prev.some((m) => m.id === botId)
          ? prev
          : [
              ...prev,
              {
                id: botId, role: "assistant", text: "", sources: [], retrievedSources: [], usedSourceIndexes: [],
                insufficientContext: false, outputLang: "en", timestamp: formatNowTime(), streaming: true,
              },
            ];
        return base.map((m) => (m.id === botId ? (typeof patch === "function" ? patch(m) : { ...m, ...patch }) : m));
      });
    const showFinal = (data) =>
      ensureBot({
        text: data.answer || "",
        outputLang: normalizeUiOutputLang(data.output_language || "en"),
        sources: data.sources || [],
        retrievedSources: data.retrieved_sources || [],
        insufficientContext: !!data.insufficient_context,
        usedSourceIndexes: data.used_source_indexes || [],
        retrievalMeta: data.retrieval_meta,
        streaming: false,
        quick: false,
      });

    try {
      let started = false;
      let finished = false;
      let streamError = null;
      try {
        await ragAskStream(text.trim(), {
          sessionId: activeId,
          signal: abortRef.current.signal,
          onEvent: (ev) => {
            if (ev.type === "status") {
              started = true;
              ensureBot((m) => (m.text ? m : { ...m, text: ev.text, quick: true }));
            } else if (ev.type === "meta") {
              started = true;
              ensureBot({ sources: ev.sources || [] });
            } else if (ev.type === "quick") {
              started = true;
              ensureBot((m) => ({ ...m, text: ev.text, quick: true }));
            } else if (ev.type === "delta") {
              started = true;
              // the first words of the real explanation replace the quick law excerpt
              ensureBot((m) => (m.quick ? { ...m, text: ev.text, quick: false } : { ...m, text: (m.text || "") + ev.text }));
            } else if (ev.type === "final") {
              finished = true;
              showFinal(ev.response);
            } else if (ev.type === "error") {
              streamError = ev.message || "Could not get an answer. Try again.";
            }
          },
        });
      } catch (streamErr) {
        if (streamErr?.name === "AbortError") throw streamErr;
        if (started) throw streamErr;
      }
      if (streamError) throw new Error(streamError);
      if (!finished && !started) {
        // streaming was not available: use the normal request
        const data = await ragAsk(text.trim(), {
          sessionId: activeId,
          topKRetrieval: 15,
          topKContext: 6,
          signal: abortRef.current.signal,
        });
        showFinal(data);
      }
    } catch (err) {
      const aborted =
        err?.name === "AbortError" ||
        (typeof err?.message === "string" &&
          err.message.toLowerCase().includes("abort"));
      if (aborted) {
        setError(null);
        return;
      }
      const msg = err?.message || "Could not get an answer. Try again.";
      setError(msg);
      console.error("RAG ask error:", err);
    } finally {
      setIsLoading(false);
      abortRef.current = null;
    }
  };

  const handleSend = async (text = input) => {
    await runAsk(text, { appendUser: true });
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const startNewChat = () => {
    const fresh = createEmptySession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setError(null);
    setExpandedSources({});
    setEditingUserMsgId(null);
    setEditDraft("");
  };

  const selectSession = async (sessionId) => {
    setActiveId(sessionId);
    setError(null);
    setExpandedSources({});
    setEditingUserMsgId(null);
    setEditDraft("");

    const sess = sessions.find((s) => s.id === sessionId);
    if (!sessionNeedsHistory(sess)) return;

    try {
      await hydrateSession(sessionId);
    } catch (err) {
      console.error("Failed to load chat history:", err);
      setError("Could not load this chat.");
    }
  };

  const deleteSession = (e, sessionId) => {
    e.stopPropagation();
    if (!window.confirm("Delete this chat? This cannot be undone.")) return;

    const remaining = sessions.filter((s) => s.id !== sessionId);
    if (remaining.length === 0) {
      const fresh = createEmptySession();
      setSessions([fresh]);
      setActiveId(fresh.id);
    } else {
      setSessions(remaining);
      if (activeId === sessionId) {
        const sorted = [...remaining].sort(
          (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
        );
        setActiveId(sorted[0].id);
      }
    }
    setExpandedSources({});
    setError(null);
  };

  const copyText = async (label, t) => {
    try {
      await navigator.clipboard.writeText(t || "");
    } catch (_) {
      setError(`Could not copy ${label}`);
    }
  };

  const retryUserMessage = (userMsgId) => {
    const idx = messages.findIndex((m) => m.id === userMsgId);
    if (idx < 0) return;
    const text = messages[idx].text;
    setEditingUserMsgId(null);
    setEditDraft("");
    patchActiveMessages((msgs) => msgs.slice(0, idx + 1));
    runAsk(text, { appendUser: false });
  };

  const startEditUserMessage = (msg) => {
    if (isLoading) return;
    setEditingUserMsgId(msg.id);
    setEditDraft(msg.text || "");
  };

  const cancelEditUserMessage = () => {
    setEditingUserMsgId(null);
    setEditDraft("");
  };

  const submitEditedUserMessage = async (userMsgId) => {
    const text = editDraft.trim();
    if (!text) return;
    const idx = messages.findIndex((m) => m.id === userMsgId);
    if (idx < 0) return;
    setEditingUserMsgId(null);
    setEditDraft("");
    patchActiveMessages((msgs) => [
      ...msgs.slice(0, idx),
      {
        ...msgs[idx],
        text,
        timestamp: formatNowTime(),
      },
    ]);
    await runAsk(text, { appendUser: false });
  };

  const toggleSourceExpanded = (msgId, listPrefix, srcIndex) => {
    const key = `${msgId}-${listPrefix}-${srcIndex}`;
    setExpandedSources((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const sortedRecent = [...sessions].sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
  );
  
  const visibleMessages = messages.filter((m) => m.id !== "greeting");
  const lastMsg = messages[messages.length - 1];
  const streamingNow = isLoading && lastMsg?.role === "assistant" && !!lastMsg?.streaming;
  const me = getUser();
  const firstName = (me?.name || "").trim().split(/\s+/)[0] || "there";
  const initials = (me?.name || "U").trim().split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  const filtered = search.trim()
    ? sortedRecent.filter((s) => (s.title || "").toLowerCase().includes(search.trim().toLowerCase()))
    : sortedRecent;
  const groups = groupSessions(filtered);

  const suggestions = [
    { icon: <Scale className="h-5 w-5" />, title: "Know your rights", text: "Can the police arrest me without a warrant?" },
    { icon: <FileText className="h-5 w-5" />, title: "Report a crime", text: "How do I register an FIR?" },
    { icon: <Gavel className="h-5 w-5" />, title: "Understand punishments", text: "What is the punishment for theft?" },
  ];
  const savedPrompts = [
    "What should I do if the police refuse to register my FIR?",
    "How can I get bail after arrest?",
    "What can I do if someone is blackmailing me online?",
    "What is the punishment for cheating and fraud?",
    "My cheque bounced, what can I do?",
    "قتل کی سزا کیا ہے؟",
  ];

  const transcript = () =>
    visibleMessages
      .map((m) => {
        const head = m.role === "user" ? "You" : "Legal Path AI";
        const srcs = Array.isArray(m.sources) && m.sources.length ? `\nSources: ${m.sources.map(formatSourceOneLine).join(" | ")}` : "";
        return `${head} (${m.timestamp || ""}):\n${m.text}${srcs}`;
      })
      .join("\n\n----------\n\n");

  const exportChat = () => {
    const body = `Legal Path AI - chat export (${new Date().toLocaleString()})\n\n${transcript()}\n`;
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `legal-path-chat-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const copyChat = async () => {
    await copyText("chat", transcript());
    setCopiedChat(true);
    setTimeout(() => setCopiedChat(false), 1600);
  };

  const askSuggestion = (text) => {
    setPromptsOpen(false);
    handleSend(text);
  };

  const compact = hasConversation && (isLoading || !focused) && !input.trim() && !promptsOpen;
  const composer = (
    <form
      onFocus={() => setFocused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
      onSubmit={(e) => {
        e.preventDefault();
        if (input.trim() && !isLoading) handleSend();
      }}
      className="w-full"
    >
      <div className={`rounded-3xl border border-[#e8dfc6] bg-white shadow-[0_10px_34px_-14px_rgba(60,45,15,0.28)] transition focus-within:border-[#c29b3a]/70 ${compact ? "flex items-center pe-2" : ""}`}>
        <textarea
          ref={taRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (input.trim() && !isLoading) handleSend();
            }
          }}
          placeholder=""
          disabled={isLoading}
          aria-label="Your legal question"
          style={{ outline: "none", boxShadow: "none" }}
          className={`max-h-40 w-full min-w-0 flex-1 resize-none overflow-y-auto bg-transparent px-5 text-[15px] leading-relaxed text-gray-900 placeholder-gray-400 outline-none transition-[min-height,padding] duration-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${compact ? "min-h-0 py-3" : "min-h-[56px] pt-4"}`}
          
        />
        <div className={`flex items-center justify-between gap-2 px-3 ${compact ? "shrink-0 p-0" : "pb-3 pt-1"}`}>
          <div className="relative ms-auto flex shrink-0 items-center gap-2">
            <VoiceToText className="relative flex items-center gap-1.5" value={input} onChange={setInput} disabled={isLoading} />
            {isLoading ? (
              <button type="button" onClick={handleStop} aria-label="Stop" className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1c1914] text-white transition hover:bg-black">
                <Square className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#c29b3a] to-[#8a6a1f] text-white shadow-md transition hover:scale-105 disabled:cursor-not-allowed disabled:from-gray-300 disabled:to-gray-300 disabled:shadow-none disabled:hover:scale-100"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className={`relative mt-2 items-center justify-between px-2 text-xs text-gray-500 ${compact ? "hidden" : "flex"}`}>
        <button type="button" onClick={() => setPromptsOpen((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-medium transition hover:bg-[#c29b3a]/10 hover:text-[#8a6a1f]">
          <Sparkles className="h-3.5 w-3.5 text-[#c29b3a]" /> Saved prompts
        </button>
        <button type="button" onClick={() => router.push("/document-analysis")} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1 font-medium transition hover:border-[#c29b3a]/50 hover:text-[#8a6a1f]" title="Upload a document to analyse it">
          <Paperclip className="h-3.5 w-3.5" /> Attach file
        </button>
        {promptsOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setPromptsOpen(false)} />
            <ul className="absolute bottom-9 start-0 z-30 w-[min(26rem,90vw)] overflow-hidden rounded-2xl border border-[#e8dfc6] bg-white py-1.5 shadow-xl">
              {savedPrompts.map((p) => (
                <li key={p}>
                  <button type="button" onClick={() => askSuggestion(p)} className="block w-full px-4 py-2 text-start text-sm text-gray-700 transition hover:bg-[#f7f3e8]">
                    {p}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </form>
  );

  const sidebarBody = (
    <>
      <div className="flex items-center justify-between px-4 pt-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#c29b3a] to-[#8a6a1f] shadow-sm">
            <Scale className="h-5 w-5 text-white" />
          </span>
          <span className="text-[17px] font-bold tracking-tight text-gray-900">Legal <span className="text-[#a8812c]">Path</span></span>
        </div>
        <button type="button" onClick={() => setSidebarOpen(false)} className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 md:hidden" aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-4">
        <button
          type="button"
          onClick={() => { startNewChat(); setSidebarOpen(false); }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1c1914] py-3 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-black"
        >
          <Plus className="h-4 w-4 text-[#ddc476]" /> New chat
        </button>
      </div>

      <div className="px-4 pt-3">
        <div className="flex items-center gap-2 rounded-xl border border-[#e8dfc6] bg-[#faf7ee] px-3 py-2 transition focus-within:border-[#c29b3a]/60">
          <Search className="h-4 w-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats"
            aria-label="Search chats"
            className="min-w-0 flex-1 bg-transparent text-sm text-gray-800 outline-none placeholder-gray-400"
          />
        </div>
      </div>

      <nav className="space-y-0.5 px-3 pt-3">
        {[
          { icon: <Compass className="h-4 w-4" />, label: "Explore services", href: "/services" },
          { icon: <FileText className="h-4 w-4" />, label: "Document generation", href: "/document-generation" },
          { icon: <FileSearch className="h-4 w-4" />, label: "Document analysis", href: "/document-analysis" },
          { icon: <Users className="h-4 w-4" />, label: "Find lawyers", href: "/find-lawyers" },
        ].map((l) => (
          <button key={l.href} type="button" onClick={() => router.push(l.href)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-[#c29b3a]/10 hover:text-[#8a6a1f]">
            <span className="text-gray-400">{l.icon}</span>
            {l.label}
          </button>
        ))}
      </nav>

      <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-3 pb-2">
        {groups.length === 0 ? (
          <p className="px-3 py-2 text-xs text-gray-400">{search ? "No chats match your search." : "No conversations yet."}</p>
        ) : (
          groups.map(([label, items]) => (
            <div key={label} className="mb-3">
              <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">{label}</p>
              {items.map((item) => (
                <div
                  key={item.id}
                  className={`group flex items-center rounded-xl transition ${item.id === activeId ? "bg-[#c29b3a]/15" : "hover:bg-gray-50"}`}
                >
                  <button type="button" onClick={() => { selectSession(item.id); setSidebarOpen(false); }} className="min-w-0 flex-1 px-3 py-2 text-start" title={item.title}>
                    <span className={`block truncate text-[13px] ${item.id === activeId ? "font-semibold text-gray-900" : "text-gray-700"}`}>{item.title || "Chat"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => deleteSession(e, item.id)}
                    className="me-1 rounded-lg p-1.5 text-gray-300 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 focus:opacity-100"
                    title="Delete chat"
                    aria-label="Delete chat"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      <div className="border-t border-[#efe6cc] p-3">
        <div className="flex items-center gap-3 rounded-xl bg-[#faf7ee] px-3 py-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#c29b3a] to-[#8a6a1f] text-xs font-bold text-white">{initials}</span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-gray-900">{me?.name || "Guest"}</span>
            <span className="block truncate text-xs text-gray-500">{me?.email || ""}</span>
          </span>
        </div>
      </div>
    </>
  );

  if (!mounted) {
    return (
      <div className="flex h-[88vh] min-h-[600px] w-full items-center justify-center bg-[#f7f3e8] text-sm text-gray-500">
        Loading Legal Path AI Assistant...
      </div>
    );
  }

  return (
    <div style={{ height: "calc(100vh - 80px)", minHeight: 520 }} className="w-full overflow-hidden bg-gradient-to-br from-[#efe6cc] via-[#f7f3e8] to-[#e9dcb5] p-2 sm:p-3 md:p-4">
      <div className="flex h-full min-h-0 gap-3">
        {sidebarOpen && <div className="fixed inset-0 z-[60] bg-black/40 md:hidden" onClick={() => setSidebarOpen(false)} />}
        <aside
          className={`${sidebarOpen ? "fixed bottom-3 start-3 top-24 z-[70] flex" : "hidden"} w-[19rem] shrink-0 flex-col rounded-3xl border border-[#e8dfc6] bg-white shadow-sm md:static md:z-auto md:flex md:w-72`}
        >
          {sidebarBody}
        </aside>

        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-3xl border border-[#e8dfc6] bg-white shadow-sm">
          <header className="relative z-30 flex items-center justify-between gap-2 px-3 py-3 sm:px-5">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setSidebarOpen(true)} className="rounded-xl border border-[#e8dfc6] p-2 text-gray-600 transition hover:bg-gray-50 md:hidden" aria-label="Open chats">
                <Menu className="h-5 w-5" />
              </button>
              <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#e8dfc6] bg-white px-3 py-1.5 text-sm font-semibold text-gray-800">
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-gradient-to-br from-[#c29b3a] to-[#8a6a1f]"><Scale className="h-3 w-3 text-white" /></span>
                Legal Path AI
                <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
              </span>
            </div>
            <div className="relative flex items-center gap-1.5 sm:gap-2">
              <button type="button" onClick={() => setMenuOpen((v) => !v)} className="rounded-xl p-2 text-gray-500 transition hover:bg-gray-100" aria-label="More options">
                <MoreHorizontal className="h-5 w-5" />
              </button>
              <button type="button" onClick={copyChat} disabled={!hasConversation} className="rounded-xl border border-[#e8dfc6] p-2 text-gray-500 transition hover:bg-gray-50 disabled:opacity-40" title="Copy the whole chat" aria-label="Copy chat">
                {copiedChat ? <Check className="h-4 w-4 text-emerald-600" /> : <Link2 className="h-4 w-4" />}
              </button>
              <button type="button" onClick={exportChat} disabled={!hasConversation} className="hidden items-center gap-1.5 rounded-xl border border-[#e8dfc6] px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-40 sm:inline-flex">
                <Download className="h-4 w-4" /> Export chat
              </button>
              <button type="button" onClick={() => router.push("/find-lawyers")} className="hidden whitespace-nowrap rounded-xl bg-[#1c1914] px-3 py-2 text-sm font-semibold text-white transition hover:bg-black sm:block sm:px-4">
                Find a lawyer
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                  <ul className="absolute end-0 top-11 z-30 w-52 overflow-hidden rounded-2xl border border-[#e8dfc6] bg-white py-1.5 text-sm shadow-xl">
                    <li><button type="button" onClick={() => { startNewChat(); setMenuOpen(false); }} className="block w-full px-4 py-2 text-start text-gray-700 hover:bg-[#f7f3e8]">New chat</button></li>
                    <li><button type="button" onClick={() => { exportChat(); setMenuOpen(false); }} disabled={!hasConversation} className="block w-full px-4 py-2 text-start text-gray-700 hover:bg-[#f7f3e8] disabled:opacity-40">Export chat</button></li>
                    <li><button type="button" onClick={(e) => { deleteSession(e, activeId); setMenuOpen(false); }} className="block w-full px-4 py-2 text-start text-red-600 hover:bg-red-50">Delete this chat</button></li>
                  </ul>
                </>
              )}
            </div>
          </header>

          {!hasConversation ? (
            <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 pb-6 pt-2 sm:px-8">
              <div className="my-auto flex w-full max-w-2xl flex-col items-center py-4">
                <div className="lp-orb mb-6" aria-hidden="true" />
                <h1 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">
                  <span className="bg-gradient-to-r from-[#a8812c] via-[#c29b3a] to-[#ddc476] bg-clip-text text-transparent">Hello, {firstName}</span>
                </h1>
                <p className="mt-1 text-center text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">How can I help you today?</p>
                <p className="mt-2 max-w-md text-center text-sm text-gray-500">Ask in English or اردو. I answer from the criminal law books and tell you which section I used.</p>
                {error && <div className="mt-4 w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
                <div className="mt-7 w-full">{composer}</div>
                <div className="mt-6 grid w-full gap-3 sm:grid-cols-3">
                  {suggestions.map((s) => (
                    <button
                      key={s.title}
                      type="button"
                      onClick={() => askSuggestion(s.text)}
                      className="group rounded-2xl border border-[#efe6cc] bg-white p-4 text-start shadow-sm transition hover:-translate-y-0.5 hover:border-[#c29b3a]/50 hover:shadow-md"
                    >
                      <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[#c29b3a]/12 text-[#8a6a1f] transition group-hover:bg-[#c29b3a]/25">{s.icon}</span>
                      <span className="block text-sm font-semibold text-gray-900">{s.title}</span>
                      <span className="mt-1 block text-xs leading-snug text-gray-500">{s.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden scroll-smooth">
                <div className="mx-auto w-full max-w-3xl min-w-0 space-y-6 px-3 py-6 sm:px-6">
                  {error && <div className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 break-words">{error}</div>}
          {visibleMessages.map((msg) => {
            const userBubbleRtl =
              msg.role === "user" &&
              /[\u0600-\u06FF\u0750-\u077F]/.test(msg.text || "");
            const assistantBubbleRtl =
              msg.role === "assistant" &&
              normalizeUiOutputLang(msg.outputLang) === "ur";
            return (
            <div
              key={msg.id}
              className={`flex w-full max-w-full min-w-0 items-start gap-3 ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.role === "assistant" && (
                <div className="w-8 h-8 bg-[#1c1914] rounded-full flex items-center justify-center shrink-0 mt-0.5">
                  <Scale className="w-4 h-4 text-white" />
                </div>
              )}

              <div
                dir={msg.role === "user" ? (userBubbleRtl ? "rtl" : undefined) : assistantBubbleRtl ? "rtl" : undefined}
                className={`min-w-0 shrink rounded-2xl px-4 sm:px-5 py-3 shadow-sm overflow-hidden ${
                  msg.role === "user"
                    ? "bg-[#1c1914] text-white rounded-br-none w-fit max-w-[min(100%,28rem)]"
                    : "bg-white text-gray-800 border border-gray-100 rounded-bl-none max-w-[min(100%,40rem)] flex-1 basis-0 sm:basis-auto"
                }`}
              >
                {msg.role === "user" && editingUserMsgId === msg.id ? (
                  <div className="space-y-2">
                    <textarea
                      ref={editTextareaRef}
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          cancelEditUserMessage();
                        }
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                          e.preventDefault();
                          submitEditedUserMessage(msg.id);
                        }
                      }}
                      rows={4}
                      disabled={isLoading}
                      className="w-full min-w-0 max-w-full text-sm leading-relaxed text-white bg-white/10 placeholder-white/50 border border-white/30 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 resize-y"
                      placeholder="Edit your question…"
                      aria-label="Edit question"
                    />
                    <div className="flex flex-wrap gap-2 justify-end">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={cancelEditUserMessage}
                        className="text-[11px] font-medium px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isLoading || !editDraft.trim()}
                        onClick={() => submitEditedUserMessage(msg.id)}
                        className="text-[11px] font-medium px-2 py-1 rounded-md bg-white text-[#1c1914] hover:bg-white/90 disabled:opacity-50"
                      >
                        Send updated question
                      </button>
                    </div>
                    <p className="text-[10px] text-white/60">
                      Ctrl+Enter to send · Esc to cancel
                    </p>
                  </div>
                ) : (
                  msg.role === "assistant" ? (
                    <div className="text-start">
                      <ChatMarkdown text={msg.text} />
                    </div>
                  ) : (
                    <div className="text-sm leading-relaxed whitespace-pre-wrap break-words text-start">
                      {msg.text}
                    </div>
                  )
                )}

                {msg.role === "assistant" && msg.retrievalMeta?.engine === "agentic-rag" && msg.retrievalMeta?.steps?.length > 0 && (
                  <details className="mt-2 text-[11px] text-gray-500" dir="ltr">
                    <summary className="cursor-pointer select-none font-medium text-gray-600 hover:text-gray-900">
                      {msg.retrievalMeta.used_web_search ? "Answered with the criminal law books + web search" : "Answered from the criminal law books"}
                      {" · how the agent worked"}
                    </summary>
                    <ol className="mt-1.5 list-decimal space-y-0.5 ps-4">
                      {msg.retrievalMeta.steps.map((st, i) => (
                        <li key={i} className="break-words">{st}</li>
                      ))}
                    </ol>
                  </details>
                )}

                {msg.role === "assistant" && msg.insufficientContext && (
                  <p className="mt-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-2 py-1.5">
                    I could not fully answer this from the law books — please check the sources or ask a lawyer.
                  </p>
                )}

                {msg.role === "assistant" &&
                  (() => {
                    const used = Array.isArray(msg.sources) ? msg.sources : [];
                    const retr = Array.isArray(msg.retrievedSources)
                      ? msg.retrievedSources
                      : [];
                    const blocks = [];
                    if (used.length)
                      blocks.push({
                        title: "📚 Sources used in this answer",
                        prefix: "u",
                        items: used,
                      });
                    if (retr.length)
                      blocks.push({
                        title:
                          "Retrieved passages (no used indexes reported by model)",
                        prefix: "r",
                        items: retr,
                      });
                    if (!blocks.length) return null;
                    return (
                      <div className="mt-3 border-t border-gray-100 pt-3 text-start space-y-3 min-w-0 max-w-full" dir="ltr">
                        {blocks.map((block) => (
                          <div key={block.prefix} className="min-w-0 max-w-full">
                            <p className="text-xs font-semibold text-gray-600 mb-1.5 break-words">
                              {block.title}
                            </p>
                            <ul className="space-y-1.5 text-xs text-gray-800 min-w-0">
                              {block.items.map((src, i) => {
                                const expKey = `${msg.id}-${block.prefix}-${i}`;
                                const expanded = !!expandedSources[expKey];
                                const full = src.full_source_text || "";
                                const line = formatSourceOneLine(src);
                                return (
                                  <li
                                    key={`${block.prefix}-${src.object_id || i}-${i}`}
                                    className="rounded-lg border border-gray-100 bg-gray-50/80 px-2 py-1.5 min-w-0 max-w-full overflow-hidden"
                                  >
                                    <div className="flex items-start justify-between gap-2 min-w-0">
                                      <p
                                        className="min-w-0 flex-1 leading-snug line-clamp-2 sm:truncate"
                                        title={line}
                                      >
                                        {line}
                                      </p>
                                      {full ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            toggleSourceExpanded(
                                              msg.id,
                                              block.prefix,
                                              i
                                            )
                                          }
                                          className="shrink-0 text-[11px] font-medium text-[#1c1914] hover:underline whitespace-nowrap"
                                        >
                                          {expanded ? (
                                            <span className="inline-flex items-center gap-0.5">
                                              <ChevronUp className="w-3 h-3" />
                                              Hide
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-0.5">
                                              <ChevronDown className="w-3 h-3" />
                                              Show full source
                                            </span>
                                          )}
                                        </button>
                                      ) : null}
                                    </div>
                                    {expanded && full ? (
                                      <div className="mt-2 text-gray-700 whitespace-pre-wrap text-[11px] leading-relaxed max-h-64 overflow-y-auto overflow-x-hidden border-t border-gray-100 pt-2 break-words">
                                        {full}
                                      </div>
                                    ) : null}
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                <div
                  dir={msg.role === "user" ? "ltr" : undefined}
                  className={`flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 w-full max-w-full min-w-0 ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {msg.role === "user" &&
                    msg.id !== "greeting" &&
                    editingUserMsgId !== msg.id && (
                    <>
                      <button
                        type="button"
                        onClick={() => copyText("question", msg.text)}
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-white/90 hover:text-white shrink-0"
                      >
                        <Copy className="w-3 h-3 shrink-0" />
                        Copy
                      </button>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => startEditUserMessage(msg)}
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-white/90 hover:text-white disabled:opacity-50 shrink-0"
                      >
                        <Pencil className="w-3 h-3 shrink-0" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => retryUserMessage(msg.id)}
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-white/90 hover:text-white disabled:opacity-50 shrink-0"
                      >
                        <RotateCcw className="w-3 h-3 shrink-0" />
                        Retry
                      </button>
                    </>
                  )}
                  <span className="text-[10px] opacity-70 tabular-nums shrink-0">
                    {msg.timestamp}
                  </span>
                  {msg.role === "assistant" && (
                    <button
                      type="button"
                      onClick={() => copyText("answer", msg.text)}
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-[#1c1914] hover:underline shrink-0"
                    >
                      <Copy className="w-3 h-3 shrink-0" />
                      Copy
                    </button>
                  )}
                </div>
              </div>

              {msg.role === "user" && (
                <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4 text-gray-500" />
                </div>
              )}
            </div>
            );
          })}
          {isLoading && !streamingNow && (
            <div className="flex w-full max-w-full min-w-0 items-start gap-3 justify-start">
              <div className="w-8 h-8 bg-[#1c1914] rounded-full flex items-center justify-center shrink-0">
                <Scale className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0 flex-1 max-w-[min(100%,40rem)] bg-white px-4 sm:px-5 py-3 rounded-2xl rounded-bl-none border border-gray-100 shadow-sm flex flex-wrap items-center gap-2 sm:gap-3">
                <Loader2 className="w-4 h-4 text-[#1c1914] animate-spin shrink-0" />
                <span className="text-sm text-gray-500 min-w-0 break-words">
                  Processing legal text…
                </span>
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100 shrink-0"
                >
                  <Square className="w-3 h-3 shrink-0" />
                  Stop
                </button>
              </div>
            </div>
          )}
                  <div ref={bottomRef} />
                </div>
              </div>
              <div className="border-t border-[#f1e9d2] bg-white/90 px-3 pb-3 pt-3 sm:px-6">
                <div className="mx-auto w-full max-w-3xl">
                  {composer}
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
