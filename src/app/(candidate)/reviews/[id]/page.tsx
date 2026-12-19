'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { ArrowLeft, Building2, Star } from 'lucide-react';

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
  createdAt?: string;
}

interface Envelope<T> {
  success?: boolean;
  data?: T;
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_TJAP_API_URL ?? '').trim().replace(/\/+$/, '');

const CandidateCompanyReviewsPage = () => {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const companyId = typeof params?.id === 'string' ? params.id : '';
  const searchQuery = searchParams.get('search') ?? '';

  const [company, setCompany] = useState<CompanyDetail | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
            `${API_BASE_URL}/api/v1/reviews?companyId=${encodeURIComponent(companyId)}&status[]=approved&limit=100`,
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

  return (
    <section
      aria-labelledby="company-reviews-heading"
      className="mx-auto w-full max-w-5xl px-4 py-10"
    >
      <div className="mb-6">
        <Link
          href={backHref}
          className="inline-flex min-h-11 items-center gap-2 rounded-[8px] border border-[#9CABC7] bg-white px-4 py-2 text-sm font-semibold text-[#0D3276] hover:bg-[#E7EBF1] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Hiring Feedback</span>
        </Link>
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
          <h1 id="company-reviews-heading" className="text-xl font-bold">
            Company Feedback Unavailable
          </h1>
          <p className="mt-2 text-sm">{error ?? 'Company record not found.'}</p>
        </div>
      ) : (
        <div className="space-y-6">
          <header className="rounded-[8px] border border-[#E7EBF1] bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1
                  id="company-reviews-heading"
                  className="text-2xl font-bold text-[#121212] md:text-3xl"
                >
                  {company.companyName}
                </h1>
                <p className="mt-2 flex flex-wrap items-center gap-3 text-sm font-medium text-[#434343]">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-4 w-4 text-[#0D3276]" aria-hidden="true" />
                    <span>{company.industry || 'General'}</span>
                  </span>
                  <span>{company.location || 'United States'}</span>
                  <span>{company.employmentCount || 'Size not listed'}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5 rounded-[8px] bg-[#E7EBF1] px-3 py-2 text-[#0D3276]">
                <Star className="h-5 w-5 fill-current" aria-hidden="true" />
                <span className="text-base font-bold">
                  {typeof company.avgRating === 'number' ? company.avgRating.toFixed(1) : '0.0'}
                </span>
                <span className="text-xs font-semibold">
                  ({company.reviewCount ?? reviews.length} reviews)
                </span>
              </div>
            </div>
          </header>

          <section aria-label="Applicant reviews" className="space-y-4">
            {reviews.length === 0 ? (
              <p className="rounded-[8px] border border-[#E7EBF1] bg-white p-6 text-sm text-[#434343]">
                No approved applicant reviews are published for this company yet.
              </p>
            ) : (
              reviews.map((review) => (
                <article
                  key={review._id}
                  className="rounded-[8px] border border-[#E7EBF1] bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-[#121212]">
                      {review.title || review.jobTitle || 'Applicant Report'}
                    </h2>
                    {typeof review.rating === 'number' && (
                      <span className="text-sm font-semibold text-[#0D3276]">
                        {review.rating.toFixed(1)} / 5.0
                      </span>
                    )}
                  </div>
                  {review.jobTitle && (
                    <p className="mt-1 text-xs font-semibold text-[#36558D]">{review.jobTitle}</p>
                  )}
                  <p className="mt-3 text-sm leading-relaxed text-[#434343]">
                    {review.description || 'No written narrative provided.'}
                  </p>
                </article>
              ))
            )}
          </section>
        </div>
      )}
    </section>
  );
};

export default CandidateCompanyReviewsPage;
