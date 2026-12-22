'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Trash2, Users, X } from 'lucide-react';
import { HR_TOKEN_STORAGE_KEY } from '@/lib/api/hrSession';
import type { HrJobPosting } from './HrDashboardWorkspace';

interface HrJobDrawerProps {
  selectedJobId: string;
  selectedJob: HrJobPosting | null;
  onClose: () => void;
  onMutated: () => Promise<void> | void;
}

interface JobFormState {
  jobTitle: string;
  jobType: 'full-time' | 'part-time' | 'internship' | 'contract' | 'seasonal';
  workPlaceType: 'remote' | 'onsite' | 'hybrid';
  jobLocation: string;
  jobSalaryFrom: string;
  jobSalaryTo: string;
  jobDescription: string;
}

const DEFAULT_FORM_STATE: JobFormState = {
  jobTitle: '',
  jobType: 'full-time',
  workPlaceType: 'remote',
  jobLocation: '',
  jobSalaryFrom: '',
  jobSalaryTo: '',
  jobDescription: '',
};

const getApiBaseUrl = (): string =>
  (process.env.NEXT_PUBLIC_TJAP_API_URL ?? '').trim().replace(/\/+$/, '');

const encodeUtf8Base64 = (value: string): string => {
  if (!value) return '';
  try {
    const bytes = new TextEncoder().encode(value);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return window.btoa(binary);
  } catch {
    return value;
  }
};

const decodeUtf8Base64 = (value?: string): string => {
  if (!value) return '';
  const trimmed = value.trim();
  const looksBase64 = /^[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length % 4 === 0;
  if (!looksBase64) return value;
  try {
    const binary = window.atob(trimmed);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return value;
  }
};

const formatCurrency = (amount: number): string => {
  if (!Number.isFinite(amount)) return '$0';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatLabel = (raw: string): string =>
  raw.replace(/-/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());

const toFormState = (job: HrJobPosting): JobFormState => ({
  jobTitle: job.jobTitle ?? '',
  jobType: (['full-time', 'part-time', 'internship', 'contract', 'seasonal'].includes(job.jobType)
    ? job.jobType
    : 'full-time') as JobFormState['jobType'],
  workPlaceType: (['remote', 'onsite', 'hybrid'].includes(job.workPlaceType)
    ? job.workPlaceType
    : 'remote') as JobFormState['workPlaceType'],
  jobLocation: job.jobLocation ?? '',
  jobSalaryFrom: Number.isFinite(job.jobSalaryFrom) ? String(job.jobSalaryFrom) : '',
  jobSalaryTo: Number.isFinite(job.jobSalaryTo) ? String(job.jobSalaryTo) : '',
  jobDescription: decodeUtf8Base64(job.jobDescription),
});

export const HrJobDrawer = ({
  selectedJobId,
  selectedJob,
  onClose,
  onMutated,
}: HrJobDrawerProps) => {
  const isOpen = selectedJobId.length > 0;
  const isCreate = selectedJobId === 'new';

  const [mode, setMode] = useState<'create' | 'detail' | 'edit'>(() =>
    isCreate ? 'create' : 'detail',
  );
  const [form, setForm] = useState<JobFormState>(() =>
    !isCreate && selectedJob ? toFormState(selectedJob) : DEFAULT_FORM_STATE,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [locationOptions, setLocationOptions] = useState<string[]>([]);

  useEffect(() => {
    const query = form.jobLocation.trim();
    if (form.workPlaceType !== 'onsite' || query.length < 2) {
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const apiBaseUrl = (process.env.NEXT_PUBLIC_TJAP_API_URL ?? '').trim().replace(/\/+$/, '');
        const url = new URL(`${apiBaseUrl}/api/v1/location/search`, window.location.origin);
        url.searchParams.set('country', 'United States(US)');
        url.searchParams.set('select', 'city');
        url.searchParams.set('page', '1');
        url.searchParams.set('limit', '200');
        url.searchParams.set('search', query);

        const response = await fetch(url.toString(), {
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) return;
        const payload = (await response.json().catch(() => null)) as {
          data?: string[];
        } | null;
        if (Array.isArray(payload?.data)) {
          setLocationOptions(payload.data);
        }
      } catch {
        // Non-blocking location suggestions
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [form.workPlaceType, form.jobLocation]);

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

  const getToken = (): string | null =>
    typeof window !== 'undefined' ? window.localStorage.getItem(HR_TOKEN_STORAGE_KEY) : null;

  const buildValidatedPayload = (): Record<string, unknown> | null => {
    const title = form.jobTitle.trim();
    const salaryFrom = Number(form.jobSalaryFrom);
    const salaryTo = Number(form.jobSalaryTo);
    const location = form.jobLocation.trim();

    if (!title) {
      setErrorMessage('Job title is required.');
      return null;
    }
    if (
      !Number.isFinite(salaryFrom) ||
      !Number.isFinite(salaryTo) ||
      salaryFrom < 0 ||
      salaryTo < 0
    ) {
      setErrorMessage('Enter valid non-negative numbers for both salary bounds.');
      return null;
    }
    if (salaryFrom > salaryTo) {
      setErrorMessage('Minimum salary cannot exceed maximum salary.');
      return null;
    }
    if (form.workPlaceType === 'onsite' && !location) {
      setErrorMessage('Job location is required for onsite positions.');
      return null;
    }

    const payload: Record<string, unknown> = {
      jobTitle: title,
      jobType: form.jobType,
      workPlaceType: form.workPlaceType,
      jobDescription: encodeUtf8Base64(form.jobDescription.trim()),
      jobSalaryFrom: salaryFrom,
      jobSalaryTo: salaryTo,
    };

    // Joi.forbidden() when workPlaceType !== 'onsite'
    if (form.workPlaceType === 'onsite') {
      payload.jobLocation = location;
    }

    return payload;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const payload = buildValidatedPayload();
    if (!payload) return;

    const token = getToken();
    if (!token) {
      setErrorMessage('Session expired. Please sign in again.');
      return;
    }

    setIsSubmitting(true);
    try {
      const apiBaseUrl = getApiBaseUrl();
      const url = isCreate
        ? `${apiBaseUrl}/api/v1/jobs`
        : `${apiBaseUrl}/api/v1/jobs/${selectedJobId}`;
      const method = isCreate ? 'POST' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        throw new Error(body?.message ?? 'Unable to save job posting.');
      }

      await onMutated();
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to save job posting.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJobAction = async (action: 'set-active' | 'set-inactive' | 're-apply') => {
    const token = getToken();
    if (!token || !selectedJob) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const apiBaseUrl = getApiBaseUrl();
      const response = await fetch(`${apiBaseUrl}/api/v1/jobs/${selectedJob._id}`, {
        method: 'PATCH',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action }),
      });

      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        throw new Error(body?.message ?? 'Unable to update job status.');
      }

      setStatusMessage(`Job status updated (${action}).`);
      await onMutated();
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to update job status.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    const token = getToken();
    if (!token || !selectedJob) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const apiBaseUrl = getApiBaseUrl();
      const response = await fetch(`${apiBaseUrl}/api/v1/jobs/${selectedJob._id}`, {
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        throw new Error(body?.message ?? 'Unable to delete job posting.');
      }

      await onMutated();
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to delete job posting.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const drawerTitle =
    mode === 'create'
      ? 'Post a new job'
      : mode === 'edit'
        ? 'Edit job posting'
        : (selectedJob?.jobTitle ?? 'Job posting details');

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close job drawer"
        disabled={isSubmitting}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/40"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hr-job-drawer-title"
        className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E7EBF1] px-6 py-4">
          <h2 id="hr-job-drawer-title" className="text-xl font-bold text-[#121212]">
            {drawerTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close job drawer"
            className="rounded-lg p-2 text-[#434343] hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D3276]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
            >
              {errorMessage}
            </div>
          )}
          {statusMessage && (
            <div
              role="status"
              className="mb-4 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
            >
              {statusMessage}
            </div>
          )}

          {mode === 'detail' && selectedJob ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-block rounded-md border border-[#D0D9E9] bg-[#F8FAFC] px-2.5 py-1 text-xs font-bold text-[#0D3276]">
                  {selectedJob.status === 'pending'
                    ? 'Under Review'
                    : formatLabel(selectedJob.status)}
                </span>
                <p className="flex items-center gap-1.5 text-sm font-bold text-[#0D3276]">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {selectedJob.applicationNumber}{' '}
                    {selectedJob.applicationNumber === 1 ? 'Applicant' : 'Applicants'}
                  </span>
                </p>
              </div>

              {selectedJob.status === 'rejected' && selectedJob.rejectionMessage && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                  <p className="font-bold">Rejection reason</p>
                  <p className="mt-1">{selectedJob.rejectionMessage}</p>
                </div>
              )}

              <dl className="grid grid-cols-1 gap-4 rounded-xl border border-[#E7EBF1] bg-[#F8FAFC] p-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-[#595959]">Salary Range</dt>
                  <dd className="text-base font-bold text-[#121212]">
                    {formatCurrency(selectedJob.jobSalaryFrom)} -{' '}
                    {formatCurrency(selectedJob.jobSalaryTo)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[#595959]">Job Type</dt>
                  <dd className="text-base font-bold text-[#121212]">
                    {formatLabel(selectedJob.jobType)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[#595959]">Workplace</dt>
                  <dd className="text-base font-bold text-[#121212]">
                    {formatLabel(selectedJob.workPlaceType)}
                  </dd>
                </div>
                {selectedJob.workPlaceType === 'onsite' && selectedJob.jobLocation && (
                  <div>
                    <dt className="text-xs font-medium text-[#595959]">Location</dt>
                    <dd className="text-base font-bold text-[#121212]">
                      {selectedJob.jobLocation}
                    </dd>
                  </div>
                )}
              </dl>

              <div>
                <h3 className="text-sm font-bold text-[#374151]">Description</h3>
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-[#434343]">
                  {decodeUtf8Base64(selectedJob.jobDescription) || 'No description provided.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[#E7EBF1] pt-4">
                {selectedJob.status === 'active' && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleJobAction('set-inactive')}
                    className="rounded-lg border border-[#595959] bg-white px-4 py-2 text-sm font-semibold text-[#374151] hover:bg-[#F1F5F9]"
                  >
                    Mark inactive
                  </button>
                )}
                {selectedJob.status === 'inactive' && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleJobAction('set-active')}
                    className="rounded-lg bg-[#0D3276] px-4 py-2 text-sm font-semibold text-white hover:bg-[#081F48]"
                  >
                    Mark active
                  </button>
                )}
                {selectedJob.status === 'rejected' && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleJobAction('re-apply')}
                    className="rounded-lg bg-[#0D3276] px-4 py-2 text-sm font-semibold text-white hover:bg-[#081F48]"
                  >
                    Re-submit for review
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form id="hr-job-form" onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="hr-job-title"
                  className="mb-1 block text-sm font-semibold text-[#374151]"
                >
                  Job title
                </label>
                <input
                  id="hr-job-title"
                  type="text"
                  required
                  value={form.jobTitle}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, jobTitle: event.target.value }))
                  }
                  className="h-11 w-full rounded-lg border border-[#D0D9E9] px-3 text-sm text-[#111827] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0D3276]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="hr-job-type"
                    className="mb-1 block text-sm font-semibold text-[#374151]"
                  >
                    Job type
                  </label>
                  <select
                    id="hr-job-type"
                    value={form.jobType}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        jobType: event.target.value as JobFormState['jobType'],
                      }))
                    }
                    className="h-11 w-full rounded-lg border border-[#D0D9E9] bg-white px-3 text-sm text-[#111827]"
                  >
                    <option value="full-time">Full time</option>
                    <option value="part-time">Part time</option>
                    <option value="internship">Internship</option>
                    <option value="contract">Contract</option>
                    <option value="seasonal">Seasonal</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="hr-workplace-type"
                    className="mb-1 block text-sm font-semibold text-[#374151]"
                  >
                    Workplace type
                  </label>
                  <select
                    id="hr-workplace-type"
                    value={form.workPlaceType}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        workPlaceType: event.target.value as JobFormState['workPlaceType'],
                        jobLocation: event.target.value === 'onsite' ? prev.jobLocation : '',
                      }))
                    }
                    className="h-11 w-full rounded-lg border border-[#D0D9E9] bg-white px-3 text-sm text-[#111827]"
                  >
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">Onsite</option>
                  </select>
                </div>
              </div>

              {form.workPlaceType === 'onsite' && (
                <div>
                  <label
                    htmlFor="hr-job-location"
                    className="mb-1 block text-sm font-semibold text-[#374151]"
                  >
                    Onsite location
                  </label>
                  <input
                    id="hr-job-location"
                    type="text"
                    list="hr-location-options"
                    required
                    placeholder="Start typing city (e.g. Midland, Michigan)"
                    value={form.jobLocation}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, jobLocation: event.target.value }))
                    }
                    className="h-11 w-full rounded-lg border border-[#D0D9E9] px-3 text-sm text-[#111827] placeholder:text-[#595959]"
                  />
                  <datalist id="hr-location-options">
                    {locationOptions.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="hr-salary-from"
                    className="mb-1 block text-sm font-semibold text-[#374151]"
                  >
                    Salary from (USD)
                  </label>
                  <input
                    id="hr-salary-from"
                    type="number"
                    min={0}
                    required
                    value={form.jobSalaryFrom}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, jobSalaryFrom: event.target.value }))
                    }
                    className="h-11 w-full rounded-lg border border-[#D0D9E9] px-3 text-sm text-[#111827]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="hr-salary-to"
                    className="mb-1 block text-sm font-semibold text-[#374151]"
                  >
                    Salary to (USD)
                  </label>
                  <input
                    id="hr-salary-to"
                    type="number"
                    min={0}
                    required
                    value={form.jobSalaryTo}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, jobSalaryTo: event.target.value }))
                    }
                    className="h-11 w-full rounded-lg border border-[#D0D9E9] px-3 text-sm text-[#111827]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="hr-job-description"
                  className="mb-1 block text-sm font-semibold text-[#374151]"
                >
                  Job description
                </label>
                <textarea
                  id="hr-job-description"
                  rows={6}
                  value={form.jobDescription}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, jobDescription: event.target.value }))
                  }
                  className="w-full rounded-lg border border-[#D0D9E9] p-3 text-sm text-[#111827] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0D3276]"
                />
              </div>
            </form>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7EBF1] bg-[#F8FAFC] px-6 py-4">
          {mode === 'detail' && selectedJob ? (
            <>
              <div className="flex items-center gap-2">
                {!confirmDelete ? (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-sm font-semibold text-red-900 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleDelete()}
                    className="rounded-lg bg-red-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-red-800"
                  >
                    Confirm delete
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#D0D9E9] bg-white px-4 py-2 text-sm font-semibold text-[#374151] hover:bg-[#F1F5F9]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => setMode('edit')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D3276] px-4 py-2 text-sm font-semibold text-white hover:bg-[#081F48]"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  <span>Edit</span>
                </button>
              </div>
            </>
          ) : (
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  if (mode === 'edit' && selectedJob) {
                    setForm(toFormState(selectedJob));
                    setMode('detail');
                    setErrorMessage(null);
                  } else {
                    onClose();
                  }
                }}
                className="rounded-lg border border-[#D0D9E9] bg-white px-4 py-2 text-sm font-semibold text-[#374151] hover:bg-[#F1F5F9]"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="hr-job-form"
                disabled={isSubmitting}
                className="rounded-lg bg-[#0D3276] px-5 py-2 text-sm font-semibold text-white hover:bg-[#081F48] disabled:opacity-60"
              >
                {isSubmitting ? 'Saving...' : isCreate ? 'Post job' : 'Save changes'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
