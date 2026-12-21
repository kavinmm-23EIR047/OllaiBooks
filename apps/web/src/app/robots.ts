import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/admin',
        '/login',
        '/offline-pos',
        '/web-offline',
        '/activities',
        '/automations',
        '/customers',
        '/dashboard',
        '/deals',
        '/home',
        '/integrations',
        '/invoices',
        '/leads',
        '/orders',
        '/payments',
        '/products',
        '/reports',
        '/settings',
        '/subscriptions',
        '/voice-agent',
        '/whatsapp',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
