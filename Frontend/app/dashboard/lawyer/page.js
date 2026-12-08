"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Users,
  Star,
  Edit,
  X,
  Phone,
  Mail,
  MapPin,
  Briefcase,
  Scale,
  Loader2,
  CheckCircle2,
  User,
  Calendar,
  MessageSquare,
  Camera,
  ClipboardList,
  Clock,
  Video,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  FileText,
  Gavel,
  TrendingUp,
  Phone as PhoneIcon,
} from 'lucide-react';
import {
  getMyProfile,
  getMyStats,
  getMyLawyerProfile,
  getMyAppointments,
  getMyConversations,
  getMyRequests,
  getMyCases,
  getLawyerReviews,
  isLoggedIn,
  getUser,
  updateMyProfile,
  updateLawyerProfile,
  uploadMyAvatar,
  removeMyAvatar,
} from '../../lib/api';
import { assetUrl } from '@/lib/assetUrl';
import CountUp from '../../components/CountUp';
import Reveal from '../../components/Reveal';

// Phone and camera photos are often 3-8 MB. Shrink to at most 1024 px and save as JPEG
// before uploading, so the upload is small, quick and never hits a size limit.
async function prepareAvatar(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image could not be read. Please choose a JPG, PNG or WebP photo.");
  }
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff"; // transparent PNGs get a white background
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!blob) throw new Error("This image could not be processed. Please try another photo.");
  return new File([blob], "profile.jpg", { type: "image/jpeg" });
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function LawyerDashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [errors, setErrors] = useState({});

  const [profile, setProfile] = useState({
    name: "",
    email: "",
    phone_num: "",
    initials: "",
    image: null,
  });

  const fileRef = useRef(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const okType = ["image/jpeg", "image/png", "image/webp"].includes(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!okType) {
      setPhotoError("Please choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setPhotoError("That image is over 25 MB. Please choose a smaller photo.");
      return;
    }
    setPhotoError("");
    setPhotoBusy(true);
    try {
      const prepared = await prepareAvatar(file);
      const updated = await uploadMyAvatar(prepared);
      setProfile((p) => ({ ...p, image: updated.profile_image_url }));
    } catch (err) {
      setPhotoError(err.message || "Could not upload the photo.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoError("");
    setPhotoBusy(true);
    try {
      await removeMyAvatar();
      setProfile((p) => ({ ...p, image: null }));
    } catch (err) {
      setPhotoError(err.message || "Could not remove the photo.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const [lawyer, setLawyer] = useState(null);
  const [formData, setFormData] = useState({});
  const [stats, setStats] = useState({
    activeClients: 0,
    appointmentsThisWeek: 0,
    averageRating: 0,
  });
  const [messages, setMessages] = useState([]);
  const [requests, setRequests] = useState([]);
  const [appts, setAppts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [unread, setUnread] = useState(0);

  const buildInitials = (name) =>
    name.split(' ').filter(Boolean).map((n) => n[0]).join('').substring(0, 2).toUpperCase();

  useEffect(() => {
    if (!isLoggedIn()) { router.replace('/login'); return; }

    const u = getUser();
    if (u?.role !== 'lawyer') { router.replace('/dashboard/user'); return; }

    const fetchDashboardData = async () => {
      try {
        setLoading(true);

        const [userProfile, lawyerProfile, statsData, apptList, convs, reqList, caseList] = await Promise.all([
          getMyProfile(),
          getMyLawyerProfile().catch(() => null),
          getMyStats().catch(() => ({})),
          getMyAppointments({ upcoming_only: true }).catch(() => []),
          getMyConversations().catch(() => []),
          getMyRequests('').catch(() => []),
          getMyCases().catch(() => []),
        ]);
        setAppts(Array.isArray(apptList) ? apptList : []);
        setRequests(Array.isArray(reqList) ? reqList : []);
        setUnread(statsData.unread_messages || 0);
        if (lawyerProfile?.lawyer_id) {
          getLawyerReviews(lawyerProfile.lawyer_id).then((r) => setReviews(Array.isArray(r) ? r : [])).catch(() => {});
        }

        setProfile({
          name: userProfile.name,
          email: userProfile.email,
          phone_num: userProfile.phone_num || "",
          initials: buildInitials(userProfile.name),
          image: userProfile.profile_image_url || null,
        });

        setLawyer(lawyerProfile);

        setStats({
          activeClients: (Array.isArray(caseList) ? caseList.filter((c) => c.status !== 'closed').length : statsData.open_cases) || 0,
          appointmentsThisWeek: statsData.appointments || 0,
          averageRating: lawyerProfile?.average_rating || 0,
        });

        setMessages(convs.slice(0, 5).map((c) => {
          const other = c.participants?.find((p) => p.name !== userProfile.name);
          return {
            id: c.conv_id,
            sender: other?.name || 'Client',
            text: c.last_message_has_audio ? '🎤 Voice message' : (c.last_message || 'New conversation'),
            time: c.last_message_at ? new Date(c.last_message_at).toLocaleDateString() : '',
            isNew: c.unread_count > 0,
          };
        }));

      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [router]);

  const validate = () => {
    const errs = {};
    if (!formData.name?.trim()) errs.name = "Name is required.";
    if (!formData.email?.trim()) {
      errs.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errs.email = "Enter a valid email address.";
    }
    if (formData.phone_num && formData.phone_num.replace(/\D/g, "").length < 7) {
      errs.phone_num = "Phone number must be at least 7 digits.";
    }
    if (!formData.specialization?.trim()) errs.specialization = "Specialization is required.";
    return errs;
  };

  const handleSave = async () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setErrors({});
    setSaving(true);
    try {
      const [updatedUser, updatedLawyer] = await Promise.all([
        updateMyProfile({
          name: formData.name.trim(),
          email: formData.email.trim(),
          phone_num: formData.phone_num?.trim() || null,
        }),
        updateLawyerProfile({
          specialization: formData.specialization.trim(),
          bio_data: formData.bio_data?.trim() || null,
          years_of_experience: formData.years_of_experience ? parseInt(formData.years_of_experience) : null,
          office_address: formData.office_address?.trim() || null,
          consultation_fee: formData.consultation_fee ? parseFloat(formData.consultation_fee) : null,
          city: formData.city?.trim() || null,
          languages: formData.languages?.trim() || null,
          bar_council_number: formData.bar_council_number?.trim() || null,
          law_school: formData.law_school?.trim() || null,
          grad_year: formData.grad_year ? parseInt(formData.grad_year) : null,
          degree_type: formData.degree_type?.trim() || null,
        }),
      ]);

      setProfile((p) => ({
        name: updatedUser.name,
        email: updatedUser.email,
        phone_num: updatedUser.phone_num || "",
        initials: buildInitials(updatedUser.name),
        image: p.image,
      }));
      setLawyer(updatedLawyer);
      setShowEdit(false);
    } catch (err) {
      setErrors({ api: err.message || "Failed to update profile." });
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setErrors({});
    setShowEdit(false);
  };

  const set = (field) => (val) => {
    setFormData((prev) => ({ ...prev, [field]: val }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f7f3e8]">
        <Loader2 className="w-8 h-8 animate-spin text-[#1c1914]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f4efe3] via-[#f7f3e8] to-[#efe6cc] p-6 lg:p-12 font-sans">
      <div className="max-w-7xl mx-auto space-y-8">

        <div className="animate-fade-up lp-dark-bg relative overflow-hidden rounded-[2rem] p-8 md:p-10 md:min-h-[340px] shadow-xl shadow-ink-900/20 flex items-center text-white">
          <div className="absolute inset-0 lp-grid-pattern opacity-60 pointer-events-none" />
          <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-gold-400/20 blur-3xl animate-blob pointer-events-none" />
          <div className="relative z-10 flex flex-col items-start gap-6 md:max-w-[58%] w-full">
          <div className="relative flex gap-6 items-center">
            <div className="relative shrink-0">
              <div className="w-24 h-24 bg-white/15 border border-white/25 backdrop-blur text-white flex items-center justify-center rounded-3xl text-3xl font-bold shadow-lg overflow-hidden">
                {profile.image ? (
                  <img src={assetUrl(profile.image)} alt={profile.name} className="w-full h-full object-cover" />
                ) : (
                  profile.initials
                )}
              </div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={photoBusy}
                aria-label="Change profile photo"
                title="Change profile photo"
                className="absolute -bottom-2 -end-2 w-9 h-9 rounded-full bg-gold-400 text-ink-900 flex items-center justify-center shadow-lg ring-2 ring-ink-900 hover:scale-110 hover:bg-gold-300 disabled:opacity-60 transition-all"
              >
                {photoBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handlePhotoChange}
              />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-gold-200 text-xs font-semibold uppercase tracking-[0.2em]">Lawyer Portal</p>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/40 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                  <ShieldCheck className="h-3 w-3" /> {lawyer?.verification_status === 'approved' ? 'Verified advocate' : (lawyer?.verification_status || 'Pending')}
                </span>
              </div>
              <p className="text-sm text-gold-100/70">{greeting()},</p>
              <h1 className="text-3xl font-black text-white tracking-tight">{profile.name}</h1>
              <div className="flex flex-wrap gap-4 text-gold-100/80 text-sm font-medium">
                <span className="flex items-center gap-1.5"><Mail className="w-4 h-4 text-gold-300" /> {profile.email}</span>
                {lawyer?.city && <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4 text-gold-300" /> {lawyer.city}</span>}
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <button type="button" onClick={() => fileRef.current?.click()} disabled={photoBusy} className="text-gold-300 hover:text-white underline underline-offset-4 transition-colors">
                  {profile.image ? "Change photo" : "Add your photo"}
                </button>
                {profile.image && (
                  <button type="button" onClick={handleRemovePhoto} disabled={photoBusy} className="text-gold-100/60 hover:text-white underline underline-offset-4 transition-colors">
                    Remove
                  </button>
                )}
                {photoError && <span className="text-red-300">{photoError}</span>}
              </div>
            </div>
          </div>

          <button
            id="edit-profile-btn"
            onClick={() => {
              setFormData({
                name: profile.name,
                email: profile.email,
                phone_num: profile.phone_num,
                specialization: lawyer?.specialization || "",
                bio_data: lawyer?.bio_data || "",
                years_of_experience: lawyer?.years_of_experience ?? "",
                office_address: lawyer?.office_address || "",
                consultation_fee: lawyer?.consultation_fee ?? "",
                city: lawyer?.city || "",
                languages: lawyer?.languages || "",
                bar_council_number: lawyer?.bar_council_number || "",
                law_school: lawyer?.law_school || "",
                grad_year: lawyer?.grad_year ?? "",
                degree_type: lawyer?.degree_type || "",
              });
              setErrors({});
              setShowEdit(true);
            }}
            className="relative w-full md:w-auto bg-white text-[#0f0d0a] px-8 py-3.5 rounded-2xl font-bold shadow-lg hover:-translate-y-0.5 hover:shadow-xl transition-all flex items-center justify-center gap-2"
          >
            <Edit className="w-4 h-4" />
            Edit Profile
          </button>
          </div>

          {/* Illustration panel: a lawyer standing in front of the team */}
          <div className="hidden md:block absolute inset-y-0 end-0 w-[40%] lg:w-[37%] pointer-events-none">
            <div className="absolute inset-0 bg-gradient-to-br from-[#f0e9d6] to-[#e2d6b1] [clip-path:polygon(22%_0,100%_0,100%_100%,0_100%)] rtl:[clip-path:polygon(0_0,78%_0,100%_100%,0_100%)]" />
            <div className="absolute -top-10 end-10 w-48 h-48 rounded-full bg-gold-400/30 blur-3xl animate-blob" />
            <img
              src="/images/lawyer-team.png"
              alt="A lawyer standing in front of a team of professionals"
              className="animate-fade-up delay-300 absolute bottom-0 end-6 h-[90%] w-auto max-w-none drop-shadow-[0_10px_16px_rgba(0,0,0,0.18)]"
            />
          </div>
        </div>

        {/* quick actions */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <QuickAction icon={<Gavel />} title="My Cases" hint={`${stats.activeClients} open`} onGo={() => router.push('/cases')} delay={0} />
          <QuickAction icon={<Calendar />} title="Appointments" hint={`${appts.length} upcoming`} onGo={() => router.push('/appointments')} delay={80} />
          <QuickAction icon={<MessageSquare />} title="Messages" hint={unread ? `${unread} unread` : 'All read'} badge={unread} onGo={() => router.push('/chat')} delay={160} />
          <QuickAction icon={<FileText />} title="Draft a Document" hint="FIR, notice, affidavit…" onGo={() => router.push('/document-generation')} delay={240} />
        </div>

        {/* stats */}
        <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          <StatCard label="Open Cases" value={stats.activeClients} icon={<Users />} accent="from-[#c29b3a] to-[#ddc476]" />
          <StatCard label="New Requests" value={requests.filter((r) => r.status === 'pending').length} icon={<ClipboardList />} accent="from-[#8a2a38] to-[#c4623a]" />
          <StatCard label="Upcoming Appts." value={appts.length} icon={<Calendar />} accent="from-[#4a3c1d] to-[#a8812c]" />
          <StatCard label="Average Rating" value={Number(stats.averageRating || 0)} decimals={1} icon={<Star />} accent="from-[#a8812c] to-[#ead9a3]" suffix={reviews.length ? ` · ${reviews.length} review${reviews.length === 1 ? '' : 's'}` : ''} />
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <ProfileStrength lawyer={lawyer} hasPhoto={!!profile.image} onEdit={() => document.getElementById('edit-profile-btn')?.click()} />

            {lawyer && (
              <Reveal>
                <div className="lp-card p-8 rounded-[2rem]">
                  <h2 className="text-xl font-bold text-gray-900 mb-8 flex items-center gap-2">
                    <Scale className="w-5 h-5 text-[#1c1914]" /> Professional Credentials
                  </h2>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-8">
                    <InfoItem label="Specialization" value={lawyer.specialization} />
                    <InfoItem label="Experience" value={lawyer.years_of_experience ? `${lawyer.years_of_experience} Years` : null} />
                    <InfoItem label="Consultation Fee" value={lawyer.consultation_fee ? `Rs ${lawyer.consultation_fee}` : null} />
                    <InfoItem label="Bar Council #" value={lawyer.bar_council_number} />
                    <InfoItem label="Verified Status" value={lawyer.verification_status} isStatus />
                    <InfoItem label="Languages" value={lawyer.languages} />
                  </div>
                  <div className="mt-10 pt-8 border-t border-gray-100">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Professional Bio</p>
                    <p className="text-gray-800 leading-relaxed">&ldquo;{lawyer.bio_data || 'No bio available'}&rdquo;</p>
                  </div>
                </div>
              </Reveal>
            )}

            <Reveal>
              <Panel icon={<Star className="w-5 h-5 text-gold-700" />} title="Client Reviews" empty="No reviews yet. Reviews from your clients appear here." isEmpty={reviews.length === 0}>
                {reviews.slice(0, 4).map((r) => (
                  <div key={r.rating_id} className="rounded-2xl bg-[#f7f3e8] p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-gray-900">{r.reviewer_name || 'Client'}</span>
                      <span className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} className={`h-4 w-4 ${n <= r.stars ? 'fill-gold-400 text-gold-400' : 'text-gray-300'}`} />
                        ))}
                      </span>
                    </div>
                    {r.comment && <p className="mt-1 text-sm text-gray-600">{r.comment}</p>}
                  </div>
                ))}
              </Panel>
            </Reveal>
          </div>

          <div className="space-y-8">
            <Reveal>
              <Panel icon={<ClipboardList className="w-5 h-5 text-gold-700" />} title="Case Requests" action={{ label: 'View all', go: () => router.push('/cases') }} empty="No requests waiting." isEmpty={requests.filter((r) => r.status === 'pending').length === 0}>
                {requests.filter((r) => r.status === 'pending').slice(0, 4).map((r) => (
                  <button key={r.request_id} onClick={() => router.push('/cases')} className="group flex w-full items-center gap-3 rounded-2xl bg-[#f7f3e8] p-4 text-start transition hover:-translate-y-0.5 hover:bg-gold-50 hover:shadow-md">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-400/20 text-gold-700"><Gavel className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-gray-900">{r.case_title || `Case #${r.case_id}`}</span>
                      <span className="block truncate text-xs text-gray-500">From {r.client_name || 'a client'}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-gray-400 transition group-hover:translate-x-1 group-hover:text-gold-700" />
                  </button>
                ))}
              </Panel>
            </Reveal>

            <Reveal>
              <Panel icon={<Calendar className="w-5 h-5 text-gold-700" />} title="Upcoming Appointments" action={{ label: 'View all', go: () => router.push('/appointments') }} empty="No appointments scheduled." isEmpty={appts.length === 0}>
                {appts.slice(0, 4).map((a) => {
                  const d = new Date(a.scheduled_at);
                  const Mode = a.mode_of_comm === 'online_meeting' ? Video : a.mode_of_comm === 'phone' ? PhoneIcon : a.mode_of_comm === 'physical' ? MapPin : MessageSquare;
                  return (
                    <div key={a.appt_id} className="flex items-center gap-3 rounded-2xl bg-[#f7f3e8] p-3">
                      <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[#1c1914] text-white">
                        <span className="text-[10px] font-bold uppercase leading-none text-gold-300">{d.toLocaleDateString(undefined, { month: 'short' })}</span>
                        <span className="text-lg font-black leading-tight">{d.getDate()}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold text-gray-900">{a.client_name || 'Client'}</span>
                        <span className="flex items-center gap-1 text-xs text-gray-500"><Clock className="h-3 w-3" />{d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}<Mode className="ms-2 h-3 w-3" /></span>
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${a.status === 'accepted' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{a.status}</span>
                    </div>
                  );
                })}
              </Panel>
            </Reveal>

            <Reveal>
              <Panel icon={<MessageSquare className="w-5 h-5 text-gold-700" />} title="Recent Messages" action={{ label: 'Open chat', go: () => router.push('/chat') }} empty="No recent messages." isEmpty={messages.length === 0}>
                {messages.map((m) => (
                  <button key={m.id} onClick={() => router.push('/chat/' + m.id)} className="group flex w-full items-center gap-3 rounded-2xl bg-[#f7f3e8] p-3 text-start transition hover:bg-gold-50">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#c29b3a] to-[#8a6a1f] text-sm font-bold text-white">{(m.sender || 'C')[0].toUpperCase()}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate font-bold text-gray-900 group-hover:text-gold-700">{m.sender}</span>
                        <span className="text-[10px] font-bold uppercase text-gray-400">{m.time}</span>
                      </span>
                      <span className="block truncate text-sm text-gray-500">{m.text}</span>
                    </span>
                    {m.isNew && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-gold-500 animate-pulse" />}
                  </button>
                ))}
              </Panel>
            </Reveal>
          </div>
        </div>

        {showEdit && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] shadow-2xl overflow-hidden flex flex-col">

              <div className="px-8 py-6 border-b border-gray-100 flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Profile Settings</h2>
                  <p className="text-sm text-gray-500 mt-0.5">Manage your professional identity on Legal Path</p>
                </div>
                <button onClick={handleDiscard} className="text-gray-400 hover:text-gray-700 transition">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-8">

                <section>
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-5 pb-2 border-b border-gray-100">Identity & Contact</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <FormInput label="Full Name" value={formData.name} onChange={set("name")} icon={<User size={16} />} error={errors.name} />
                    <FormInput label="Email Address" value={formData.email} onChange={set("email")} icon={<Mail size={16} />} error={errors.email} />
                    <FormInput label="Phone Number" value={formData.phone_num} onChange={set("phone_num")} icon={<Phone size={16} />} error={errors.phone_num} />
                    <FormInput label="City" value={formData.city} onChange={set("city")} icon={<MapPin size={16} />} />
                  </div>
                </section>

                <section>
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-5 pb-2 border-b border-gray-100">Professional Credentials</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <FormInput label="Specialization" value={formData.specialization} onChange={set("specialization")} icon={<Scale size={16} />} error={errors.specialization} />
                    <FormInput label="Experience (Years)" value={formData.years_of_experience} onChange={set("years_of_experience")} icon={<Briefcase size={16} />} />
                    <FormInput label="Consultation Fee (Rs)" value={formData.consultation_fee} onChange={set("consultation_fee")} />
                    <FormInput label="Bar Council #" value={formData.bar_council_number} onChange={set("bar_council_number")} />
                    <div className="md:col-span-2">
                      <FormInput label="Office Address" value={formData.office_address} onChange={set("office_address")} />
                    </div>
                    <FormInput label="Languages" value={formData.languages} onChange={set("languages")} />
                    <FormInput label="Law School" value={formData.law_school} onChange={set("law_school")} icon={<Scale size={16} />} />
                    <FormInput label="Graduation Year" value={formData.grad_year} onChange={set("grad_year")} />
                    <FormInput label="Degree Type" value={formData.degree_type} onChange={set("degree_type")} />
                  </div>
                </section>

                <section>
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-5 pb-2 border-b border-gray-100">About You</h3>
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-gray-700">Public Bio</label>
                    <textarea
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1c1914]/30 focus:border-[#1c1914] min-h-[120px] resize-none transition"
                      placeholder="Tell clients about your expertise..."
                      value={formData.bio_data || ""}
                      onChange={(e) => set("bio_data")(e.target.value)}
                    />
                  </div>
                </section>

                {errors.api && (
                  <p className="text-sm text-red-500 bg-red-50 rounded-xl px-4 py-2">{errors.api}</p>
                )}
              </div>

              <div className="px-8 py-6 border-t border-gray-100 flex gap-3">
                <button
                  onClick={handleDiscard}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition"
                >
                  Discard
                </button>
                <button
                  disabled={saving}
                  onClick={handleSave}
                  className="flex-[2] py-2.5 rounded-xl bg-[#1c1914] text-white text-sm font-medium hover:bg-ink-900 transition disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {saving ? <><Loader2 className="animate-spin w-4 h-4" /> Saving...</> : "Save Profile"}
                </button>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
}

function InfoItem({ label, value, isStatus }) {
  return (
    <div className="group">
      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 group-hover:text-gold-700 transition-colors">{label}</p>
      {isStatus ? (
        <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100">
          <CheckCircle2 className="w-3 h-3" /> {value || 'Pending'}
        </span>
      ) : (
        <p className="font-bold text-gray-800 tracking-tight">{value || 'Not Listed'}</p>
      )}
    </div>
  );
}

function StatCard({ label, value, icon, accent, decimals = 0, suffix = '' }) {
  return (
    <div className="animate-fade-up lp-card lp-card-hover group relative overflow-hidden rounded-[1.75rem] p-6">
      <div className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${accent}`} />
      <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${accent} text-white shadow-lg transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110`}>
        {React.cloneElement(icon, { size: 22 })}
      </div>
      <p className="mb-1 text-[10px] font-black uppercase tracking-[0.15em] text-gray-400">{label}</p>
      <h2 className="text-3xl font-black tracking-tight text-gray-900">
        {decimals ? value.toFixed(decimals) : <CountUp end={value} />}
        {suffix && <span className="ms-1 text-xs font-semibold text-gray-400">{suffix}</span>}
      </h2>
    </div>
  );
}

function QuickAction({ icon, title, hint, badge, onGo, delay = 0 }) {
  return (
    <button
      type="button"
      onClick={onGo}
      style={{ animationDelay: `${delay}ms` }}
      className="animate-fade-up group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1c1914] to-[#2b2118] p-5 text-start text-white shadow-lg shadow-black/10 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-[#c29b3a]/25"
    >
      <span className="absolute -end-6 -top-6 h-24 w-24 rounded-full bg-gold-400/15 blur-2xl transition-all duration-500 group-hover:scale-150" />
      <span className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gold-400/20 text-gold-300 ring-1 ring-gold-300/30 transition-transform duration-300 group-hover:scale-110">
        {React.cloneElement(icon, { size: 20 })}
        {badge > 0 && <span className="absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold">{badge}</span>}
      </span>
      <span className="relative mt-4 block text-base font-bold">{title}</span>
      <span className="relative mt-0.5 flex items-center justify-between text-xs text-gold-100/70">
        {hint}
        <ArrowRight className="h-4 w-4 text-gold-300 transition-transform duration-300 group-hover:translate-x-1" />
      </span>
    </button>
  );
}

function Panel({ icon, title, action, children, isEmpty, empty }) {
  return (
    <div className="lp-card rounded-[2rem] p-6 md:p-7">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">{icon} {title}</h2>
        {action && (
          <button onClick={action.go} className="text-xs font-bold text-gold-700 transition hover:text-ink-900">{action.label} →</button>
        )}
      </div>
      <div className="space-y-3">
        {isEmpty ? <p className="rounded-2xl border border-dashed border-gray-200 py-8 text-center text-sm italic text-gray-400">{empty}</p> : children}
      </div>
    </div>
  );
}

const STRENGTH_ITEMS = [
  { key: 'photo', label: 'Add a profile photo' },
  { key: 'bio_data', label: 'Write your professional bio' },
  { key: 'years_of_experience', label: 'Add your years of experience' },
  { key: 'consultation_fee', label: 'Set your consultation fee' },
  { key: 'office_address', label: 'Add your office address' },
  { key: 'languages', label: 'List the languages you speak' },
  { key: 'law_school', label: 'Add your law school' },
  { key: 'city', label: 'Add your city' },
];

function ProfileStrength({ lawyer, hasPhoto, onEdit }) {
  const done = STRENGTH_ITEMS.filter((i) => (i.key === 'photo' ? hasPhoto : !!lawyer?.[i.key]));
  const missing = STRENGTH_ITEMS.filter((i) => !done.includes(i));
  const pct = Math.round((done.length / STRENGTH_ITEMS.length) * 100);
  const R = 46;
  const C = 2 * Math.PI * R;
  return (
    <Reveal>
      <div className="lp-card relative overflow-hidden rounded-[2rem] p-6 md:p-8">
        <div className="absolute -end-10 -top-10 h-40 w-40 rounded-full bg-gold-400/15 blur-3xl" />
        <div className="relative flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative h-32 w-32 shrink-0">
            <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
              <defs>
                <linearGradient id="ps" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#a8812c" />
                  <stop offset="1" stopColor="#ddc476" />
                </linearGradient>
              </defs>
              <circle cx="55" cy="55" r={R} fill="none" stroke="#e8dfc6" strokeWidth="9" />
              <circle cx="55" cy="55" r={R} fill="none" stroke="url(#ps)" strokeWidth="9" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C - (C * pct) / 100} style={{ transition: 'stroke-dashoffset 1.2s ease' }} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-black text-gray-900">{pct}%</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">complete</span>
            </div>
          </div>
          <div className="min-w-0 flex-1 text-center sm:text-start">
            <h2 className="flex items-center justify-center gap-2 text-xl font-bold text-gray-900 sm:justify-start"><Sparkles className="h-5 w-5 text-gold-700" /> Profile Strength</h2>
            <p className="mt-1 text-sm text-gray-500">
              {pct === 100 ? 'Your profile is complete. Clients can see everything they need.' : 'A complete profile gets more client requests. Finish these to stand out:'}
            </p>
            {missing.length > 0 && (
              <ul className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                {missing.slice(0, 5).map((m) => (
                  <li key={m.key} className="rounded-full border border-gold-200 bg-gold-50 px-3 py-1 text-xs font-semibold text-gold-700">{m.label}</li>
                ))}
              </ul>
            )}
            {pct < 100 && (
              <button onClick={onEdit} className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#1c1914] px-5 py-2 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-ink-900">
                <TrendingUp className="h-4 w-4 text-gold-300" /> Improve my profile
              </button>
            )}
          </div>
        </div>
      </div>
    </Reveal>
  );
}

function FormInput({ label, value, onChange, icon, error }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      <div className="relative">
        {icon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
            {icon}
          </div>
        )}
        <input
          className={`w-full border rounded-xl py-2.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1c1914]/30 focus:border-[#1c1914] transition ${icon ? 'pl-9 pr-4' : 'px-4'} ${error ? 'border-red-400' : 'border-gray-200'}`}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
