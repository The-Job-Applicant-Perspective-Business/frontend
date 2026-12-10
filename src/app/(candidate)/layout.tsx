import Link from 'next/link';
import Script from 'next/script';
import StoryblokProvider from '@/components/storyblok/StoryblokProvider';
import { MainHeader } from '@/components/layout/MainHeader';
import { MainFooter } from '@/components/layout/MainFooter';

interface CandidateLayoutProps {
  children: React.ReactNode;
}

const GA_MEASUREMENT_ID = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-NVSJZNN10E').trim();
const IS_FIXTURE_BUILD = process.env.USE_STORYBLOK_FIXTURES === 'true';

const CandidateLayout = ({ children }: CandidateLayoutProps) => {
  const enableAnalytics = Boolean(GA_MEASUREMENT_ID) && !IS_FIXTURE_BUILD;

  return (
    <>
      {/* WCAG 2.2 SC 2.4.1: Accessible Skip to Content Landmark */}
      <Link
        href="#main-content"
        className="focus:bg-primary focus-visible:ring-focus-ring sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:px-4 focus:py-2 focus:text-white focus:outline-none focus-visible:ring-3"
      >
        Skip to main content
      </Link>

      <StoryblokProvider>
        <div className="flex min-h-screen flex-col">
          <MainHeader />
          {/* Primary Main Landmark - Universal fluid spacing via Tailwind v4 @theme tokens */}
          <main id="main-content" tabIndex={-1} className="w-full flex-grow focus:outline-none">
            {children}
          </main>
          <MainFooter />
        </div>
      </StoryblokProvider>

      {enableAnalytics && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`}
            strategy="afterInteractive"
          />
          <Script id="tjap-ga4-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){window.dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${GA_MEASUREMENT_ID}', { page_path: window.location.pathname });
            `}
          </Script>
        </>
      )}
    </>
  );
};

export default CandidateLayout;
