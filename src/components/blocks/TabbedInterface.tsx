'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Search,
  X,
  SlidersHorizontal,
  Star,
  MapPin,
  Briefcase,
  Building2,
  DollarSign,
} from 'lucide-react';

interface ApiJobLocation {
  country?: string;
  state?: string;
  city?: string;
}

interface ApiJobRecord {
  _id: string;
  jobTitle: string;
  jobType?: string;
  workPlaceType?: string;
  jobDescription?: string;
  jobSalaryFrom?: number;
  jobSalaryTo?: number;
  companyName?: string;
  internalJobLocation?: ApiJobLocation;
  lastActiveDate?: string;
  status?: string;
  createdAt?: string;
}

interface ApiCompanyRecord {
  _id: string;
  companyName: string;
  industry?: string;
  employmentCount?: string;
  location?: string;
  jobTitles?: string[];
  avgRating?: number;
  reviewCount?: number;
  status?: string;
}

interface JobsApiEnvelope {
  success?: boolean;
  data?: ApiJobRecord[];
  total?: number;
}

interface CompaniesApiEnvelope {
  success?: boolean;
  data?: ApiCompanyRecord[];
  total?: number;
}

export interface TabbedInterfaceProps {
  defaultTab?: 'classified' | 'review';
  className?: string;
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_TJAP_API_URL ?? '').trim().replace(/\/+$/, '');

const formatLocation = (loc?: ApiJobLocation): string => {
  if (!loc) return 'United States';
  const parts = [loc.city, loc.state, loc.country].filter((part): part is string =>
    Boolean(part && part.trim()),
  );
  return parts.length > 0 ? parts.join(', ') : 'United States';
};

const formatSalary = (from?: number, to?: number): string | null => {
  const hasFrom = typeof from === 'number' && Number.isFinite(from) && from > 0;
  const hasTo = typeof to === 'number' && Number.isFinite(to) && to > 0;
  if (!hasFrom && !hasTo) return null;
  const suffix = (hasFrom && from! < 500) || (hasTo && to! < 500) ? ' / hr' : ' / yr';
  if (hasFrom && hasTo) {
    return `$${from!.toLocaleString()} - $${to!.toLocaleString()}${suffix}`;
  }
  if (hasFrom) return `From $${from!.toLocaleString()}${suffix}`;
  return `Up to $${to!.toLocaleString()}${suffix}`;
};

const formatLabel = (raw?: string): string | null => {
  if (!raw || !raw.trim()) return null;
  return raw
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('-');
};

const decodeSafeDescription = (raw?: string): string => {
  if (!raw || !raw.trim()) return '';
  try {
    if (typeof window !== 'undefined' && /^[A-Za-z0-9+/=]+$/.test(raw.trim()) && raw.length > 24) {
      const binary = window.atob(raw.trim());
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
      return decoded
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
  } catch {
    // Fall back to plain text stripping
  }
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

export const TabbedInterface = ({
  defaultTab = 'classified',
  className = '',
}: TabbedInterfaceProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const currentTabParam = searchParams.get('tab');
  const activeTab: 'classified' | 'review' =
    currentTabParam === 'review' || currentTabParam === 'classified' ? currentTabParam : defaultTab;

  const [jobSearchQuery, setJobSearchQuery] = useState(searchParams.get('search') || '');
  const [workPlaceFilter, setWorkPlaceFilter] = useState<string>('all');
  const [showJobFilters, setShowJobFilters] = useState(false);
  const [allJobs, setAllJobs] = useState<ApiJobRecord[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string>(searchParams.get('jobId') || '');

  const [companySearchQuery, setCompanySearchQuery] = useState('');
  const [allCompanies, setAllCompanies] = useState<ApiCompanyRecord[]>([]);
  const [companiesLoading, setCompaniesLoading] = useState(true);
  const [companiesError, setCompaniesError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadJobs = async () => {
      setJobsLoading(true);
      setJobsError(null);
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/jobs?limit=200`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const payload = (await res.json()) as JobsApiEnvelope;
        const records = Array.isArray(payload.data)
          ? payload.data.filter((item) => !item.status || item.status === 'active')
          : [];
        if (!cancelled) {
          setAllJobs(records);
          if (records.length > 0) {
            setSelectedJobId((prev) =>
              prev && records.some((r) => r._id === prev) ? prev : records[0]._id,
            );
          }
        }
      } catch {
        if (!cancelled) {
          setJobsError('Unable to load live job listings right now.');
          setAllJobs([]);
        }
      } finally {
        if (!cancelled) {
          setJobsLoading(false);
        }
      }
    };

    const loadCompanies = async () => {
      setCompaniesLoading(true);
      setCompaniesError(null);
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/companies?limit=200`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const payload = (await res.json()) as CompaniesApiEnvelope;
        const records = Array.isArray(payload.data)
          ? payload.data.filter((item) => !item.status || item.status === 'approved')
          : [];
        if (!cancelled) {
          setAllCompanies(records);
        }
      } catch {
        if (!cancelled) {
          setCompaniesError('Unable to load hiring feedback records right now.');
          setAllCompanies([]);
        }
      } finally {
        if (!cancelled) {
          setCompaniesLoading(false);
        }
      }
    };

    void loadJobs();
    void loadCompanies();

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredJobs = useMemo(() => {
    const q = jobSearchQuery.trim().toLowerCase();
    return allJobs.filter((job) => {
      const matchesWorkplace =
        workPlaceFilter === 'all' ||
        (job.workPlaceType || '').toLowerCase() === workPlaceFilter.toLowerCase();
      if (!matchesWorkplace) return false;
      if (!q) return true;
      const title = (job.jobTitle || '').toLowerCase();
      const company = (job.companyName || '').toLowerCase();
      const location = formatLocation(job.internalJobLocation).toLowerCase();
      return title.includes(q) || company.includes(q) || location.includes(q);
    });
  }, [allJobs, jobSearchQuery, workPlaceFilter]);

  const selectedJob = useMemo(() => {
    if (filteredJobs.length === 0) return null;
    return filteredJobs.find((job) => job._id === selectedJobId) || filteredJobs[0];
  }, [filteredJobs, selectedJobId]);

  const filteredCompanies = useMemo(() => {
    const q = companySearchQuery.trim().toLowerCase();
    if (!q) return allCompanies;
    return allCompanies.filter((company) => {
      const name = (company.companyName || '').toLowerCase();
      const industry = (company.industry || '').toLowerCase();
      const location = (company.location || '').toLowerCase();
      const titles = (company.jobTitles || []).join(' ').toLowerCase();
      return name.includes(q) || industry.includes(q) || location.includes(q) || titles.includes(q);
    });
  }, [allCompanies, companySearchQuery]);

  const handleTabChange = (tab: 'classified' | 'review') => {
    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', tab);
      if (!params.has('jobId')) {
        params.set('jobId', selectedJob?._id || '');
      }
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  const handleSelectJob = (jobId: string) => {
    setSelectedJobId(jobId);
    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', 'classified');
      params.set('jobId', jobId);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  const handleClearJobSearch = () => {
    setJobSearchQuery('');
    setWorkPlaceFilter('all');
  };

  return (
    <section aria-label="Job Search and Hiring Feedback" className={`w-full ${className}`.trim()}>
      <div className="relative z-20 mx-auto -mt-[26px] flex w-full flex-col items-center justify-center">
        {/* Tab Selection Header */}
        <div
          role="tablist"
          aria-label="Search Mode Selection"
          className="mx-auto flex items-center justify-center gap-[8px] rounded-[8px] border border-[#9CABC7] bg-white p-[4px] shadow-sm"
        >
          <button
            type="button"
            role="tab"
            id="tab-trigger-classified"
            aria-selected={activeTab === 'classified'}
            aria-controls="tab-content-classified"
            onClick={() => handleTabChange('classified')}
            className={`w-[150px] rounded-[8px] px-[24px] py-[10px] text-[14px] font-bold transition-all focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none lg:w-[200px] lg:text-[17px] ${
              activeTab === 'classified'
                ? 'bg-[#0D3276] text-white shadow-md'
                : 'bg-white text-slate-600 hover:text-slate-900'
            }`}
          >
            Classified
          </button>
          <button
            type="button"
            role="tab"
            id="tab-trigger-review"
            aria-selected={activeTab === 'review'}
            aria-controls="tab-content-review"
            onClick={() => handleTabChange('review')}
            className={`w-[150px] rounded-[8px] px-[24px] py-[10px] text-[14px] font-bold transition-all focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none lg:w-[200px] lg:text-[17px] ${
              activeTab === 'review'
                ? 'bg-[#0D3276] text-white shadow-md'
                : 'bg-white text-slate-600 hover:text-slate-900'
            }`}
          >
            Hiring Feedback
          </button>
        </div>

        {/* Tab Panels */}
        <div className="mt-[32px] mb-[40px] w-full md:mt-[50px] md:mb-[65px]">
          {/* 1. CLASSIFIED TAB CONTENT */}
          {activeTab === 'classified' && (
            <div
              role="tabpanel"
              id="tab-content-classified"
              aria-labelledby="tab-trigger-classified"
              className="flex w-full flex-col gap-[20px] lg:flex-row xl:gap-[48px]"
            >
              {/* Left Column: Search & Results Scroll */}
              <div className="w-full xl:w-[48%]">
                <div className="flex w-full items-center gap-[8px]">
                  <div className="relative flex flex-1 items-center gap-[16px] rounded-[8px] border border-[#D0D9E9] bg-white p-[16px] shadow-[0px_8px_26.4px_0px_rgba(0,0,0,0.05)]">
                    <Search
                      className="h-[18px] w-[18px] shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={jobSearchQuery}
                      onChange={(e) => setJobSearchQuery(e.target.value)}
                      placeholder="Search jobs by title, company, or location..."
                      aria-label="Search classified jobs"
                      className="h-full w-full bg-transparent text-[16px] text-slate-800 placeholder-slate-400 focus:outline-none"
                    />
                    {jobSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setJobSearchQuery('')}
                        aria-label="Clear search query"
                        className="p-1 text-slate-400 hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                      >
                        <X className="h-5 w-5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Toggle workplace filters"
                    aria-expanded={showJobFilters}
                    onClick={() => setShowJobFilters((prev) => !prev)}
                    className={`flex h-[54px] w-[64px] shrink-0 items-center justify-center rounded-[8px] border transition-colors focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none ${
                      showJobFilters || workPlaceFilter !== 'all'
                        ? 'border-[#0D3276] bg-[#E7EBF1] text-[#0D3276]'
                        : 'border-[#D0D9E9] bg-white text-slate-500 shadow-[0px_8px_26.4px_0px_rgba(0,0,0,0.05)] hover:text-slate-700'
                    }`}
                  >
                    <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                {showJobFilters && (
                  <div
                    role="group"
                    aria-label="Workplace type filter"
                    className="mt-3 flex flex-wrap items-center gap-2 rounded-[8px] border border-[#E7EBF1] bg-slate-50 p-3"
                  >
                    {(['all', 'on-site', 'hybrid', 'remote'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setWorkPlaceFilter(mode)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none ${
                          workPlaceFilter === mode
                            ? 'bg-[#0D3276] text-white'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {mode === 'all' ? 'All Workplaces' : mode}
                      </button>
                    ))}
                  </div>
                )}

                {/* Results Container */}
                <div
                  aria-live="polite"
                  className="mt-[16px] min-h-[300px] w-full overflow-y-auto rounded-[8px] border border-[#E7EBF1] bg-slate-50/50 p-3 lg:h-[674px]"
                >
                  {jobsLoading ? (
                    <div className="flex h-full min-h-[250px] flex-col items-center justify-center text-center">
                      <p className="text-base font-semibold text-[#0D3276]">
                        Loading verified job listings...
                      </p>
                    </div>
                  ) : jobsError ? (
                    <div className="flex h-full min-h-[250px] flex-col items-center justify-center text-center">
                      <p className="text-base font-semibold text-red-700">{jobsError}</p>
                    </div>
                  ) : filteredJobs.length > 0 ? (
                    <ul className="m-0 flex list-none flex-col gap-[12px] p-0">
                      {filteredJobs.map((job) => {
                        const isSelected = selectedJob?._id === job._id;
                        const salaryText = formatSalary(job.jobSalaryFrom, job.jobSalaryTo);
                        const workplaceText = formatLabel(job.workPlaceType);
                        const jobTypeText = formatLabel(job.jobType);
                        return (
                          <li key={job._id}>
                            <button
                              type="button"
                              onClick={() => handleSelectJob(job._id)}
                              aria-pressed={isSelected}
                              className={`w-full rounded-[8px] border bg-white p-[16px] text-left shadow-sm transition-all focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none md:p-[20px] ${
                                isSelected
                                  ? 'border-2 border-[#0D3276] bg-[#E7EBF1]/25'
                                  : 'border-[#E7EBF1] hover:border-[#36558D]'
                              }`}
                            >
                              <h3 className="text-lg font-bold text-[#121212]">{job.jobTitle}</h3>
                              <p className="mt-0.5 text-sm font-semibold text-[#0D3276]">
                                {job.companyName || 'Verified Employer'}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#525252]">
                                <span>{formatLocation(job.internalJobLocation)}</span>
                                {salaryText && (
                                  <span>
                                    {'\u2022'} {salaryText}
                                  </span>
                                )}
                                {workplaceText && (
                                  <span>
                                    {'\u2022'} {workplaceText}
                                  </span>
                                )}
                                {jobTypeText && (
                                  <span>
                                    {'\u2022'} {jobTypeText}
                                  </span>
                                )}
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="flex h-full min-h-[250px] flex-col items-center justify-center text-center">
                      <p className="text-lg font-bold text-[#0D3276]">
                        {jobSearchQuery.trim() || workPlaceFilter !== 'all'
                          ? 'No matching jobs found'
                          : '0 jobs found'}
                      </p>
                      {(jobSearchQuery.trim() || workPlaceFilter !== 'all') && (
                        <button
                          type="button"
                          onClick={handleClearJobSearch}
                          className="mt-2 text-sm font-semibold text-[#0D3276] hover:underline focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                        >
                          Clear search and filters
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Selected Job Detail / Candidate Intelligence */}
              <div className="w-full rounded-[8px] border border-[#E7EBF1] bg-white p-6 shadow-sm lg:h-[752px] lg:overflow-y-auto xl:w-[54%]">
                {selectedJob ? (
                  <div className="flex h-full flex-col justify-between">
                    <div>
                      <div className="border-b border-[#E7EBF1] pb-5">
                        <span className="inline-block rounded-full bg-[#E7EBF1] px-3 py-1 text-xs font-bold tracking-wide text-[#0D3276] uppercase">
                          Verified Classified Listing
                        </span>
                        <h2 className="mt-3 text-2xl font-bold text-[#121212] md:text-3xl">
                          {selectedJob.jobTitle}
                        </h2>
                        <p className="mt-1 flex items-center gap-2 text-base font-semibold text-[#36558D]">
                          <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{selectedJob.companyName || 'Verified Employer'}</span>
                        </p>
                      </div>

                      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-[#E7EBF1] bg-slate-50/70 p-3">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#525252] uppercase">
                            <MapPin className="h-3.5 w-3.5 text-[#0D3276]" aria-hidden="true" />
                            <span>Location</span>
                          </p>
                          <p className="mt-1 text-sm font-bold text-[#121212]">
                            {formatLocation(selectedJob.internalJobLocation)}
                          </p>
                        </div>

                        <div className="rounded-lg border border-[#E7EBF1] bg-slate-50/70 p-3">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#525252] uppercase">
                            <DollarSign className="h-3.5 w-3.5 text-[#0D3276]" aria-hidden="true" />
                            <span>Compensation</span>
                          </p>
                          <p className="mt-1 text-sm font-bold text-[#121212]">
                            {formatSalary(selectedJob.jobSalaryFrom, selectedJob.jobSalaryTo) ||
                              'Not disclosed'}
                          </p>
                        </div>

                        <div className="rounded-lg border border-[#E7EBF1] bg-slate-50/70 p-3">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#525252] uppercase">
                            <Briefcase className="h-3.5 w-3.5 text-[#0D3276]" aria-hidden="true" />
                            <span>Schedule &amp; Workplace</span>
                          </p>
                          <p className="mt-1 text-sm font-bold text-[#121212]">
                            {[
                              formatLabel(selectedJob.jobType),
                              formatLabel(selectedJob.workPlaceType),
                            ]
                              .filter(Boolean)
                              .join(' \u2022 ') || 'Standard'}
                          </p>
                        </div>
                      </div>

                      <div className="mt-6">
                        <h3 className="text-base font-bold text-[#121212]">Role Summary</h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#434343]">
                          {decodeSafeDescription(selectedJob.jobDescription) ||
                            'This verified employer posting is active on The Job Applicant Perspective. Select Hiring Feedback to inspect applicant experience reports for this organization.'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-8 border-t border-[#E7EBF1] pt-5">
                      <button
                        type="button"
                        onClick={() => handleTabChange('review')}
                        className="inline-flex min-h-11 items-center justify-center rounded-[8px] bg-[#0D3276] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#36558D] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                      >
                        Explore Company Hiring Feedback
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
                    <div className="flex h-36 w-36 items-center justify-center rounded-full bg-[#E7EBF1] text-[#36558D]">
                      <Search className="h-14 w-14" aria-hidden="true" />
                    </div>
                    <p className="mt-4 text-sm font-bold text-[#525252]">
                      Select a job to view complete candidate intelligence
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. HIRING FEEDBACK TAB CONTENT */}
          {activeTab === 'review' && (
            <div
              role="tabpanel"
              id="tab-content-review"
              aria-labelledby="tab-trigger-review"
              className="flex w-full flex-col"
            >
              <div className="mx-auto flex w-full max-w-4xl items-center gap-[8px]">
                <div className="relative flex flex-1 items-center gap-[16px] rounded-[8px] border border-[#D0D9E9] bg-white p-[16px] shadow-[0px_8px_26.4px_0px_rgba(0,0,0,0.05)]">
                  <Search
                    className="h-[18px] w-[18px] shrink-0 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={companySearchQuery}
                    onChange={(e) => setCompanySearchQuery(e.target.value)}
                    placeholder="Search companies, industries, or job titles..."
                    aria-label="Search company feedback"
                    className="h-full w-full bg-transparent text-[16px] text-slate-800 placeholder-slate-400 focus:outline-none"
                  />
                  {companySearchQuery && (
                    <button
                      type="button"
                      onClick={() => setCompanySearchQuery('')}
                      aria-label="Clear company search"
                      className="p-1 text-slate-400 hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                    >
                      <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div aria-live="polite" className="mt-8">
                {companiesLoading ? (
                  <div className="py-12 text-center">
                    <p className="text-base font-semibold text-[#0D3276]">
                      Loading verified company feedback...
                    </p>
                  </div>
                ) : companiesError ? (
                  <div className="py-12 text-center">
                    <p className="text-base font-semibold text-red-700">{companiesError}</p>
                  </div>
                ) : filteredCompanies.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
                    {filteredCompanies.map((company) => {
                      const rating = typeof company.avgRating === 'number' ? company.avgRating : 0;
                      const count =
                        typeof company.reviewCount === 'number' ? company.reviewCount : 0;
                      return (
                        <Link
                          key={company._id}
                          href={`/reviews/${company._id}?search=${encodeURIComponent(companySearchQuery)}`}
                          className="group block rounded-xl border border-[#E7EBF1] bg-white p-6 shadow-sm transition-all hover:border-[#0D3276] hover:shadow-md focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                        >
                          <div className="flex flex-col-reverse justify-between gap-1 sm:flex-row sm:items-center">
                            <h3 className="text-xl font-bold text-[#121212] transition-colors group-hover:text-[#0D3276]">
                              {company.companyName}
                            </h3>
                            <div className="flex items-center gap-1 text-amber-600">
                              <span className="text-base font-bold text-[#121212]">
                                {rating.toFixed(1)}
                              </span>
                              <Star className="h-5 w-5 fill-current" aria-hidden="true" />
                            </div>
                          </div>
                          <p className="mt-1 text-sm font-semibold text-[#0D3276]">
                            {count} Review{count !== 1 ? 's' : ''} found
                          </p>

                          <div className="mt-6 flex flex-col gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:justify-between">
                            <div>
                              <p className="text-xs font-semibold tracking-wider text-[#525252] uppercase">
                                Location
                              </p>
                              <p className="text-sm font-bold text-[#121212]">
                                {company.location || 'United States'}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs font-semibold tracking-wider text-[#525252] uppercase">
                                Industry
                              </p>
                              <p className="text-sm font-bold text-[#121212]">
                                {company.industry || 'General'}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs font-semibold tracking-wider text-[#525252] uppercase">
                                Company Size
                              </p>
                              <p className="text-sm font-bold text-[#121212]">
                                {company.employmentCount || 'Not listed'}
                              </p>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-12 text-center">
                    <p className="text-lg font-bold text-[#0D3276]">
                      No matching company reviews found
                    </p>
                    {companySearchQuery && (
                      <button
                        type="button"
                        onClick={() => setCompanySearchQuery('')}
                        className="mt-2 text-sm font-semibold text-[#0D3276] hover:underline focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                      >
                        Clear company search
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default TabbedInterface;
