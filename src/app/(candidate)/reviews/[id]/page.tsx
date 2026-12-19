'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { ArrowLeft, Building2, MapPin, Users, Star, Calendar, Clock, Globe } from 'lucide-react';

import { CandidateReviewDrawer } from '@/components/blocks/CandidateReviewDrawer';

interface CompanyDetail {
  _id: string;
  companyName: string;
  industry?: string;
  employmentCount?: string;
  location?: string;
  avgRating?: number;
  reviewCount?: number;
}

interface ReviewItem {
  _id: string;
  jobTitle?: string;
  rating?: number;
  title?: string;
  description?: string;
  applicationDate?: string;
  noOfInterviews?: number;
  noOfDays?: number;
  hiringPlatform?: string;
  createdAt?: string;
}

interface Envelope<T> {
  success?: boolean;
  data?: T;
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_TJAP_API_URL ?? '').trim().replace(/\/+$/, '');

const formatDate = (raw?: string): string | null => {
  if (!raw || !raw.trim()) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const CandidateCompanyReviewsPage = () => {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const companyId = typeof params?.id === 'string' ? params.id : '';
  const searchQuery = searchParams.get('search') ?? '';

  const [company, setCompany] = useState<CompanyDetail | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFeedbackDrawerOpen, setIsFeedbackDrawerOpen] = useState(false);

  const backHref = useMemo(() => {
    const query = searchQuery ? `&search=${encodeURIComponent(searchQuery)}` : '';
    return `/?tab=review${query}`;
  }, [searchQuery]);

  useEffect(() => {
    let cancelled = false;

    const loadDetail = async () => {
      if (!companyId) {
        setError('Missing company identifier.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const [companyRes, reviewsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/v1/companies/${encodeURIComponent(companyId)}`, {
            headers: { Accept: 'application/json' },
          }),
          fetch(
            `${API_BASE_URL}/api/v1/reviews?companyId=${encodeURIComponent(companyId)}&status[]=active&limit=100`,
            { headers: { Accept: 'application/json' } },
          ),
        ]);

        if (!companyRes.ok) {
          throw new Error(`Company lookup failed (HTTP ${companyRes.status})`);
        }

        const companyPayload = (await companyRes.json()) as Envelope<CompanyDetail>;
        const resolvedCompany =
          companyPayload.data && typeof companyPayload.data === 'object'
            ? companyPayload.data
            : (companyPayload as unknown as CompanyDetail);

        let resolvedReviews: ReviewItem[] = [];
        if (reviewsRes.ok) {
          const reviewsPayload = (await reviewsRes.json()) as Envelope<ReviewItem[]>;
          resolvedReviews = Array.isArray(reviewsPayload.data) ? reviewsPayload.data : [];
        }

        if (!cancelled) {
          setCompany(resolvedCompany);
          setReviews(resolvedReviews);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load company reviews.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadDetail();
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  const totalReviews = company?.reviewCount ?? reviews.length;
  const ratingValue = typeof company?.avgRating === 'number' ? company.avgRating.toFixed(1) : '0.0';

  return (
    <div className="w-full">
      {/* Top Banner matching candidate subpage standard (/job-insights) */}
      <section
        aria-labelledby="company-reviews-heading"
        className="border-border bg-background w-full border-b"
      >
        <div className="mx-auto w-full max-w-7xl px-[5vw] pt-[124px] pb-[48px] md:pb-[64px] lg:pt-[145px]">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <Link
              href={backHref}
              className="inline-flex min-h-11 items-center gap-2 rounded-[8px] border border-[#9CABC7] bg-white px-4 py-2 text-sm font-semibold text-[#0D3276] transition-colors hover:bg-[#E7EBF1] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Hiring Feedback</span>
            </Link>

            {!loading && !error && company && (
              <button
                type="button"
                onClick={() => setIsFeedbackDrawerOpen(true)}
                className="inline-flex min-h-11 items-center justify-center rounded-[8px] bg-[#0D3276] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#36558D] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
              >
                Leave feedback
              </button>
            )}
          </div>

          {loading ? (
            <p role="status" className="text-base font-semibold text-[#0D3276]">
              Loading company hiring feedback...
            </p>
          ) : error || !company ? (
            <div
              role="alert"
              className="rounded-[8px] border border-red-300 bg-red-50 p-6 text-red-900"
            >
              <h1 id="company-reviews-heading" className="font-heading text-2xl font-bold">
                Company Feedback Unavailable
              </h1>
              <p className="mt-2 text-sm">{error ?? 'Company record not found.'}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
              <div className="max-w-2xl">
                <h1
                  id="company-reviews-heading"
                  className="font-heading text-[32px] leading-[42px] font-bold tracking-tight text-[#121212] md:text-[48px] md:leading-[58px]"
                >
                  {company.companyName}
                </h1>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-[#434343]">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-4 w-4 text-[#0D3276]" aria-hidden="true" />
                    <span>{company.industry || 'General'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-[#0D3276]" aria-hidden="true" />
                    <span>{company.location || 'United States'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-[#0D3276]" aria-hidden="true" />
                    <span>{company.employmentCount || 'Size not listed'}</span>
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3 self-start rounded-[12px] border border-[#D0D9E9] bg-[#E7EBF1]/45 px-5 py-4 md:self-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0D3276] text-white">
                  <Star className="h-6 w-6 fill-current" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-2xl leading-tight font-bold text-[#121212]">
                    {ratingValue}
                    <span className="ml-1 text-sm font-semibold text-[#525252]">/ 5.0</span>
                  </p>
                  <p className="text-sm font-semibold text-[#0D3276]">
                    {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Reviews Feed */}
      {!loading && !error && company && (
        <section
          aria-label="Applicant reviews"
          className="mx-auto w-full max-w-7xl px-[5vw] py-[48px] md:py-[64px]"
        >
          {reviews.length === 0 ? (
            <div className="rounded-[12px] border border-[#E7EBF1] bg-white p-8 text-center">
              <p className="text-base font-semibold text-[#434343]">
                No active applicant reviews are published for this company yet.
              </p>
            </div>
          ) : (
            <ul className="m-0 grid list-none grid-cols-1 gap-6 p-0 lg:grid-cols-2">
              {reviews.map((review) => {
                const formattedDate = formatDate(review.applicationDate);
                return (
                  <li key={review._id}>
                    <article className="flex h-full flex-col justify-between rounded-[12px] border border-[#E7EBF1] bg-white p-6 shadow-sm">
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h2 className="text-xl font-bold text-[#121212]">
                              {review.title || review.jobTitle || 'Applicant Report'}
                            </h2>
                            {review.jobTitle && (
                              <p className="mt-1 text-sm font-semibold text-[#36558D]">
                                {review.jobTitle}
                              </p>
                            )}
                          </div>
                          {typeof review.rating === 'number' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#E7EBF1] px-3 py-1 text-sm font-bold text-[#0D3276]">
                              <Star className="h-4 w-4 fill-current" aria-hidden="true" />
                              <span>{review.rating.toFixed(1)}</span>
                            </span>
                          )}
                        </div>

                        <p className="mt-4 text-sm leading-relaxed text-[#434343]">
                          {review.description || 'No written narrative provided.'}
                        </p>
                      </div>

                      {(formattedDate ||
                        typeof review.noOfDays === 'number' ||
                        typeof review.noOfInterviews === 'number' ||
                        review.hiringPlatform) && (
                        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#E7EBF1] pt-4 text-xs font-medium text-[#525252]">
                          {formattedDate && (
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar className="h-3.5 w-3.5 text-[#0D3276]" aria-hidden="true" />
                              <span>Applied {formattedDate}</span>
                            </span>
                          )}
                          {typeof review.noOfDays === 'number' && (
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 text-[#0D3276]" aria-hidden="true" />
                              <span>
                                {review.noOfDays} {review.noOfDays === 1 ? 'day' : 'days'}
                              </span>
                            </span>
                          )}
                          {typeof review.noOfInterviews === 'number' && (
                            <span>
                              {review.noOfInterviews}{' '}
                              {review.noOfInterviews === 1 ? 'interview' : 'interviews'}
                            </span>
                          )}
                          {review.hiringPlatform && (
                            <span className="inline-flex items-center gap-1.5">
                              <Globe className="h-3.5 w-3.5 text-[#0D3276]" aria-hidden="true" />
                              <span>{review.hiringPlatform}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      <CandidateReviewDrawer
        isOpen={isFeedbackDrawerOpen}
        companyId={company?._id ?? ''}
        companyName={company?.companyName ?? ''}
        onClose={() => setIsFeedbackDrawerOpen(false)}
      />
    </div>
  );
};

export default CandidateCompanyReviewsPage;
