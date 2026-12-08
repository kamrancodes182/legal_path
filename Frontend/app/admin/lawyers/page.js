"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck, AlertTriangle, CheckCircle2, XCircle, FileText, ExternalLink, Loader2, AlertCircle, Clock, Mail, Phone, MapPin,
} from "lucide-react";
import { useAuthStore } from "../../lib/authStore";
import { adminListLawyers, adminDecideLawyer, adminOpenLicense } from "../../lib/api";

const TABS = [
  { key: "pending", label: "Waiting for approval" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const BADGE = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-700",
};

function formatDate(value) {
  if (!value) return "";
  try {
    return new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

function LawyerCard({ lawyer, onDecide, busy }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [docError, setDocError] = useState("");

  const open = async (which) => {
    setDocError("");
    try {
      await adminOpenLicense(lawyer.lawyer_id, which);
    } catch (e) {
      setDocError(e.message);
    }
  };

  const failed = lawyer.checks.filter((c) => !c.ok);

  return (
    <article className="rounded-2xl border border-[#e8dfc6] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#1b1b1b]">{lawyer.name}</h2>
          <p className="text-sm text-gray-600">
            {lawyer.specialization}
            {lawyer.years_of_experience != null ? ` · ${lawyer.years_of_experience} years` : ""}
            {lawyer.degree_type ? ` · ${lawyer.degree_type}` : ""}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${BADGE[lawyer.status] || BADGE.pending}`}>
          {lawyer.status}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-600">
        <span className="inline-flex items-center gap-1.5"><Mail className="h-4 w-4" />{lawyer.email}</span>
        {lawyer.phone_num && <span className="inline-flex items-center gap-1.5"><Phone className="h-4 w-4" />{lawyer.phone_num}</span>}
        {lawyer.city && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{lawyer.city}</span>}
        {lawyer.registered_at && <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" />Registered {formatDate(lawyer.registered_at)}</span>}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {[
          { which: "lhc", title: "Lahore High Court licence", number: lawyer.lhc_license_number, has: lawyer.has_lhc_file, site: "https://www.lhc.gov.pk" },
          { which: "pbc", title: "Punjab Bar Council licence", number: lawyer.pbc_license_number, has: lawyer.has_pbc_file, site: "https://www.pbbarcouncil.com" },
        ].map((l) => (
          <div key={l.which} className="rounded-xl border border-[#e8dfc6] bg-[#fbf8ee] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#876622]">{l.title}</p>
            <p className="mt-1 font-mono text-base font-semibold text-[#1b1b1b]">{l.number || "-"}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!l.has}
                onClick={() => open(l.which)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1c1914] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#876622] disabled:opacity-40"
              >
                <FileText className="h-3.5 w-3.5" /> View document
              </button>
              <a
                href={l.site}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#d4c9ac] px-3.5 py-1.5 text-xs font-semibold text-[#876622] transition-colors hover:bg-[#f4ecd0]"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Official site
              </a>
            </div>
          </div>
        ))}
      </div>
      {docError && <p className="mt-2 text-sm text-red-600">{docError}</p>}

      <div className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Automatic checks</p>
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {lawyer.checks.map((c) => (
            <li key={c.key} className={`flex items-start gap-2 text-sm ${c.warn ? "text-amber-700" : c.ok ? "text-gray-700" : "font-medium text-red-700"}`}>
              {c.warn ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> : c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />}
              {c.message}
            </li>
          ))}
          {lawyer.checks.length === 0 && <li className="text-sm text-gray-500">No automatic checks were recorded for this account.</li>}
        </ul>
        {failed.length > 0 && <p className="mt-2 text-sm text-red-600">Some checks did not pass.</p>}
      </div>

      {lawyer.note && (
        <p className="mt-4 rounded-xl bg-[#f4efe3] px-4 py-3 text-sm text-gray-700">
          <span className="font-semibold">Note:</span> {lawyer.note}
          {lawyer.verified_at ? ` (${formatDate(lawyer.verified_at)})` : ""}
        </p>
      )}

      {(
        <div className="mt-5 border-t border-[#e3e8de] pt-4">
          {rejecting ? (
            <div className="space-y-3">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="Why is this registration rejected? The lawyer will see this reason."
                className="w-full rounded-xl border border-[#d4c9ac] bg-white p-3 text-sm outline-none focus:border-[#c29b3a] focus:ring-2 focus:ring-[#c29b3a]/20"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || !reason.trim()}
                  onClick={() => onDecide(lawyer.lawyer_id, "reject", reason.trim())}
                  className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />} Confirm rejection
                </button>
                <button type="button" onClick={() => setRejecting(false)} className="rounded-full border border-[#d4c9ac] px-5 py-2 text-sm font-semibold text-gray-700 hover:bg-[#f3f1e6]">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {lawyer.status !== "approved" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => { if (window.confirm("Confirm: you opened both cards, they look original, and the name and numbers match the official Lahore High Court and Punjab Bar Council records.")) onDecide(lawyer.lawyer_id, "approve", "Licences verified against the official records"); }}
                  className="lp-gold-btn inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Approve lawyer
                </button>
              )}
              {lawyer.status !== "rejected" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRejecting(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-red-300 px-5 py-2 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
                >
                  <XCircle className="h-4 w-4" /> {lawyer.status === "approved" ? "Revoke approval" : "Reject"}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default function AdminLawyersPage() {
  const router = useRouter();
  const { user, isLoggedIn, authInitialized } = useAuthStore();
  const [tab, setTab] = useState("pending");
  const [lawyers, setLawyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const isAdmin = isLoggedIn && user?.role === "admin";

  useEffect(() => {
    if (!authInitialized) return;
    if (!isAdmin) router.replace("/login?next=/admin/lawyers");
  }, [authInitialized, isAdmin, router]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setLawyers(await adminListLawyers());
    } catch (e) {
      setError(e.message || "Could not load the lawyers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const decide = async (id, action, note) => {
    setBusyId(id);
    setError("");
    try {
      const updated = await adminDecideLawyer(id, action, note);
      setLawyers((list) => list.map((l) => (l.lawyer_id === id ? updated : l)));
    } catch (e) {
      setError(e.message || "Could not save the decision");
    } finally {
      setBusyId(null);
    }
  };

  const counts = useMemo(
    () => Object.fromEntries(TABS.map((t) => [t.key, lawyers.filter((l) => l.status === t.key).length])),
    [lawyers]
  );
  const shown = lawyers.filter((l) => l.status === tab);

  if (!authInitialized || !isAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-gray-500">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="bg-[#f7f3e8] px-4 py-10 sm:px-6 lg:px-12">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ddc476] to-[#a8812c] text-[#1a1608] shadow-lg shadow-[#c29b3a]/30">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <h1 className="lp-font-display text-3xl font-medium text-[#1b1b1b]">Lawyer approvals</h1>
            <p className="mt-1 max-w-2xl text-sm text-gray-600">
              A lawyer can log in only after you approve them. Open each licence, check the number against the
              Lahore High Court and Punjab Bar Council records, then approve or reject.
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                tab === t.key ? "bg-[#1c1914] text-white" : "border border-[#d4c9ac] bg-white text-gray-700 hover:bg-[#f4ecd0]"
              }`}
            >
              {t.label} <span className="ms-1 rounded-full bg-[#c29b3a]/20 px-2 py-0.5 text-xs">{counts[t.key] ?? 0}</span>
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        <div className="mt-6 space-y-5">
          {loading ? (
            <div className="flex justify-center py-16 text-gray-500"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : shown.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#d4c9ac] bg-white p-10 text-center text-gray-500">
              Nothing here right now.
            </p>
          ) : (
            shown.map((l) => <LawyerCard key={l.lawyer_id} lawyer={l} busy={busyId === l.lawyer_id} onDecide={decide} />)
          )}
        </div>
      </div>
    </div>
  );
}
