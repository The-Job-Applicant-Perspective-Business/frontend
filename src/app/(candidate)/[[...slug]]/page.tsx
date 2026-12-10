import { cache } from 'react';
import type { Metadata } from 'next';
import { draftMode } from 'next/headers';
import { notFound } from 'next/navigation';
import { getStoryblokApi, StoryblokStory } from '@storyblok/react/rsc';
import type { ISbStoryData } from '@storyblok/react';
import { getStoryblokConfigIssue, initStoryblok } from '@/lib/storyblok';
import { safeSanitizeStoryPayload } from '@/lib/dto/sanitizeStoryPayload';
import {
  handleStoryblokError,
  type StoryblokErrorReport,
} from '@/lib/dto/storyblok/storyblokErrorHandler';
import { sanitizeSlugSegments, sanitizeSearchParams } from '@/lib/security/sanitizeParams';

export const dynamic = 'force-dynamic';

type DynamicPageProps = {
  params: Promise<{ slug?: string[] }>;
  searchParams?: Promise<Record<string, unknown>>;
};

interface StoryFetchResult {
  ok: boolean;
  story?: ISbStoryData;
  report?: StoryblokErrorReport | null;
}

const SYSTEM_SLUG_PREFIXES = ['.well-known', 'favicon.ico', 'robots.txt', 'sitemap.xml'];

const EXCLUDED_SLUGS = new Set([
  'michael-smith-who-',
  'deloitte-manpower',
  'blog/deloitte-manpower',
]);

const extractStatus = (error: unknown) => {
  if (!error) return undefined;
  if (typeof error === 'number') return error;

  if (typeof error === 'string') {
    const parsed = parseInt(error, 10);
    return isNaN(parsed) ? undefined : parsed;
  }

  if (typeof error === 'object') {
    const val = error as Record<string, unknown>;
    const resp = val.response as Record<string, unknown> | undefined;
    const rawStatus = val.status ?? val.statusCode ?? resp?.status;

    if (typeof rawStatus === 'number') return rawStatus;
    if (typeof rawStatus === 'string') {
      const parsed = parseInt(rawStatus, 10);
      if (!isNaN(parsed)) return parsed;
    }

    if (typeof val.message === 'string') {
      try {
        const json = JSON.parse(val.message);
        if (json && typeof json === 'object') {
          const obj = json as Record<string, unknown>;
          const s = obj.status ?? obj.statusCode;
          const parsed = typeof s === 'number' ? s : parseInt(String(s), 10);
          if (!isNaN(parsed)) return parsed;
        }
      } catch {
        if (val.message.includes('404')) return 404;
      }
    }
  }

  return undefined;
};

const getCandidateSlugs = (slugSegments: string[]): string[] => {
  if (slugSegments.length === 0) {
    return ['home'];
  }

  if (slugSegments.length === 1) {
    const single = slugSegments[0];
    if (single === 'job-insights') return ['blog-listing', 'blog'];
    if (single === 'who-we-are') return ['about-us'];
    if (single === 'us-govt-financial-support') return ['financial-support'];
    if (single === 'self-care-tools') return ['self-care'];
    return [single, `pages/${single}`];
  }

  const subSlug = slugSegments.slice(1).join('/');
  const rawPath = slugSegments.join('/');

  return Array.from(new Set([subSlug, `blog/${subSlug}`, rawPath, `pages/${rawPath}`]));
};

const fetchDynamicStory = cache(
  async (slugSegments: string[], isDraft: boolean): Promise<StoryFetchResult> => {
    const rawPath = slugSegments.join('/');
    if (
      SYSTEM_SLUG_PREFIXES.some((prefix) => rawPath.startsWith(prefix)) ||
      EXCLUDED_SLUGS.has(rawPath.toLowerCase())
    ) {
      return { ok: false, report: null };
    }

    const context = { operation: 'fetchDynamicStory', slug: rawPath };

    const configIssue = getStoryblokConfigIssue();
    if (configIssue) {
      const report = handleStoryblokError(new Error(configIssue), {
        context,
        category: 'CONFIG',
      });
      return { ok: false, report };
    }

    const candidateSlugs = getCandidateSlugs(slugSegments);
    const versionsToTry = isDraft ? (['draft', 'published'] as const) : (['published'] as const);

    try {
      initStoryblok();
      const storyblokApi = getStoryblokApi();
      let lastError: unknown = null;

      for (const version of versionsToTry) {
        for (const candidate of candidateSlugs) {
          try {
            const response = await storyblokApi.get(`cdn/stories/${candidate}`, {
              version,
              cv: version === 'draft' ? Date.now() : undefined,
              resolve_relations: '',
            });

            if (response?.data?.story) {
              const fullSlug = String(response.data.story.full_slug ?? '').toLowerCase();
              if (EXCLUDED_SLUGS.has(fullSlug)) {
                continue;
              }

              const result = safeSanitizeStoryPayload(response);
              if (!result.success) {
                return { ok: true, story: response.data.story as unknown as ISbStoryData };
              }
              return { ok: true, story: result.data as unknown as ISbStoryData };
            }
          } catch (err) {
            lastError = err;
            const status = extractStatus(err);
            if (status !== 404) {
              throw err;
            }
          }
        }
      }

      const primaryTarget = candidateSlugs[0];
      for (const version of versionsToTry) {
        try {
          const searchResponse = await storyblokApi.get('cdn/stories', {
            by_slugs: `*${primaryTarget}*`,
            version,
            cv: version === 'draft' ? Date.now() : undefined,
            per_page: 5,
          });

          const storiesList = searchResponse?.data?.stories as ISbStoryData[] | undefined;
          const matchedStory = storiesList?.find(
            (s) => !EXCLUDED_SLUGS.has(String(s.full_slug ?? '').toLowerCase()),
          );

          if (matchedStory) {
            const sanitized = safeSanitizeStoryPayload({ data: { story: matchedStory } });
            if (!sanitized.success) {
              return { ok: true, story: matchedStory };
            }
            return { ok: true, story: sanitized.data as unknown as ISbStoryData };
          }
        } catch (searchErr) {
          lastError = searchErr;
        }
      }

      console.error('[fetchDynamicStory] Story not found. Candidates tried:', candidateSlugs);

      const report = handleStoryblokError(lastError ?? new Error(`Story not found: ${rawPath}`), {
        context: { ...context, status: 404 },
        category: 'NOT_FOUND',
      });

      return { ok: false, report };
    } catch (error) {
      const status = extractStatus(error);
      const report = handleStoryblokError(error, {
        context: { ...context, status },
        category: status === 404 ? 'NOT_FOUND' : undefined,
      });

      return { ok: false, report };
    }
  },
);

export const generateMetadata = async ({ params }: DynamicPageProps): Promise<Metadata> => {
  const { slug } = await params;
  const sanitizedSlug = sanitizeSlugSegments(slug);

  if (sanitizedSlug === null) {
    return {
      title: 'Not Found | The Job Applicant Perspective',
      description: 'The requested document contains invalid path parameters.',
    };
  }

  const { isEnabled: isDraft } = await draftMode();
  const result = await fetchDynamicStory(sanitizedSlug, isDraft);

  if (!result.ok || !result.story?.content) {
    return {
      title: 'The Job Applicant Perspective',
      description: 'Documenting the applicant timeline and market dynamics.',
    };
  }

  const { story } = result;
  const content = story.content;

  const metaTitle =
    (content.SeoTitle as string) ??
    (content.meta_title as string) ??
    (content.Title as string) ??
    (content.title as string) ??
    story.name ??
    'The Job Applicant Perspective';

  const metaDescription =
    (content.SeoDescription as string) ??
    (content.meta_description as string) ??
    (content.Subtitle as string) ??
    (content.subtitle as string) ??
    (content.Description as string) ??
    (content.description as string) ??
    'Documenting the applicant timeline and market dynamics.';

  const seoImageObj = (content.SeoImage ?? content.Image ?? content.image) as
    { filename?: string } | undefined;
  const seoImageUrl =
    typeof seoImageObj === 'object' && seoImageObj !== null ? seoImageObj.filename : undefined;

  return {
    title: metaTitle,
    description: metaDescription,
    openGraph: {
      title: metaTitle,
      description: metaDescription,
      images: seoImageUrl ? [{ url: seoImageUrl }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: metaTitle,
      description: metaDescription,
      images: seoImageUrl ? [seoImageUrl] : undefined,
    },
  };
};

const DynamicPage = async ({ params, searchParams }: DynamicPageProps) => {
  const [resolvedParams, resolvedSearchParams] = await Promise.all([params, searchParams]);

  const sanitizedSlug = sanitizeSlugSegments(resolvedParams.slug);
  if (sanitizedSlug === null) {
    notFound();
  }

  type SearchParamInput = Parameters<typeof sanitizeSearchParams>[0];
  const cleanSearchParams = sanitizeSearchParams(resolvedSearchParams as SearchParamInput);
  void cleanSearchParams;

  const { isEnabled: isDraft } = await draftMode();
  const result = await fetchDynamicStory(sanitizedSlug, isDraft);

  if (!result.ok || !result.story) {
    const { report } = result;
    if (!report || report.category === 'NOT_FOUND') {
      notFound();
    }
    throw new Error(report.safeMessage);
  }

  return (
    <div className="relative flex w-full flex-grow flex-col">
      <StoryblokStory story={result.story} />
    </div>
  );
};

export default DynamicPage;
