'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Star, X } from 'lucide-react';

interface CandidateReviewDrawerProps {
  isOpen: boolean;
  companyId?: string;
  companyName?: string;
  onClose: () => void;
  onSubmitted?: () => Promise<void> | void;
}

interface ReviewFormState {
  companyName: string;
  industry: string;
  employmentCount: string;
  location: string;
  jobTitle: string;
  applicationDate: string;
  noOfInterviews: string;
  noOfDays: string;
  hiringPlatform: string;
  otherHiringPlatform: string;
  title: string;
  description: string;
  rating: number;
}

const DEFAULT_FORM: ReviewFormState = {
  companyName: '',
  industry: '',
  employmentCount: '',
  location: '',
  jobTitle: '',
  applicationDate: '',
  noOfInterviews: '0',
  noOfDays: '0',
  hiringPlatform: 'LinkedIn',
  otherHiringPlatform: '',
  title: '',
  description: '',
  rating: 3,
};

const HIRING_PLATFORMS = [
  'LinkedIn',
  'Indeed',
  'Company Site',
  'Glassdoor',
  'Referral',
  'Other',
] as const;

const API_BASE_URL = (process.env.NEXT_PUBLIC_TJAP_API_URL ?? '').trim().replace(/\/+$/, '');

export const CandidateReviewDrawer = ({
  isOpen,
  companyId = '',
  companyName = '',
  onClose,
  onSubmitted,
}: CandidateReviewDrawerProps) => {
  const isNewCompany = companyId.trim().length === 0;
  const [form, setForm] = useState<ReviewFormState>(() => ({
    ...DEFAULT_FORM,
    companyName,
  }));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const updateField = <K extends keyof ReviewFormState>(key: K, value: ReviewFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (isNewCompany && !form.companyName.trim()) {
      setErrorMessage('Company name is required.');
      return;
    }
    if (!form.jobTitle.trim() || !form.title.trim()) {
      setErrorMessage('Job title and review headline are required.');
      return;
    }
    if (form.hiringPlatform === 'Other' && !form.otherHiringPlatform.trim()) {
      setErrorMessage('Please specify the hiring platform.');
      return;
    }

    const noOfInterviews = Number.parseInt(form.noOfInterviews, 10);
    const noOfDays = Number.parseInt(form.noOfDays, 10);
    if (!Number.isInteger(noOfInterviews) || noOfInterviews < 0) {
      setErrorMessage('Number of interviews must be 0 or greater.');
      return;
    }
    if (!Number.isInteger(noOfDays) || noOfDays < 0) {
      setErrorMessage('Number of days must be 0 or greater.');
      return;
    }

    setIsSubmitting(true);

    try {
      let resolvedCompanyId = companyId.trim();

      if (isNewCompany) {
        const companyRes = await fetch(`${API_BASE_URL}/api/v1/companies`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            companyName: form.companyName.trim(),
            industry: form.industry.trim(),
            employmentCount: form.employmentCount.trim(),
            location: form.location.trim(),
          }),
        });
        const companyPayload = (await companyRes.json().catch(() => null)) as {
          data?: { _id?: string };
          message?: string;
        } | null;
        if (!companyRes.ok || !companyPayload?.data?._id) {
          throw new Error(companyPayload?.message ?? 'Unable to create company record.');
        }
        resolvedCompanyId = companyPayload.data._id;
      }

      const reviewRes = await fetch(`${API_BASE_URL}/api/v1/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          company: resolvedCompanyId,
          jobTitle: form.jobTitle.trim(),
          applicationDate: form.applicationDate.trim(),
          noOfInterviews,
          noOfDays,
          hiringPlatform: form.hiringPlatform,
          otherHiringPlatform:
            form.hiringPlatform === 'Other' ? form.otherHiringPlatform.trim() : '',
          title: form.title.trim(),
          description: form.description.trim(),
          rating: form.rating,
        }),
      });

      const reviewPayload = (await reviewRes.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!reviewRes.ok) {
        throw new Error(reviewPayload?.message ?? 'Unable to submit feedback.');
      }

      setStatusMessage(
        'Feedback submitted anonymously and queued for moderation review before going live.',
      );
      setForm({ ...DEFAULT_FORM, companyName });
      if (onSubmitted) {
        await onSubmitted();
      }
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to submit feedback right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="candidate-review-drawer-title"
    >
      <button
        type="button"
        aria-label="Close feedback drawer"
        onClick={() => {
          if (!isSubmitting) onClose();
        }}
        className="fixed inset-0 bg-black/40"
      />

      <div className="relative z-10 flex h-full w-full max-w-[540px] flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E7EBF1] px-6 py-4">
          <h2 id="candidate-review-drawer-title" className="text-xl font-bold text-[#121212]">
            {isNewCompany ? 'Leave hiring feedback' : `Leave feedback: ${companyName}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-[#525252] hover:bg-[#E7EBF1] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            {errorMessage && (
              <div
                role="alert"
                className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
              >
                {errorMessage}
              </div>
            )}
            {statusMessage && (
              <div
                role="status"
                className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
              >
                {statusMessage}
              </div>
            )}

            {isNewCompany && (
              <div className="space-y-4 border-b border-[#E7EBF1] pb-4">
                <div>
                  <label
                    htmlFor="cr-company-name"
                    className="block text-sm font-semibold text-[#121212]"
                  >
                    Company name
                  </label>
                  <input
                    id="cr-company-name"
                    type="text"
                    required
                    value={form.companyName}
                    onChange={(e) => updateField('companyName', e.target.value)}
                    className="mt-1 w-full rounded-[8px] border border-[#D0D9E9] px-3 py-2.5 text-sm text-[#121212] focus:border-[#0D3276] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="cr-industry"
                      className="block text-sm font-semibold text-[#121212]"
                    >
                      Industry (optional)
                    </label>
                    <input
                      id="cr-industry"
                      type="text"
                      value={form.industry}
                      onChange={(e) => updateField('industry', e.target.value)}
                      className="mt-1 w-full rounded-[8px] border border-[#D0D9E9] px-3 py-2.5 text-sm text-[#121212] focus:border-[#0D3276] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cr-location"
                      className="block text-sm font-semibold text-[#121212]"
                    >
                      Location (optional)
                    </label>
                    <input
                      id="cr-location"
                      type="text"
                      value={form.location}
                      onChange={(e) => updateField('location', e.target.value)}
                      className="mt-1 w-full rounded-[8px] border border-[#D0D9E9] px-3 py-2.5 text-sm text-[#121212] focus:border-[#0D3276] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="cr-job-title" className="block text-sm font-semibold text-[#121212]">
                Job title
              </label>
              <input
                id="cr-job-title"
                type="text"
                required
                value={form.jobTitle}
                onChange={(e) => updateField('jobTitle', e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#D0D9E9] px-3 py-2.5 text-sm text-[#121212] focus:border-[#0D3276] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
              />
            </div>

            <div>
              <span className="block text-sm font-semibold text-[#121212]">Rating</span>
              <div className="mt-1.5 flex items-center gap-2" role="group" aria-label="Star rating">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${value} star${value === 1 ? '' : 's'}`}
                    aria-pressed={form.rating === value}
                    onClick={() => updateField('rating', value)}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-md border transition-colors focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none ${
                      value <= form.rating
                        ? 'border-[#0D3276] bg-[#E7EBF1] text-[#0D3276]'
                        : 'border-[#D0D9E9] bg-white text-slate-400'
                    }`}
                  >
                    <Star
                      className={`h-5 w-5 ${value <= form.rating ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="cr-interviews"
                  className="block text-sm font-semibold text-[#121212]"
                >
                  Interviews
                </label>
                <input
                  id="cr-interviews"
                  type="number"
                  min={0}
                  required
                  value={form.noOfInterviews}
                  onChange={(e) => updateField('noOfInterviews', e.target.value)}
                  className="mt-1 w-full rounded-[8px] border border-[#D0D9E9] px-3 py-2.5 text-sm text-[#121212] focus:border-[#0D3276] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cr-days" className="block text-sm font-semibold text-[#121212]">
                  Days in process
                </label>
                <input
                  id="cr-days"
                  type="number"
                  min={0}
                  required
                  value={form.noOfDays}
                  onChange={(e) => updateField('noOfDays', e.target.value)}
                  className="mt-1 w-full rounded-[8px] border border-[#D0D9E9] px-3 py-2.5 text-sm text-[#121212] focus:border-[#0D3276] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cr-platform" className="block text-sm font-semibold text-[#121212]">
                  Hiring platform
                </label>
                <select
                  id="cr-platform"
                  value={form.hiringPlatform}
                  onChange={(e) => updateField('hiringPlatform', e.target.value)}
                  className="mt-1 w-full rounded-[8px] border border-[#D0D9E9] bg-white px-3 py-2.5 text-sm text-[#121212] focus:border-[#0D3276] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                >
                  {HIRING_PLATFORMS.map((platform) => (
                    <option key={platform} value={platform}>
                      {platform}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cr-app-date" className="block text-sm font-semibold text-[#121212]">
                  Application date (optional)
                </label>
                <input
                  id="cr-app-date"
                  type="date"
                  value={form.applicationDate}
                  onChange={(e) => updateField('applicationDate', e.target.value)}
                  className="mt-1 w-full rounded-[8px] border border-[#D0D9E9] px-3 py-2.5 text-sm text-[#121212] focus:border-[#0D3276] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                />
              </div>
            </div>

            {form.hiringPlatform === 'Other' && (
              <div>
                <label
                  htmlFor="cr-other-platform"
                  className="block text-sm font-semibold text-[#121212]"
                >
                  Specify platform
                </label>
                <input
                  id="cr-other-platform"
                  type="text"
                  required
                  value={form.otherHiringPlatform}
                  onChange={(e) => updateField('otherHiringPlatform', e.target.value)}
                  className="mt-1 w-full rounded-[8px] border border-[#D0D9E9] px-3 py-2.5 text-sm text-[#121212] focus:border-[#0D3276] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="cr-title" className="block text-sm font-semibold text-[#121212]">
                Review headline
              </label>
              <input
                id="cr-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#D0D9E9] px-3 py-2.5 text-sm text-[#121212] focus:border-[#0D3276] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cr-description"
                className="block text-sm font-semibold text-[#121212]"
              >
                Details (optional)
              </label>
              <textarea
                id="cr-description"
                rows={4}
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#D0D9E9] px-3 py-2.5 text-sm text-[#121212] focus:border-[#0D3276] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#E7EBF1] bg-white px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[#D0D9E9] bg-white px-5 py-2 text-sm font-semibold text-[#121212] hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-11 items-center justify-center rounded-[8px] bg-[#0D3276] px-5 py-2 text-sm font-semibold text-white hover:bg-[#36558D] focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:outline-none disabled:opacity-50"
            >
              {isSubmitting ? 'Submitting...' : 'Submit feedback'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CandidateReviewDrawer;
