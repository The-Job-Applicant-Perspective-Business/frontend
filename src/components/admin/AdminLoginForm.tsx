'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { getAdminApiBaseUrl, persistAdminSession } from '@/lib/api/adminSession';
import { AdminLoginResponseSchema } from '@/lib/dto/adminPortal';

interface AdminLoginFormProps {
  logoSrc?: string;
}

export const AdminLoginForm = ({ logoSrc = '/logosm.svg' }: AdminLoginFormProps) => {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const apiBaseUrl = getAdminApiBaseUrl();

      const response = await fetch(`${apiBaseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          Accept: 'application/json, text/plain, */*',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: trimmedEmail,
          password,
          role: 'admin',
        }),
      });

      const rawPayload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const errorBody = rawPayload as { message?: string } | null;
        throw new Error(
          errorBody?.message ?? 'Invalid credentials. Please check your email and password.',
        );
      }

      const parsed = AdminLoginResponseSchema.safeParse(rawPayload);
      if (!parsed.success) {
        throw new Error('Unexpected authentication response format from server.');
      }

      persistAdminSession(parsed.data.data.token, parsed.data.data.user);
      router.push('/');
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to sign in right now. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="from-accent-bg/40 via-background to-background relative flex min-h-screen w-full flex-col overflow-hidden bg-gradient-to-b">
      <div
        aria-hidden="true"
        className="bg-primary/5 pointer-events-none absolute top-24 -left-16 h-56 w-56 rotate-12 rounded-3xl blur-2xl md:h-72 md:w-72"
      />
      <div
        aria-hidden="true"
        className="bg-accent-text/5 pointer-events-none absolute right-0 bottom-16 h-64 w-64 -rotate-12 rounded-3xl blur-2xl md:h-80 md:w-80"
      />

      <header className="border-border/60 bg-background/80 relative z-10 w-full border-b backdrop-blur-sm">
        <div className="px-gutter mx-auto flex max-w-7xl items-center justify-between py-5 lg:py-6">
          <Link
            href="/"
            aria-label="The Job Applicant Perspective Admin Home"
            className="focus-visible:ring-focus-ring focus-visible:ring-offset-background rounded-md focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <Image
              src={logoSrc}
              alt="The Job Applicant Perspective Admin"
              width={247}
              height={41}
              priority
              className="h-auto w-[160px] lg:w-[220px]"
            />
          </Link>

          <span className="border-border bg-accent-bg text-accent-text inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold tracking-wide uppercase">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Admin Governance
          </span>
        </div>
      </header>

      <main className="px-gutter relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-center justify-center py-10 md:py-16">
        <div className="border-border bg-background w-full max-w-[520px] rounded-2xl border p-6 shadow-sm sm:p-10 md:p-12">
          <div className="text-center">
            <p className="text-primary text-xs font-bold tracking-widest uppercase">
              Restricted Platform Moderation
            </p>
            <h1 className="text-foreground mt-2 font-extrabold tracking-tight text-[var(--text-fluid-2xl)]">
              Admin Login
            </h1>
            <p className="text-muted-foreground mt-2 text-[var(--text-fluid-sm)]">
              Sign in with your provisioned administrator credentials.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              aria-live="assertive"
              className="mt-6 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-8 flex flex-col gap-5">
            <div className="flex w-full flex-col gap-1.5">
              <label htmlFor="admin-login-email" className="text-foreground text-sm font-semibold">
                Email
                <span className="ml-1 text-red-600" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="admin-login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="admin@thejobapplicantperspective.com"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-primary focus-visible:ring-focus-ring focus-visible:ring-offset-background min-h-12 w-full rounded-md border px-4 py-3 text-base transition-colors focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
              />
            </div>

            <div className="flex w-full flex-col gap-1.5">
              <label
                htmlFor="admin-login-password"
                className="text-foreground text-sm font-semibold"
              >
                Password
                <span className="ml-1 text-red-600" aria-hidden="true">
                  *
                </span>
              </label>
              <div className="relative w-full">
                <input
                  id="admin-login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-primary focus-visible:ring-focus-ring focus-visible:ring-offset-background min-h-12 w-full rounded-md border px-4 py-3 pr-12 text-base transition-colors focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="text-muted-foreground hover:text-primary focus-visible:ring-focus-ring focus-visible:ring-offset-background absolute top-1/2 right-2 inline-flex min-h-10 min-w-10 -translate-y-1/2 items-center justify-center rounded-md p-2 transition-colors focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={isSubmitting}
              className="mt-2 w-full"
            >
              {isSubmitting ? 'Logging in...' : 'Login'}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
};
