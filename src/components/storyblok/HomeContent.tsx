import React from 'react';
import { storyblokEditable, StoryblokComponent } from '@storyblok/react';
import type { SbBlokData } from '@storyblok/react';
import {
  HeroSection,
  TabbedInterface,
  PromoBanner,
  MissionBanner,
  LocalJobsGrid,
  BlogGrid,
} from '@/components/blocks';
import type { LocalJobItem } from '@/components/blocks/LocalJobsGrid';
import type { BlogItem } from '@/components/blocks/BlogGrid';

interface StoryblokJobBoardItem {
  _uid: string;
  Name: string;
  Link: string;
  component: string;
}

interface StoryblokAsset {
  id?: number;
  filename?: string;
  alt?: string;
  [key: string]: unknown;
}

interface StoryblokArticleSummary {
  _uid?: string;
  id?: number | string;
  name?: string;
  slug?: string;
  published_at?: string;
  first_published_at?: string;
  tag_list?: string[];
  content?: {
    Heading?: string;
    heading?: string;
    Title?: string;
    title?: string;
    SubHeading?: string;
    subheading?: string;
    Subtitle?: string;
    subtitle?: string;
    WrittenBy?: string;
    Author?: string;
    Date?: string;
    date?: string;
    Image?: StoryblokAsset;
    image?: StoryblokAsset;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface HomeContentProps {
  blok: {
    _uid: string;
    _editable?: string;
    body?: SbBlokData[];
    Title?: string;
    Description?: string;
    BannerMobile?: string | StoryblokAsset;
    BannerDesktop?: string | StoryblokAsset;
    CardTitle?: string;
    CardDescription?: string;
    CardImage?: StoryblokAsset;
    JobBoardTitle?: string;
    JobBoard?: StoryblokJobBoardItem[];
    BlogSectionTitle?: string;
    BlogSectionDescription?: string;
    Articles?: StoryblokArticleSummary[];
    [key: string]: unknown;
  };
}

const resolveAssetUrl = (asset?: string | StoryblokAsset): string | undefined => {
  if (!asset) return undefined;
  if (typeof asset === 'string') return asset;
  return asset.filename;
};

export const HomeContent = ({ blok }: HomeContentProps) => {
  const formattedJobs: LocalJobItem[] | undefined = blok.JobBoard?.map((item) => ({
    title: item.Name,
    href: item.Link,
    isExternal: true,
  }));

  const mobileBanner = resolveAssetUrl(blok.BannerMobile);
  const desktopBanner = resolveAssetUrl(blok.BannerDesktop);

  const latestPosts: BlogItem[] | undefined =
    Array.isArray(blok.Articles) && blok.Articles.length > 0
      ? blok.Articles.map((item) => {
          const c = item.content ?? {};
          const rawDate = c.Date || c.date || item.published_at || item.first_published_at || '';
          const parsedTs = Date.parse(rawDate);
          const formattedDate =
            rawDate && !Number.isNaN(parsedTs)
              ? new Date(parsedTs).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })
              : 'Recently Published';
          const tags =
            Array.isArray(item.tag_list) && item.tag_list.length > 0 ? item.tag_list : ['Research'];

          return {
            id: String(item._uid ?? item.id ?? item.slug ?? ''),
            title: c.Heading || c.heading || c.Title || c.title || item.name || 'Untitled',
            subtitle: c.SubHeading || c.subheading || c.Subtitle || c.subtitle || '',
            author: c.WrittenBy || c.Author || 'Sarah Springsteen Trumble',
            date: formattedDate,
            imageSrc: c.Image?.filename || c.image?.filename || '',
            slug: item.slug || '',
            tags,
          };
        })
      : undefined;

  return (
    <div
      {...storyblokEditable(blok)}
      data-testid="storyblok-home-content-container"
      className="bg-background text-foreground flex w-full flex-col"
    >
      {/* 1. Hero Section */}
      {blok.Title && <HeroSection headline={blok.Title} description={blok.Description} />}

      {/* 2. Classified vs. Hiring Feedback Search Interface */}
      <div className="px-gutter relative z-20 mx-auto w-full max-w-7xl">
        <TabbedInterface defaultTab="classified" />
      </div>

      {/* 3. Promotional Dual-Asset Banner */}
      <PromoBanner mobileImageSrc={mobileBanner} desktopImageSrc={desktopBanner} />

      {/* 4. Mission Banner: ctaHref points directly to the verified Storyblok slug */}
      {blok.CardTitle && (
        <MissionBanner
          heading={blok.CardTitle}
          description={blok.CardDescription}
          imageSrc={blok.CardImage?.filename}
          imageAlt={blok.CardImage?.alt || blok.CardTitle}
          ctaText="Know more"
          ctaHref="/about-us"
        />
      )}

      {/* 5. Local Job Board Links */}
      {formattedJobs && formattedJobs.length > 0 && (
        <LocalJobsGrid
          heading={blok.JobBoardTitle || 'For more local jobs and opportunities visit'}
          jobs={formattedJobs}
        />
      )}

      {/* 6. Blog / Research Insights */}
      {blok.BlogSectionTitle && (
        <BlogGrid
          title={blok.BlogSectionTitle}
          description={blok.BlogSectionDescription}
          posts={latestPosts}
          limit={3}
        />
      )}

      {/* 7. Fallback Container for Future Modular Storyblok Bloks */}
      {blok.body && blok.body.length > 0 && (
        <div className="flex w-full flex-col">
          {blok.body.map((nestedBlok) => (
            <StoryblokComponent blok={nestedBlok} key={nestedBlok._uid} />
          ))}
        </div>
      )}
    </div>
  );
};

export default HomeContent;
