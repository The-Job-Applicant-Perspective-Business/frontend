import { Suspense } from 'react';
import type { Metadata } from 'next';
import { HrJobApplicationsWorkspace } from '@/components/hr/HrJobApplicationsWorkspace';

export const metadata: Metadata = {
  title: 'Job Applications | HR Portal | The Job Applicant Perspective',
  description: 'Review and respond to incoming job applications.',
  robots: {
    index: false,
    follow: false,
  },
};

const HrJobApplicationsPage = () => {
  return (
    <Suspense
      fallback={
        <main
          id="main-content"
          className="flex min-h-screen w-full items-center justify-center bg-white p-6"
        >
          <p role="status" className="text-base font-semibold text-[#0D3276]">
            Loading job applications...
          </p>
        </main>
      }
    >
      <HrJobApplicationsWorkspace />
    </Suspense>
  );
};

export default HrJobApplicationsPage;
