import { cache } from 'react';
import { unstable_cache } from 'next/cache';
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

export const revalidate = 3600;

type DynamicPageProps = {
  params: Promise<{ slug?: string[] }>;
  searchParams?: Promise<Record<string, unknown>>;
};

interface StoryFetchResult {
  ok: boolean;
  story?: ISbStoryData;
  report?: StoryblokErrorReport | null;
}

const SYSTEM_SLUG_PREFIXES = [
  '.well-known',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml',
  'wp-admin',
  'wp-login',
  'xmlrpc',
  '.env',
  '.git',
  'cgi-bin',
  'phpmyadmin',
  'adminer',
];

const SCANNER_EXTENSION_REGEX =
  /\.(?:php\d?|asp|aspx|jsp|cgi|env|git|sql|bak|old|ini|conf|sh|yml|yaml|zip|tar|gz)$/i;

const isScannerOrSystemPath = (rawPath: string): boolean => {
  const lower = rawPath.toLowerCase();
  if (
    SYSTEM_SLUG_PREFIXES.some((prefix) => lower.startsWith(prefix) || lower.includes('/' + prefix))
  ) {
    return true;
  }
  if (SCANNER_EXTENSION_REGEX.test(lower)) {
    return true;
  }
  return false;
};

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

const BLOG_LIST_COMPONENTS = new Set(['Blog List', 'blog_list', 'Home Content', 'home_content']);
const BLOG_ARTICLE_COMPONENTS = new Set(['Blog Content', 'blog-content', 'blog_article']);

const attachBlogListingArticles = async (
  story: ISbStoryData,
  storyblokApi: ReturnType<typeof getStoryblokApi>,
  version: 'draft' | 'published',
): Promise<ISbStoryData> => {
  const content = (story.content ?? {}) as Record<string, unknown>;
  const componentName = String(content.component ?? '');

  if (!BLOG_LIST_COMPONENTS.has(componentName)) {
    return story;
  }

  if (Array.isArray(content.Articles) && content.Articles.length > 0) {
    return story;
  }

  try {
    const listResponse = await storyblokApi.get('cdn/stories', {
      starts_with: 'blog/',
      is_startpage: false,
      version,
      cv: version === 'draft' ? Date.now() : undefined,
      per_page: 100,
    });

    const rawStories = listResponse?.data?.stories as ISbStoryData[] | undefined;
    if (!Array.isArray(rawStories) || rawStories.length === 0) {
      return story;
    }

    const articles = rawStories
      .filter((item) => {
        const fullSlug = String(item.full_slug ?? '').toLowerCase();
        const itemComponent = String(
          (item.content as Record<string, unknown> | undefined)?.component ?? '',
        );
        if (EXCLUDED_SLUGS.has(fullSlug)) return false;
        if (itemComponent && !BLOG_ARTICLE_COMPONENTS.has(itemComponent)) return false;
        return true;
      })
      .map((item) => {
        const cleanSlug = String(item.slug || item.full_slug || '').replace(/^blog\//i, '');
        return {
          _uid: String(item.uuid ?? item.id ?? cleanSlug),
          id: item.id,
          name: item.name,
          slug: cleanSlug,
          published_at: item.published_at,
          first_published_at: item.first_published_at,
          tag_list: Array.isArray(item.tag_list) ? item.tag_list : [],
          content: item.content,
        };
      })
      .sort((a, b) => {
        const aContent = (a.content ?? {}) as Record<string, unknown>;
        const bContent = (b.content ?? {}) as Record<string, unknown>;
        const aRaw = String(
          aContent.Date || aContent.date || a.published_at || a.first_published_at || '',
        );
        const bRaw = String(
          bContent.Date || bContent.date || b.published_at || b.first_published_at || '',
        );
        const aTs = Date.parse(aRaw);
        const bTs = Date.parse(bRaw);
        return (Number.isNaN(bTs) ? 0 : bTs) - (Number.isNaN(aTs) ? 0 : aTs);
      });

    if (articles.length === 0) {
      return story;
    }

    return {
      ...story,
      content: {
        ...content,
        Articles: articles,
      },
    } as ISbStoryData;
  } catch (err) {
    console.warn('[attachBlogListingArticles] Failed to load blog/ stories:', err);
    return story;
  }
};

const fetchDynamicStoryUncached = async (
  slugSegments: string[],
  isDraft: boolean,
): Promise<StoryFetchResult> => {
  const rawPath = slugSegments.join('/');
  if (isScannerOrSystemPath(rawPath) || EXCLUDED_SLUGS.has(rawPath.toLowerCase())) {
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
            const baseStory = (result.success
              ? result.data
              : response.data.story) as unknown as ISbStoryData;
            const hydratedStory = await attachBlogListingArticles(baseStory, storyblokApi, version);
            return { ok: true, story: hydratedStory };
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
          const baseStory = (sanitized.success
            ? sanitized.data
            : matchedStory) as unknown as ISbStoryData;
          const hydratedStory = await attachBlogListingArticles(baseStory, storyblokApi, version);
          return { ok: true, story: hydratedStory };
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
};

const fetchPublishedStoryCached = unstable_cache(
  async (slugKey: string): Promise<StoryFetchResult> => {
    const slugSegments = slugKey ? slugKey.split('/') : [];
    return fetchDynamicStoryUncached(slugSegments, false);
  },
  ['storyblok-dynamic-story'],
  { revalidate: 3600, tags: ['storyblok'] },
);

const fetchDynamicStory = cache(
  async (slugSegments: string[], isDraft: boolean): Promise<StoryFetchResult> => {
    if (isDraft) {
      return fetchDynamicStoryUncached(slugSegments, true);
    }
    return fetchPublishedStoryCached(slugSegments.join('/'));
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
