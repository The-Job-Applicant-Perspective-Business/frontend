import type { MetadataRoute } from 'next';
import { getStoryblokApi, initStoryblok, isFixtureMode } from '@/lib/storyblok';

const BASE_URL = 'https://www.thejobapplicantperspective.com';

const STATIC_ROUTES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  priority: number;
}> = [
  { path: '', changeFrequency: 'daily', priority: 1.0 },
  { path: '/who-we-are', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/job-insights', changeFrequency: 'daily', priority: 0.9 },
  { path: '/ai-tools', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/us-govt-financial-support', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/self-care-tools', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/career-fairs', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/privacy-policy', changeFrequency: 'yearly', priority: 0.4 },
];

const EXCLUDED_SLUGS = new Set([
  'home',
  'about-us',
  'blog-listing',
  'blog',
  'ai-tools',
  'financial-support',
  'self-care',
  'career-fairs',
  'privacy-policy',
  'footer',
  'michael-smith-who-',
  'deloitte-manpower',
  'blog/deloitte-manpower',
]);

interface StoryblokListItem {
  slug?: string;
  full_slug?: string;
  published_at?: string;
  updated_at?: string;
}

const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${BASE_URL}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  if (isFixtureMode()) {
    return entries;
  }

  try {
    initStoryblok();
    const storyblokApi = getStoryblokApi();
    const response = await storyblokApi.get('cdn/stories', {
      version: 'published',
      per_page: 100,
    });

    const stories = (response?.data?.stories as StoryblokListItem[] | undefined) ?? [];

    for (const story of stories) {
      const rawSlug = story.full_slug ?? story.slug ?? '';
      const fullSlug = String(rawSlug).replace(/^\/+/, '').replace(/\/+$/, '');
      const normalized = fullSlug.toLowerCase();

      if (!fullSlug) {
        continue;
      }
      if (EXCLUDED_SLUGS.has(normalized)) {
        continue;
      }
      if (normalized.startsWith('pages/')) {
        continue;
      }

      const articleSlug = normalized.startsWith('blog/')
        ? fullSlug.slice('blog/'.length)
        : fullSlug;

      if (!articleSlug) {
        continue;
      }
      if (EXCLUDED_SLUGS.has(articleSlug.toLowerCase())) {
        continue;
      }

      const lastModRaw = story.updated_at ?? story.published_at;
      const lastModified = lastModRaw ? new Date(lastModRaw) : now;

      entries.push({
        url: `${BASE_URL}/job-insights/${articleSlug}`,
        lastModified: Number.isNaN(lastModified.getTime()) ? now : lastModified,
        changeFrequency: 'monthly',
        priority: 0.75,
      });
    }
  } catch (error) {
    console.error('[sitemap] Failed to fetch published Storyblok stories:', error);
  }

  return entries;
};

export default sitemap;
