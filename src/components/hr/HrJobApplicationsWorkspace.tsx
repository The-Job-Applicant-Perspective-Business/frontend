'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Briefcase,
  CheckCircle2,
  FileText,
  LogOut,
  Menu,
  Search,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { useHrAuth } from './HrAuthProvider';
import { HR_TOKEN_STORAGE_KEY, HR_USER_STORAGE_KEY } from '@/lib/api/hrSession';

interface HrJobOption {
  _id: string;
  jobTitle: string;
  companyName?: string;
  status: string;
  applicationNumber: number;
}

interface HrJobApplication {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  description?: string;
  job: string;
  status: 'pending' | 'approved' | string;
  createdAt: string;
}

const getApiBaseUrl = (): string =>
  (process.env.NEXT_PUBLIC_TJAP_API_URL ?? '').trim().replace(/\/+$/, '');

const formatDate = (isoDate: string): string => {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
};

interface RejectDialogProps {
  application: HrJobApplication;
  isSubmitting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: (rejectReason: string) => void;
}

const RejectApplicationDialog = ({
  application,
  isSubmitting,
  errorMessage,
  onCancel,
  onConfirm,
}: RejectDialogProps) => {
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onCancel]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      setLocalError('A rejection reason is required.');
      return;
    }
    setLocalError(null);
    onConfirm(trimmed);
  };

  const displayError = localError ?? errorMessage;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close rejection dialog"
        disabled={isSubmitting}
        onClick={onCancel}
        className="fixed inset-0 cursor-default bg-black/40"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reject-application-title"
        className="relative z-10 w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E7EBF1] pb-3">
          <h2 id="reject-application-title" className="text-lg font-bold text-[#121212]">
            Reject application
          </h2>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            aria-label="Close rejection dialog"
            className="rounded-lg p-1.5 text-[#434343] hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D3276]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <p className="text-sm text-[#434343]">
            Rejecting{' '}
            <span className="font-bold text-[#121212]">
              {application.firstName} {application.lastName}
            </span>{' '}
            removes this application record and sends the reason below to {application.email}.
          </p>

          {displayError && (
            <div
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
            >
              {displayError}
            </div>
          )}

          <div>
            <label
              htmlFor="hr-reject-reason"
              className="mb-1 block text-sm font-semibold text-[#374151]"
            >
              Rejection reason
            </label>
            <textarea
              id="hr-reject-reason"
              rows={4}
              required
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Provide a brief, clear reason for the applicant."
              className="w-full rounded-lg border border-[#D0D9E9] p-3 text-sm text-[#111827] placeholder:text-[#595959] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0D3276]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onCancel}
              className="rounded-lg border border-[#D0D9E9] bg-white px-4 py-2 text-sm font-semibold text-[#374151] hover:bg-[#F1F5F9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
            >
              {isSubmitting ? 'Rejecting...' : 'Confirm reject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const HrJobApplicationsWorkspace = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, isLoading: isAuthLoading } = useHrAuth();

  const activeStatus: 'pending' | 'approved' =
    searchParams.get('status') === 'approved' ? 'approved' : 'pending';
  const queryJobId = searchParams.get('jobId') ?? '';

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const [jobs, setJobs] = useState<HrJobOption[]>([]);
  const [selectedJobId, setSelectedJobId] = useState(queryJobId);
  const [isJobsLoading, setIsJobsLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [applications, setApplications] = useState<HrJobApplication[]>([]);
  const [isAppsLoading, setIsAppsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<HrJobApplication | null>(null);
  const [rejectError, setRejectError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthLoading) return;
    const storedToken =
      typeof window !== 'undefined' ? window.localStorage.getItem(HR_TOKEN_STORAGE_KEY) : null;
    if (!user && !storedToken) {
      router.replace('/login');
    }
  }, [isAuthLoading, user, router]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 500);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchHrJobs = useCallback(async () => {
    const token =
      typeof window !== 'undefined' ? window.localStorage.getItem(HR_TOKEN_STORAGE_KEY) : null;
    if (!token) return;

    setIsJobsLoading(true);
    try {
      const apiBaseUrl = getApiBaseUrl();
      const url = new URL(`${apiBaseUrl}/api/v1/jobs`, window.location.origin);
      url.searchParams.set('page', '1');
      url.searchParams.set('limit', '100');
      ['active', 'inactive', 'pending', 'rejected'].forEach((st) =>
        url.searchParams.append('status', st),
      );

      const response = await fetch(url.toString(), {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        window.localStorage.removeItem(HR_TOKEN_STORAGE_KEY);
        window.localStorage.removeItem(HR_USER_STORAGE_KEY);
        router.replace('/login');
        return;
      }

      const rawPayload = (await response.json().catch(() => null)) as {
        data?: unknown;
        message?: string;
      } | null;
      if (!response.ok) {
        throw new Error(rawPayload?.message ?? 'Unable to load job postings.');
      }

      const list = Array.isArray(rawPayload?.data) ? (rawPayload.data as HrJobOption[]) : [];
      setJobs(list);
      setSelectedJobId((current) => {
        if (current && list.some((item) => item._id === current)) return current;
        if (queryJobId && list.some((item) => item._id === queryJobId)) return queryJobId;
        return list[0]?._id ?? '';
      });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load job postings.');
      setJobs([]);
    } finally {
      setIsJobsLoading(false);
    }
  }, [queryJobId, router]);

  useEffect(() => {
    void Promise.resolve().then(fetchHrJobs);
  }, [fetchHrJobs]);

  const fetchApplications = useCallback(async () => {
    const token =
      typeof window !== 'undefined' ? window.localStorage.getItem(HR_TOKEN_STORAGE_KEY) : null;
    if (!token || !selectedJobId) {
      setApplications([]);
      setIsAppsLoading(false);
      return;
    }

    setIsAppsLoading(true);
    setErrorMessage(null);

    try {
      const apiBaseUrl = getApiBaseUrl();
      const url = new URL(`${apiBaseUrl}/api/v1/job-applications`, window.location.origin);
      url.searchParams.set('page', '1');
      url.searchParams.set('limit', '50');
      url.searchParams.set('jobId', selectedJobId);
      url.searchParams.set('status', activeStatus);
      if (debouncedSearch) {
        url.searchParams.set('search', debouncedSearch);
      }

      const response = await fetch(url.toString(), {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        window.localStorage.removeItem(HR_TOKEN_STORAGE_KEY);
        window.localStorage.removeItem(HR_USER_STORAGE_KEY);
        router.replace('/login');
        return;
      }

      const rawPayload = (await response.json().catch(() => null)) as {
        data?: unknown;
        message?: string;
      } | null;
      if (!response.ok) {
        throw new Error(rawPayload?.message ?? 'Unable to load job applications.');
      }

      const list = Array.isArray(rawPayload?.data) ? (rawPayload.data as HrJobApplication[]) : [];
      setApplications(list);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load job applications.');
      setApplications([]);
    } finally {
      setIsAppsLoading(false);
    }
  }, [activeStatus, debouncedSearch, router, selectedJobId]);

  useEffect(() => {
    void Promise.resolve().then(fetchApplications);
  }, [fetchApplications]);

  const handleStatusTabChange = (nextStatus: 'pending' | 'approved') => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('status', nextStatus);
    if (selectedJobId) params.set('jobId', selectedJobId);
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleJobSelectionChange = (nextJobId: string) => {
    setSelectedJobId(nextJobId);
    const params = new URLSearchParams(searchParams.toString());
    params.set('status', activeStatus);
    if (nextJobId) {
      params.set('jobId', nextJobId);
    } else {
      params.delete('jobId');
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleApprove = async (application: HrJobApplication) => {
    const token =
      typeof window !== 'undefined' ? window.localStorage.getItem(HR_TOKEN_STORAGE_KEY) : null;
    if (!token) return;

    setActionBusyId(application._id);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const apiBaseUrl = getApiBaseUrl();
      const response = await fetch(`${apiBaseUrl}/api/v1/job-applications/${application._id}`, {
        method: 'PATCH',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: 'approve' }),
      });

      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        throw new Error(body?.message ?? 'Unable to approve application.');
      }

      setStatusMessage(
        `Approved application from ${application.firstName} ${application.lastName}.`,
      );
      await fetchApplications();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to approve application.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRejectConfirm = async (rejectReason: string) => {
    if (!rejectTarget) return;
    const token =
      typeof window !== 'undefined' ? window.localStorage.getItem(HR_TOKEN_STORAGE_KEY) : null;
    if (!token) return;

    setActionBusyId(rejectTarget._id);
    setRejectError(null);
    setStatusMessage(null);

    try {
      const apiBaseUrl = getApiBaseUrl();
      const response = await fetch(`${apiBaseUrl}/api/v1/job-applications/${rejectTarget._id}`, {
        method: 'PATCH',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'reject',
          data: { rejectReason },
        }),
      });

      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        throw new Error(body?.message ?? 'Unable to reject application.');
      }

      setStatusMessage(
        `Rejected application from ${rejectTarget.firstName} ${rejectTarget.lastName}.`,
      );
      setRejectTarget(null);
      await fetchHrJobs();
      await fetchApplications();
    } catch (error) {
      setRejectError(error instanceof Error ? error.message : 'Unable to reject application.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleLogout = async () => {
    const token =
      typeof window !== 'undefined' ? window.localStorage.getItem(HR_TOKEN_STORAGE_KEY) : null;
    try {
      if (token) {
        const apiBaseUrl = getApiBaseUrl();
        await fetch(`${apiBaseUrl}/api/v1/auth/logout`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } finally {
      window.localStorage.removeItem(HR_TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(HR_USER_STORAGE_KEY);
      router.replace('/login');
    }
  };

  if (isAuthLoading) {
    return (
      <main
        id="main-content"
        className="flex min-h-screen w-full items-center justify-center bg-[#F8FAFC] p-6"
      >
        <p role="status" className="text-base font-semibold text-[#0D3276]">
          Verifying HR session...
        </p>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-white lg:flex-row">
      {/* Desktop Sidebar */}
      <aside
        aria-label="HR Portal Navigation"
        className="hidden h-screen w-[270px] shrink-0 flex-col border-r border-[#E7EBF1] bg-white shadow-[0_19px_40px_rgba(143,143,143,0.12)] lg:sticky lg:top-0 lg:flex"
      >
        <div className="mt-10 flex w-full justify-center px-6">
          <Link
            href="/"
            className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0D3276]"
          >
            <Image
              src="/logosm.svg"
              alt="The Job Applicant Perspective HR"
              width={180}
              height={32}
              priority
              className="h-auto w-[180px]"
            />
          </Link>
        </div>

        <nav aria-label="Primary Workspace" className="mt-14 flex w-full flex-col items-end gap-3">
          <Link
            href="/"
            className="flex w-[238px] items-center gap-3 rounded-l-lg py-3 pl-5 text-base font-semibold text-[#434343] transition-colors hover:bg-[#F1F5F9] hover:text-[#0D3276] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D3276]"
          >
            <Briefcase className="h-5 w-5" aria-hidden="true" />
            <span>My postings</span>
          </Link>

          <Link
            href="/job-applications"
            aria-current="page"
            className="flex w-[238px] items-center gap-3 rounded-l-lg bg-[#0D3276] py-3 pl-5 text-base font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D3276]"
          >
            <FileText className="h-5 w-5" aria-hidden="true" />
            <span>Job applications</span>
          </Link>
        </nav>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="HR Navigation Menu"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 cursor-default bg-black/40"
          />
          <div className="relative z-10 flex h-full w-72 flex-col bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <Image
                src="/logosm.svg"
                alt="The Job Applicant Perspective HR"
                width={168}
                height={30}
                className="h-auto w-[168px]"
              />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-2 text-[#434343] hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D3276]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile Workspace" className="mt-8 flex flex-col gap-2">
              <Link
                href="/"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-3 rounded-lg px-4 py-3 text-base font-semibold text-[#434343] hover:bg-[#F1F5F9]"
              >
                <Briefcase className="h-5 w-5" aria-hidden="true" />
                <span>My postings</span>
              </Link>
              <Link
                href="/job-applications"
                aria-current="page"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-3 rounded-lg bg-[#0D3276] px-4 py-3 text-base font-semibold text-white"
              >
                <FileText className="h-5 w-5" aria-hidden="true" />
                <span>Job applications</span>
              </Link>
            </nav>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="mt-auto flex items-center gap-3 rounded-lg border border-[#D0D9E9] px-4 py-3 text-base font-semibold text-[#B91C1C] hover:bg-red-50"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex w-full min-w-0 flex-col px-4 md:px-8">
        <header className="flex items-center justify-between py-6 lg:hidden">
          <p className="text-xl font-bold text-[#121212]">Job applications</p>
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileNavOpen}
            className="rounded-lg border border-[#D0D9E9] p-2.5 text-[#0D3276] hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D3276]"
          >
            <Menu className="h-6 w-6" aria-hidden="true" />
          </button>
        </header>

        <header className="mt-7 hidden w-full items-center justify-between border-b border-[#E7EBF1] pb-4 lg:flex">
          <h1 className="text-2xl font-bold text-[#121212]">Job applications</h1>

          <div className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-base font-bold text-[#374151] hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D3276]"
            >
              <User className="h-4 w-4 text-[#0D3276]" aria-hidden="true" />
              <span>{user?.name ?? 'HR Account'}</span>
            </button>

            {userMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 z-30 mt-2 w-48 rounded-lg border border-[#D0D9E9] bg-white py-1.5 shadow-lg"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleLogout()}
                  className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm font-semibold text-[#B91C1C] hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="w-full flex-grow border-t border-[#E7EBF1] pt-4 focus:outline-none md:mt-5 md:border-t-0 md:pt-0"
        >
          <h1 className="sr-only lg:hidden">Job applications</h1>

          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div
              role="tablist"
              aria-label="Application status"
              className="inline-flex w-full max-w-[356px] items-center rounded-md bg-[#F8FAFC] p-1"
            >
              <button
                type="button"
                role="tab"
                id="tab-app-pending"
                aria-selected={activeStatus === 'pending'}
                aria-controls="panel-applications"
                onClick={() => handleStatusTabChange('pending')}
                className={`w-1/2 rounded-[5px] px-4 py-2 text-base font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D3276] ${
                  activeStatus === 'pending'
                    ? 'bg-[#E7EBF1] text-[#0D3276] shadow-sm'
                    : 'text-[#595959] hover:text-[#111827]'
                }`}
              >
                Pending
              </button>

              <button
                type="button"
                role="tab"
                id="tab-app-approved"
                aria-selected={activeStatus === 'approved'}
                aria-controls="panel-applications"
                onClick={() => handleStatusTabChange('approved')}
                className={`w-1/2 rounded-[5px] px-4 py-2 text-base font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D3276] ${
                  activeStatus === 'approved'
                    ? 'bg-[#E7EBF1] text-[#0D3276] shadow-sm'
                    : 'text-[#595959] hover:text-[#111827]'
                }`}
              >
                Approved
              </button>
            </div>

            <div className="flex w-full flex-col gap-3 sm:flex-row md:w-auto">
              <div className="flex min-w-[240px] flex-col gap-1">
                <label
                  htmlFor="hr-application-job-select"
                  className="text-xs font-semibold text-[#374151]"
                >
                  Job posting
                </label>
                <select
                  id="hr-application-job-select"
                  value={selectedJobId}
                  disabled={isJobsLoading || jobs.length === 0}
                  onChange={(event) => handleJobSelectionChange(event.target.value)}
                  className="h-11 rounded-lg border border-[#D0D9E9] bg-white px-3 text-sm text-[#111827] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0D3276]"
                >
                  {jobs.length === 0 ? (
                    <option value="">No job postings found</option>
                  ) : (
                    jobs.map((job) => (
                      <option key={job._id} value={job._id}>
                        {job.jobTitle} ({job.applicationNumber})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="hr-applications-search"
                  className="text-xs font-semibold text-[#374151]"
                >
                  Search applicants
                </label>
                <div className="flex h-11 w-full items-center gap-2 rounded-lg border border-[#D0D9E9] bg-white px-3 focus-within:border-[#0D3276] sm:w-60">
                  <Search className="h-4 w-4 shrink-0 text-[#595959]" aria-hidden="true" />
                  <input
                    id="hr-applications-search"
                    type="search"
                    placeholder="Name, email, note"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    className="w-full bg-transparent text-sm text-[#111827] placeholder:text-[#595959] focus:outline-none"
                  />
                  {searchInput.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        setDebouncedSearch('');
                      }}
                      aria-label="Clear search query"
                      className="rounded p-1 text-[#595959] hover:text-[#111827]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div
            id="panel-applications"
            role="tabpanel"
            aria-labelledby={activeStatus === 'pending' ? 'tab-app-pending' : 'tab-app-approved'}
            className="mt-5 pb-10"
          >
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

            {isJobsLoading || isAppsLoading ? (
              <div role="status" className="space-y-3">
                <div className="h-28 w-full animate-pulse rounded-xl bg-[#F1F5F9]" />
                <div className="h-28 w-full animate-pulse rounded-xl bg-[#F1F5F9]" />
                <span className="sr-only">Loading job applications...</span>
              </div>
            ) : !selectedJobId ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-[#D0D9E9] p-8 text-center">
                <h2 className="text-lg font-bold text-[#0D3276]">No job postings yet</h2>
                <p className="mt-1 text-sm text-[#595959]">
                  Post a job from My postings to review incoming applications.
                </p>
                <Link
                  href="/"
                  className="mt-4 rounded-lg bg-[#0D3276] px-4 py-2 text-sm font-semibold text-white hover:bg-[#081F48]"
                >
                  Go to My postings
                </Link>
              </div>
            ) : applications.length > 0 ? (
              <ul className="space-y-3">
                {applications.map((app) => {
                  const isBusy = actionBusyId === app._id;
                  return (
                    <li
                      key={app._id}
                      className="rounded-xl border-2 border-[#E7EBF1] bg-white p-5 shadow-[0_8px_35px_rgba(0,0,0,0.04)]"
                    >
                      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-bold text-[#121212]">
                              {app.firstName} {app.lastName}
                            </h2>
                            <span
                              className={`inline-block rounded-md border px-2 py-0.5 text-xs font-bold ${
                                app.status === 'approved'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                  : 'border-amber-300 bg-amber-50 text-amber-900'
                              }`}
                            >
                              {app.status === 'approved' ? 'Approved' : 'Pending'}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-medium text-[#0D3276]">{app.email}</p>
                          <p className="mt-1 text-xs font-medium text-[#595959]">
                            Applied {formatDate(app.createdAt)}
                          </p>
                          {app.description && (
                            <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap text-[#434343]">
                              {app.description}
                            </p>
                          )}
                        </div>

                        {app.status === 'pending' && (
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleApprove(app)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D3276] px-4 py-2 text-sm font-semibold text-white hover:bg-[#081F48] disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              <span>{isBusy ? 'Working...' : 'Approve'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectError(null);
                                setRejectTarget(app);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-900 hover:bg-red-50 disabled:opacity-60"
                            >
                              <XCircle className="h-4 w-4" aria-hidden="true" />
                              <span>Reject</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-[#D0D9E9] p-8 text-center">
                <h2 className="text-lg font-bold text-[#0D3276]">No applications found</h2>
                <p className="mt-1 text-sm text-[#595959]">
                  {debouncedSearch
                    ? 'No applications match your search query.'
                    : `No ${activeStatus} applications for this job posting yet.`}
                </p>
              </div>
            )}
          </div>
        </main>
      </div>

      {rejectTarget && (
        <RejectApplicationDialog
          key={rejectTarget._id}
          application={rejectTarget}
          isSubmitting={actionBusyId === rejectTarget._id}
          errorMessage={rejectError}
          onCancel={() => {
            setRejectTarget(null);
            setRejectError(null);
          }}
          onConfirm={(reason) => void handleRejectConfirm(reason)}
        />
      )}
    </div>
  );
};
