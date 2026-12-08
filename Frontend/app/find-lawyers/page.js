"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  MapPin,
  Star,
  Briefcase,
  DollarSign,
  ChevronDown,
  Loader2
} from 'lucide-react';
import { searchLawyers } from '@/lib/api';
import { useLanguage } from '@/app/lib/LanguageContext';
import { assetUrl } from '@/lib/assetUrl';

export default function FindLawyersPage() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [filters, setFilters] = useState({
    location: '',
    rating: '',
    feeRange: ''
  });

  const [lawyers, setLawyers] = useState([]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const u = JSON.parse(localStorage.getItem('lawgic_user') || 'null');
        if (u?.role === 'lawyer') { router.replace('/dashboard/lawyer'); return; }
      } catch {}
    }
    fetchLawyers();
  }, [filters]);

  const fetchLawyers = async (query = searchQuery) => {
    setIsLoading(true);
    try {
      const params = {};
      if (query) params.q = query;
      if (filters.location) params.city = filters.location;
      const data = await searchLawyers(params);
      setLawyers(data.map(l => ({
        id: l.lawyer_id,
        name: l.name,
        image: assetUrl(l.profile_image_url),
        specializations: l.specializations && l.specializations.length > 0 ? l.specializations : [l.specialization],
        location: l.city || l.office_address || 'Pakistan',
        experience: l.years_of_experience ? l.years_of_experience + ' ' + t("common.years") : 'N/A',
        rating: l.average_rating || 0,
        reviews: l.review_count || 0,
        fee: l.consultation_fee ? 'PKR ' + l.consultation_fee.toLocaleString() : 'Contact for fee',
        description: l.bio_data || 'Experienced legal professional.',
      })));
    } catch (error) {
      console.error('Failed to fetch lawyers:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e) => {
    setSearchQuery(e.target.value);
    fetchLawyers(e.target.value);
  };

  return (
    <div className="w-full min-h-screen bg-[#f7f3e8] px-6 lg:px-12 py-12">

      <div className="mb-8">
        <h1 className="text-3xl font-medium text-gray-900 mb-2">{t("findLawyers.heading")}</h1>
        <p className="text-gray-600">{t("findLawyers.subtitle")}</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 p-4 mb-8 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-4">

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchLawyers(searchQuery);
            }}
            className="flex-1"
            role="search"
          >
            <div className="group flex items-stretch rounded-full border-2 border-ink-900 bg-white p-[3px] shadow-[0_10px_24px_-14px_rgba(15,13,10,0.7)] focus-within:shadow-[0_14px_30px_-12px_rgba(168,129,44,0.8)] focus-within:border-gold-600 transition-all">
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearch}
                placeholder={t("findLawyers.searchPlaceholder")}
                aria-label={t("findLawyers.searchPlaceholder")}
                className="min-w-0 flex-1 rounded-s-full bg-transparent px-6 py-3 font-mono text-[15px] text-ink-900 placeholder:text-gray-500 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search"
                className="flex w-16 shrink-0 items-center justify-center rounded-e-full bg-ink-900 text-white transition-colors hover:bg-gold-600 hover:text-ink-900"
              >
                <Search className="h-6 w-6 transition-transform duration-300 group-focus-within:scale-110" />
              </button>
            </div>
          </form>

          <div className="flex gap-3 overflow-x-auto pb-2 lg:pb-0">
            <button className="flex items-center gap-2 px-4 py-3 bg-[#f7f3e8] border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 whitespace-nowrap">
              <span>{t("findLawyers.locationFilter")}</span>
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </button>

            <button className="flex items-center gap-2 px-4 py-3 bg-[#f7f3e8] border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 whitespace-nowrap">
              <span>{t("findLawyers.ratingFilter")}</span>
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </button>

            <button className="flex items-center gap-2 px-4 py-3 bg-[#f7f3e8] border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 whitespace-nowrap">
              <span>{t("findLawyers.feeRangeFilter")}</span>
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </button>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <p className="text-gray-600">{t("findLawyers.showing", { count: lawyers.length })}</p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-10 h-10 text-[#1c1914] animate-spin mb-4" />
            <p className="text-gray-500">{t("findLawyers.searching")}</p>
          </div>
        ) : (
          lawyers.map((lawyer) => (
            <div
              key={lawyer.id}
              className="bg-white rounded-2xl border border-gray-200 p-6 hover:shadow-md transition-all duration-300 flex flex-col md:flex-row gap-6"
            >

              <div className="flex-shrink-0">
                {lawyer.image ? (
                  <img
                    src={lawyer.image}
                    alt={lawyer.name}
                    className="w-24 h-24 md:w-32 md:h-32 rounded-2xl object-cover shadow-lg ring-4 ring-gold-100"
                  />
                ) : (
                  <div
                    aria-label={lawyer.name}
                    className="w-24 h-24 md:w-32 md:h-32 rounded-2xl bg-gradient-to-br from-gold-300 via-gold-500 to-gold-700 text-ink-900 flex items-center justify-center text-3xl md:text-4xl font-bold shadow-lg ring-4 ring-gold-100"
                  >
                    {(lawyer.name || "?").split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>

              <div className="flex-1">
                <div className="flex flex-col md:flex-row md:items-start justify-between mb-2">
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-1">{lawyer.name}</h3>
                    <div className="flex flex-wrap gap-2 mb-3">
                      {lawyer.specializations.map((spec, index) => (
                        <span key={index} className="px-3 py-1 bg-gold-50 text-[#1c1914] text-xs font-medium rounded-full">
                          {spec}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 bg-amber-50 px-2 py-1 rounded-lg border border-amber-100 self-start">
                    <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                    <span className="text-sm font-bold text-amber-700">{lawyer.rating}</span>
                    <span className="text-xs text-amber-600">({lawyer.reviews})</span>
                  </div>
                </div>

                <p className="text-gray-600 text-sm mb-6 leading-relaxed">
                  {lawyer.description}
                </p>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 border-t border-gray-100 pt-4 mb-6">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-gray-500 uppercase tracking-wide">{t("findLawyers.experienceLabel")}</span>
                    <div className="flex items-center gap-2 text-gray-900 text-sm font-medium">
                      <Briefcase className="w-4 h-4 text-gray-400" />
                      {lawyer.experience}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-gray-500 uppercase tracking-wide">{t("findLawyers.locationLabel")}</span>
                    <div className="flex items-center gap-2 text-gray-900 text-sm font-medium">
                      <MapPin className="w-4 h-4 text-gray-400" />
                      {lawyer.location}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                    <span className="text-xs text-gray-500 uppercase tracking-wide">{t("findLawyers.feeLabel")}</span>
                    <div className="flex items-center gap-2 text-gray-900 text-sm font-medium">
                      <DollarSign className="w-4 h-4 text-gray-400" />
                      {lawyer.fee}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button onClick={() => { window.location.href = '/lawyers/' + lawyer.id; }} className="w-full md:w-auto px-6 py-2.5 bg-[#1c1914] text-white text-sm font-medium rounded-lg hover:bg-[#0a0806] transition-colors">
                    {t("findLawyers.viewProfile")}
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

    </div>
  );
}
