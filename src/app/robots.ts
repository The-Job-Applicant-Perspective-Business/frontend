import type { MetadataRoute } from 'next';

const robots = (): MetadataRoute.Robots => {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/admin/', '/hr/'],
      },
    ],
    sitemap: 'https://www.thejobapplicantperspective.com/sitemap.xml',
  };
};

export default robots;
