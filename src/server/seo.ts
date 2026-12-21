import type express from 'express';
import type { StoreData } from '../types.ts';
import {
  buildBreadcrumbJsonLd,
  buildNewsArticleJsonLd,
  buildOrganizationJsonLd,
  buildProductJsonLd,
  buildWebsiteJsonLd,
  clampSeoText,
  DEFAULT_LOGO_PATH,
  findNewsBySlugOrId,
  getNewsSlug,
  pickLocalized,
  SEO_KEYWORDS,
  toAbsoluteUrl,
} from '../lib/seoShared.ts';

export interface ResolvedRouteSeo {
  statusCode: number;
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'product' | 'article';
  ogImage: string;
  robots: string;
  keywords: string;
  lang: 'rw' | 'en' | 'fr';
  jsonLdGraph: Record<string, any>[];
  ssrHeading: string;
  ssrSummary: string;
  ssrLinks: Array<{ href: string; label: string }>;
  ssrBodyHtml?: string;
}

const KNOWN_STATIC_ROUTES: Record<
  string,
  {
    title: string;
    description: string;
    heading: string;
    summary: string;
    breadcrumb?: string;
    changefreq?: 'daily' | 'weekly' | 'monthly';
    priority?: string;
  }
> = {
  '/': {
    title: 'ISHANGI COMPANY LTD — Medicinal Plants & Herbal Products in Rwanda',
    description:
      'ISHANGI COMPANY LTD Rwanda offers medicinal plants in Rwanda, herbal products, natural plant products, medical consultations, medicine shop, and ISHANGI NEWS from Ruhango.',
    heading: 'ISHANGI COMPANY LTD — Medicinal Plants & Herbal Products in Rwanda',
    summary:
      'Trusted herbal and natural plant products, medicinal products, pharmacy distribution, doctor consultations, training, and ISHANGI NEWS serving Ruhango and all of Rwanda.',
    changefreq: 'daily',
    priority: '1.0',
  },
  '/about': {
    title: 'About ISHANGI COMPANY LTD — Herbal Medicine & Healthcare in Rwanda',
    description:
      'Learn about ISHANGI COMPANY LTD, our mission, leadership under Dr. Tugirimana Victor, and our natural plant products and healthcare distribution network in Rwanda.',
    heading: 'About ISHANGI COMPANY LTD',
    summary:
      'Discover our mission, vision, values, and commitment to safe medicinal plants and herbal products in Rwanda.',
    breadcrumb: 'About Us',
    changefreq: 'monthly',
    priority: '0.8',
  },
  '/pharmacy': {
    title: 'Medicine Shop & Herbal Products in Rwanda | ISHANGI COMPANY LTD',
    description:
      'Browse medicinal products, herbal supplements, and natural plant products in Rwanda with transparent RWF prices, ICYO UVURA usage details, and direct ordering.',
    heading: 'Medicine Shop — Herbal & Medicinal Products in Rwanda',
    summary:
      'Explore verified medicines, herbal formulas, and natural plant products available for retail and wholesale order from ISHANGI COMPANY LTD.',
    breadcrumb: 'Pharmacy & Medicine Shop',
    changefreq: 'daily',
    priority: '0.9',
  },
  '/services': {
    title: 'Medical Services & Distribution | ISHANGI COMPANY LTD Rwanda',
    description:
      'Explore medical consultations, herbal medicine guidance, pharmacy retail, and wholesale distribution of medicinal products across Rwanda.',
    heading: 'Healthcare & Distribution Services',
    summary:
      'Consultations, medication guidance, herbal product supply, and wholesale pharmacy distribution across Rwanda.',
    breadcrumb: 'Services',
    changefreq: 'monthly',
    priority: '0.7',
  },
  '/appointments': {
    title: 'Book Doctor Consultation | ISHANGI COMPANY LTD Rwanda',
    description:
      'Schedule a consultation with ISHANGI COMPANY LTD doctors and herbal medicine specialists in Ruhango or online across Rwanda.',
    heading: 'Doctors & Appointments',
    summary: 'Connect with our doctors for guidance on medicinal products and natural plant remedies.',
    breadcrumb: 'Doctors & Appointments',
    changefreq: 'weekly',
    priority: '0.8',
  },
  '/virtual-care': {
    title: 'Virtual Healthcare Guidance | ISHANGI COMPANY LTD Rwanda',
    description:
      'Access remote consultations and medicine guidance from ISHANGI COMPANY LTD healthcare specialists anywhere in Rwanda.',
    heading: 'Virtual Care & Remote Guidance',
    summary: 'Speak with our specialists remotely about medicinal plants and herbal product usage.',
    breadcrumb: 'Virtual Care',
    changefreq: 'monthly',
    priority: '0.7',
  },
  '/promotions': {
    title: 'Promotions & Offers | ISHANGI COMPANY LTD Rwanda',
    description:
      'View current offers, seasonal promotions, and discounts on herbal products and natural plant medicines at ISHANGI COMPANY LTD.',
    heading: 'Promotions & Featured Offers',
    summary: 'Latest verified discounts and seasonal campaigns on ISHANGI medicinal products.',
    breadcrumb: 'Promotions',
    changefreq: 'weekly',
    priority: '0.7',
  },
  '/products-training': {
    title: 'Herbal & Practical Skills Training | ISHANGI COMPANY LTD Rwanda',
    description:
      'Register for hands-on training in soap making, mushroom cultivation, and natural juice production with ISHANGI COMPANY LTD in Rwanda.',
    heading: 'ISHANGI Products & Practical Training',
    summary: 'Hands-on workshops covering practical production skills with official completion certificates.',
    breadcrumb: 'Training',
    changefreq: 'weekly',
    priority: '0.8',
  },
  '/certificates': {
    title: 'Verify Training Certificate | ISHANGI COMPANY LTD Rwanda',
    description:
      'Verify official ISHANGI COMPANY LTD training certificates using a participant certificate number.',
    heading: 'Certificate Verification',
    summary: 'Confirm authenticity of issued ISHANGI COMPANY LTD training certificates.',
    breadcrumb: 'Certificates',
    changefreq: 'monthly',
    priority: '0.5',
  },
  '/wholesale': {
    title: 'Wholesale Herbal & Medicinal Supply | ISHANGI COMPANY LTD Rwanda',
    description:
      'Partner with ISHANGI COMPANY LTD for wholesale supply of medicinal plants, herbal supplements, and pharmacy products in Rwanda.',
    heading: 'Wholesale & Distribution Partners',
    summary: 'Bulk supply partnerships for pharmacies, clinics, hospitals, and health retailers in Rwanda.',
    breadcrumb: 'Wholesale',
    changefreq: 'monthly',
    priority: '0.8',
  },
  '/locations': {
    title: 'Branches & Locations in Rwanda | ISHANGI COMPANY LTD',
    description:
      'Find ISHANGI COMPANY LTD head office in Ruhango, branches, and partner pharmacies distributing herbal and medicinal products across Rwanda.',
    heading: 'Branches & Distribution Locations',
    summary: 'Visit our Ruhango headquarters and partner locations throughout Rwanda.',
    breadcrumb: 'Locations',
    changefreq: 'monthly',
    priority: '0.7',
  },
  '/news': {
    title: 'ISHANGI NEWS — Herbal Health Updates & Videos in Rwanda',
    description:
      'Read ISHANGI NEWS articles, healthcare announcements, medicinal plant updates, and educational videos from ISHANGI COMPANY LTD Rwanda.',
    heading: 'ISHANGI NEWS & Health Videos',
    summary: 'Latest announcements, medicinal plant insights, and educational media from ISHANGI Rwanda.',
    breadcrumb: 'ISHANGI NEWS',
    changefreq: 'daily',
    priority: '0.9',
  },
  '/contact': {
    title: 'Contact ISHANGI COMPANY LTD | Ruhango, Rwanda',
    description:
      'Contact ISHANGI COMPANY LTD in Ruhango, Rwanda for medicine orders, herbal product questions, consultations, and partnerships.',
    heading: 'Contact ISHANGI COMPANY LTD',
    summary: 'Reach our team via phone, WhatsApp, email, or inquiry form in Ruhango, Rwanda.',
    breadcrumb: 'Contact',
    changefreq: 'monthly',
    priority: '0.7',
  },
  '/group': {
    title: 'ISHANGI GROUP — Radio, TV, Sports & Outreach in Rwanda',
    description:
      'Explore ISHANGI GROUP, the media, entertainment, sports, talent shows, films, and community outreach division of ISHANGI COMPANY LTD in Rwanda.',
    heading: 'ISHANGI GROUP',
    summary: 'ISHANGI Radio & TV Online, community outreach, sports, films, and talent programs.',
    breadcrumb: 'ISHANGI GROUP',
    changefreq: 'weekly',
    priority: '0.7',
  },
  '/group/about': {
    title: 'About ISHANGI GROUP | ISHANGI COMPANY LTD Rwanda',
    description: 'History, mission, vision, and community impact of ISHANGI GROUP in Rwanda.',
    heading: 'About ISHANGI GROUP',
    summary: 'Our media, sports, entertainment, and outreach mission across Rwanda.',
    breadcrumb: 'About ISHANGI GROUP',
    changefreq: 'monthly',
    priority: '0.6',
  },
  '/group/radio-tv': {
    title: 'ISHANGI Radio & TV Online | ISHANGI GROUP Rwanda',
    description: 'Listen to ISHANGI Radio and watch TV programs, interviews, and recorded broadcasts.',
    heading: 'ISHANGI Radio & TV Online',
    summary: 'Live broadcasts, health interviews, and recorded programs.',
    breadcrumb: 'Radio & TV',
    changefreq: 'weekly',
    priority: '0.6',
  },
  '/group/entertainment': {
    title: 'Entertainment Events | ISHANGI GROUP Rwanda',
    description: 'Discover entertainment activities and cultural events organized by ISHANGI GROUP.',
    heading: 'Entertainment Events',
    summary: 'Community entertainment and cultural programs across Rwanda.',
    breadcrumb: 'Entertainment',
    changefreq: 'weekly',
    priority: '0.5',
  },
  '/group/sports': {
    title: 'Sports & Community Football | ISHANGI GROUP Rwanda',
    description: 'Follow sports tournaments and community football activities by ISHANGI GROUP.',
    heading: 'Sports & Football',
    summary: 'Youth sports and community football events.',
    breadcrumb: 'Sports',
    changefreq: 'weekly',
    priority: '0.5',
  },
  '/group/talent-shows': {
    title: 'Talent Shows | ISHANGI GROUP Rwanda',
    description: 'Explore talent discovery programs and competitions hosted by ISHANGI GROUP.',
    heading: 'Talent Shows',
    summary: 'Supporting creative youth talent across Rwanda.',
    breadcrumb: 'Talent Shows',
    changefreq: 'weekly',
    priority: '0.5',
  },
  '/group/films': {
    title: 'Films & Media Productions | ISHANGI GROUP Rwanda',
    description: 'View films, educational productions, and cast details from ISHANGI GROUP.',
    heading: 'Films & Productions',
    summary: 'Educational and community media productions.',
    breadcrumb: 'Films',
    changefreq: 'monthly',
    priority: '0.5',
  },
  '/group/outreach': {
    title: 'Community Outreach | ISHANGI GROUP Rwanda',
    description: 'Learn how ISHANGI GROUP supports communities across Rwanda through outreach.',
    heading: 'Community Outreach',
    summary: 'Community impact initiatives led by ISHANGI GROUP.',
    breadcrumb: 'Outreach',
    changefreq: 'monthly',
    priority: '0.6',
  },
  '/group/gallery': {
    title: 'Photo & Video Gallery | ISHANGI GROUP Rwanda',
    description: 'Browse photos and videos from ISHANGI GROUP events, sports, films, and outreach.',
    heading: 'ISHANGI GROUP Gallery',
    summary: 'Photos and videos from community activities and events.',
    breadcrumb: 'Gallery',
    changefreq: 'weekly',
    priority: '0.5',
  },
};

export function isLocalHost(host: string): boolean {
  const lower = host.toLowerCase();
  return (
    lower.startsWith('localhost') ||
    lower.startsWith('127.0.0.1') ||
    lower.startsWith('0.0.0.0') ||
    lower.endsWith('.local')
  );
}

function isPlaceholderUrlOrToken(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  const upper = trimmed.toUpperCase();
  return (
    upper === 'MY_APP_URL' ||
    upper.includes('YOUR_REAL_DOMAIN') ||
    upper.includes('YOUR_DOMAIN') ||
    upper.startsWith('CHANGE_ME') ||
    upper.startsWith('YOUR_')
  );
}

function normalizeCandidateOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || isPlaceholderUrlOrToken(trimmed)) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (!parsed.host) return null;
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function detectExplicitSiteOrigin(): string | null {
  const candidates = [process.env.SITE_URL || '', process.env.APP_URL || ''];
  for (const candidate of candidates) {
    const normalized = normalizeCandidateOrigin(candidate);
    if (normalized) return normalized;
  }
  return null;
}

function detectHostingPlatformOrigin(): string | null {
  const candidates = [
    process.env.VERCEL_PROJECT_PRODUCTION_URL || '',
    process.env.VERCEL_URL || '',
    process.env.URL || '',
    process.env.RENDER_EXTERNAL_URL || '',
    process.env.RAILWAY_PUBLIC_DOMAIN || '',
  ];
  for (const candidate of candidates) {
    const normalized = normalizeCandidateOrigin(candidate);
    if (normalized) return normalized;
  }
  return null;
}

/**
 * Automatically resolves the canonical production origin without requiring SITE_URL.
 * Priority: explicit non-placeholder SITE_URL/APP_URL -> live request host ->
 * hosting platform auto env (Vercel/Netlify/Render/Railway) -> store companyDomain.
 */
export function resolveCanonicalBaseUrl(req: express.Request, store?: StoreData): string {
  const explicitOrigin = detectExplicitSiteOrigin();
  if (explicitOrigin) {
    return explicitOrigin;
  }

  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim();
  const host = (forwardedHost || req.get('host') || '').trim();
  if (host) {
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const proto = isLocalHost(host)
      ? forwardedProto || req.protocol || 'http'
      : 'https';
    return `${proto}://${host}`.replace(/\/+$/, '');
  }

  const platformOrigin = detectHostingPlatformOrigin();
  if (platformOrigin) {
    return platformOrigin;
  }

  const configuredDomain = normalizeCandidateOrigin(store?.siteContent?.companyDomain || '');
  if (configuredDomain) {
    return configuredDomain;
  }

  return 'http://localhost:3000';
}

export function getPreferredCanonicalOrigin(): URL | null {
  const explicitOrigin = detectExplicitSiteOrigin();
  if (!explicitOrigin) {
    return null;
  }
  try {
    const parsed = new URL(explicitOrigin);
    if (isLocalHost(parsed.host)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeJsonLd(data: Record<string, any>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

export function buildRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /api/',
    'Disallow: /api/admin/',
    'Disallow: /track',
    '',
    `Sitemap: ${cleanBase}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(baseUrl: string, store: StoreData): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const nowDate = new Date().toISOString().slice(0, 10);

  interface SitemapEntry {
    loc: string;
    lastmod?: string;
    changefreq: 'daily' | 'weekly' | 'monthly';
    priority: string;
    images?: Array<{ loc: string; title?: string }>;
  }

  const entries: SitemapEntry[] = Object.entries(KNOWN_STATIC_ROUTES).map(([route, meta]) => ({
    loc: `${cleanBase}${route}`,
    lastmod: nowDate,
    changefreq: meta.changefreq || 'weekly',
    priority: meta.priority || '0.7',
  }));

  const publishedProducts = store.products.filter((p) => p.status === 'published');
  for (const product of publishedProducts) {
    const loc = `${cleanBase}/products/${encodeURIComponent(product.slug)}`;
    const lastmod = (product.updatedAt || product.createdAt || nowDate).slice(0, 10);
    const title = pickLocalized(product.name, 'rw') || product.sku;
    const images = (product.images || [])
      .filter(Boolean)
      .slice(0, 3)
      .map((img) => ({
        loc: toAbsoluteUrl(cleanBase, img),
        title,
      }));
    entries.push({
      loc,
      lastmod,
      changefreq: 'weekly',
      priority: product.featured ? '0.9' : '0.8',
      images: images.length > 0 ? images : undefined,
    });
  }

  const publishedNews = store.news.filter((n) => n.status === 'published');
  for (const post of publishedNews) {
    const slug = getNewsSlug(post);
    const loc = `${cleanBase}/news/${encodeURIComponent(slug)}`;
    const lastmod = (/^\d{4}-\d{2}-\d{2}/.test(post.publishedAt || '')
      ? post.publishedAt
      : post.createdAt || nowDate
    ).slice(0, 10);
    const title = pickLocalized(post.title, 'rw') || 'ISHANGI NEWS';
    const images = post.imageUrl
      ? [{ loc: toAbsoluteUrl(cleanBase, post.imageUrl), title }]
      : undefined;
    entries.push({
      loc,
      lastmod,
      changefreq: 'monthly',
      priority: '0.8',
      images,
    });
  }

  const urlNodes = entries
    .map((entry) => {
      const imageXml = (entry.images || [])
        .map(
          (img) =>
            `\n    <image:image><image:loc>${escapeXml(img.loc)}</image:loc>${
              img.title ? `<image:title>${escapeXml(img.title)}</image:title>` : ''
            }</image:image>`
        )
        .join('');
      return `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${
      entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ''
    }
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>${imageXml}
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlNodes}
</urlset>
`;
}

export function resolveRouteSeo(
  rawPathname: string,
  store: StoreData,
  baseUrl: string
): ResolvedRouteSeo {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = (rawPathname.split('?')[0] || '/').replace(/\/+$/, '') || '/';
  const lower = cleanPath.toLowerCase();
  const baseKeywords = SEO_KEYWORDS.join(', ');
  const orgNode = buildOrganizationJsonLd(cleanBase, store.siteContent);
  const websiteNode = buildWebsiteJsonLd(cleanBase);

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/pharmacy', label: 'Medicine Shop & Herbal Products' },
    { href: '/news', label: 'ISHANGI NEWS' },
    { href: '/about', label: 'About ISHANGI COMPANY LTD' },
    { href: '/contact', label: 'Contact' },
  ];

  // Admin & Track — private / non-indexable
  if (lower === '/admin' || lower.startsWith('/admin/')) {
    return {
      statusCode: 200,
      title: 'Admin Portal | ISHANGI COMPANY LTD',
      description: 'Private administration portal for ISHANGI COMPANY LTD.',
      canonicalUrl: `${cleanBase}/admin`,
      ogType: 'website',
      ogImage: toAbsoluteUrl(cleanBase, DEFAULT_LOGO_PATH),
      robots: 'noindex, nofollow',
      keywords: 'ISHANGI COMPANY LTD',
      lang: 'rw',
      jsonLdGraph: [],
      ssrHeading: 'ISHANGI COMPANY LTD Administration',
      ssrSummary: 'Private dashboard.',
      ssrLinks: [],
    };
  }

  if (lower === '/track') {
    return {
      statusCode: 200,
      title: 'Track Order | ISHANGI COMPANY LTD',
      description: 'Track your ISHANGI COMPANY LTD medicine order or doctor appointment.',
      canonicalUrl: `${cleanBase}/track`,
      ogType: 'website',
      ogImage: toAbsoluteUrl(cleanBase, DEFAULT_LOGO_PATH),
      robots: 'noindex, nofollow',
      keywords: 'ISHANGI COMPANY LTD, Track Order',
      lang: 'rw',
      jsonLdGraph: [orgNode, websiteNode],
      ssrHeading: 'Track Order or Appointment',
      ssrSummary: 'Check the status of your medicine order or appointment.',
      ssrLinks: navLinks,
    };
  }

  // Product detail page: /products/:slug
  if (lower.startsWith('/products/')) {
    const slug = decodeURIComponent(cleanPath.slice('/products/'.length));
    const product = store.products.find(
      (p) => p.status === 'published' && p.slug.toLowerCase() === slug.toLowerCase()
    );
    if (!product) {
      return buildNotFoundSeo(cleanBase, cleanPath, orgNode, websiteNode, navLinks);
    }
    const name = pickLocalized(product.name, 'rw') || product.sku;
    const rawDesc =
      pickLocalized(product.shortSummary, 'rw') ||
      pickLocalized(product.description, 'rw') ||
      pickLocalized(product.medicalUse, 'rw') ||
      `${name} — medicinal and natural plant product by ISHANGI COMPANY LTD in Rwanda.`;
    const pricePart = Number(product.retailPriceRwf) > 0 ? ` — ${product.retailPriceRwf.toLocaleString()} RWF` : '';
    const suffix = `${pricePart} | ISHANGI COMPANY LTD`;
    const title = `${clampSeoText(name, Math.max(20, 68 - suffix.length))}${suffix}`;
    const description = clampSeoText(rawDesc, 160);
    const canonicalUrl = `${cleanBase}/products/${encodeURIComponent(product.slug)}`;
    const stock = store.inventory
      .filter((inv) => inv.productId === product.id)
      .reduce((sum, inv) => sum + inv.quantity, 0);
    const productNode = buildProductJsonLd(cleanBase, { ...product, totalStock: stock }, 'rw');
    const breadcrumbNode = buildBreadcrumbJsonLd(cleanBase, [
      { name: 'Home', path: '/' },
      { name: 'Medicine Shop', path: '/pharmacy' },
      { name, path: `/products/${encodeURIComponent(product.slug)}` },
    ]);
    return {
      statusCode: 200,
      title,
      description,
      canonicalUrl,
      ogType: 'product',
      ogImage: toAbsoluteUrl(cleanBase, product.images?.[0]),
      robots: 'index, follow, max-image-preview:large',
      keywords: `${name}, ${product.sku}, ${baseKeywords}`,
      lang: 'rw',
      jsonLdGraph: [orgNode, websiteNode, productNode, breadcrumbNode],
      ssrHeading: name,
      ssrSummary: description,
      ssrLinks: navLinks,
      ssrBodyHtml: `<article>
        <h1>${escapeHtml(name)}</h1>
        <p>${escapeHtml(pickLocalized(product.description, 'rw') || rawDesc)}</p>
        ${Number(product.retailPriceRwf) > 0 ? `<p>Price: ${escapeHtml(product.retailPriceRwf.toLocaleString())} RWF</p>` : ''}
        ${pickLocalized(product.medicalUse, 'rw') ? `<h2>ICYO UVURA</h2><p>${escapeHtml(pickLocalized(product.medicalUse, 'rw'))}</p>` : ''}
      </article>`,
    };
  }

  // News article page: /news/:slug
  if (lower.startsWith('/news/')) {
    const slugOrId = decodeURIComponent(cleanPath.slice('/news/'.length));
    const publishedNews = store.news.filter((n) => n.status === 'published');
    const post = findNewsBySlugOrId(publishedNews, slugOrId);
    if (!post) {
      return buildNotFoundSeo(cleanBase, cleanPath, orgNode, websiteNode, navLinks);
    }
    const postTitle = pickLocalized(post.title, 'rw') || 'ISHANGI NEWS';
    const postSlug = getNewsSlug(post);
    const canonicalUrl = `${cleanBase}/news/${encodeURIComponent(postSlug)}`;
    const rawDesc =
      pickLocalized(post.summary, 'rw') || pickLocalized(post.content, 'rw') || postTitle;
    const newsSuffix = ' | ISHANGI NEWS';
    const title = `${clampSeoText(postTitle, Math.max(20, 68 - newsSuffix.length))}${newsSuffix}`;
    const description = clampSeoText(rawDesc, 160);
    const articleNode = buildNewsArticleJsonLd(cleanBase, post, 'rw');
    const breadcrumbNode = buildBreadcrumbJsonLd(cleanBase, [
      { name: 'Home', path: '/' },
      { name: 'ISHANGI NEWS', path: '/news' },
      { name: postTitle, path: `/news/${encodeURIComponent(postSlug)}` },
    ]);
    return {
      statusCode: 200,
      title,
      description,
      canonicalUrl,
      ogType: 'article',
      ogImage: toAbsoluteUrl(cleanBase, post.imageUrl),
      robots: 'index, follow, max-image-preview:large',
      keywords: `ISHANGI NEWS, ${post.category || 'Health News'}, ${baseKeywords}`,
      lang: 'rw',
      jsonLdGraph: [orgNode, websiteNode, articleNode, breadcrumbNode],
      ssrHeading: postTitle,
      ssrSummary: description,
      ssrLinks: navLinks,
      ssrBodyHtml: `<article>
        <h1>${escapeHtml(postTitle)}</h1>
        <p>${escapeHtml(pickLocalized(post.summary, 'rw'))}</p>
        <p>${escapeHtml(pickLocalized(post.content, 'rw'))}</p>
      </article>`,
    };
  }

  // Known static & directory aliases
  const routeKey =
    lower === '/catalog' ? '/pharmacy' :
    lower === '/doctors' ? '/appointments' :
    lower === '/training' ? '/products-training' :
    lower;

  const known = KNOWN_STATIC_ROUTES[routeKey];
  if (known) {
    const canonicalUrl = `${cleanBase}${routeKey}`;
    const graph: Record<string, any>[] = [orgNode, websiteNode];
    if (known.breadcrumb) {
      graph.push(
        buildBreadcrumbJsonLd(cleanBase, [
          { name: 'Home', path: '/' },
          { name: known.breadcrumb, path: routeKey },
        ])
      );
    }

    let extraBodyHtml = '';
    if (routeKey === '/') {
      const topProducts = store.products
        .filter((p) => p.status === 'published' && p.images && p.images.length > 0)
        .slice(0, 12);
      const recentNews = store.news.filter((n) => n.status === 'published').slice(0, 5);
      extraBodyHtml = `<section>
        <h2>MEDICINE SHOP — Herbal &amp; Medicinal Products</h2>
        <ul>${topProducts
          .map(
            (p) =>
              `<li><a href="/products/${encodeURIComponent(p.slug)}">${escapeHtml(
                pickLocalized(p.name, 'rw') || p.sku
              )}</a>${Number(p.retailPriceRwf) > 0 ? ` — ${p.retailPriceRwf.toLocaleString()} RWF` : ''}</li>`
          )
          .join('')}</ul>
      </section>
      ${
        recentNews.length > 0
          ? `<section><h2>ISHANGI NEWS</h2><ul>${recentNews
              .map(
                (n) =>
                  `<li><a href="/news/${encodeURIComponent(getNewsSlug(n))}">${escapeHtml(
                    pickLocalized(n.title, 'rw')
                  )}</a></li>`
              )
              .join('')}</ul></section>`
          : ''
      }`;
    } else if (routeKey === '/pharmacy') {
      const publishedProducts = store.products.filter((p) => p.status === 'published');
      graph.push({
        '@type': 'CollectionPage',
        name: known.heading,
        url: canonicalUrl,
        description: known.description,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: publishedProducts.length,
          itemListElement: publishedProducts.slice(0, 30).map((p, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${cleanBase}/products/${encodeURIComponent(p.slug)}`,
            name: pickLocalized(p.name, 'rw') || p.sku,
          })),
        },
      });
      extraBodyHtml = `<ul>${publishedProducts
        .map(
          (p) =>
            `<li><a href="/products/${encodeURIComponent(p.slug)}">${escapeHtml(
              pickLocalized(p.name, 'rw') || p.sku
            )}</a>${Number(p.retailPriceRwf) > 0 ? ` — ${p.retailPriceRwf.toLocaleString()} RWF` : ''}</li>`
        )
        .join('')}</ul>`;
    } else if (routeKey === '/news') {
      const publishedNews = store.news.filter((n) => n.status === 'published');
      graph.push({
        '@type': 'CollectionPage',
        name: 'ISHANGI NEWS',
        url: canonicalUrl,
        description: known.description,
        hasPart: publishedNews.slice(0, 20).map((n) => buildNewsArticleJsonLd(cleanBase, n, 'rw')),
      });
      extraBodyHtml = `<ul>${publishedNews
        .map(
          (n) =>
            `<li><a href="/news/${encodeURIComponent(getNewsSlug(n))}">${escapeHtml(
              pickLocalized(n.title, 'rw')
            )}</a></li>`
        )
        .join('')}</ul>`;
    }

    return {
      statusCode: 200,
      title: known.title,
      description: known.description,
      canonicalUrl,
      ogType: 'website',
      ogImage: toAbsoluteUrl(cleanBase, DEFAULT_LOGO_PATH),
      robots: 'index, follow, max-image-preview:large',
      keywords: baseKeywords,
      lang: 'rw',
      jsonLdGraph: graph,
      ssrHeading: known.heading,
      ssrSummary: known.summary,
      ssrLinks: navLinks,
      ssrBodyHtml: extraBodyHtml || undefined,
    };
  }

  // Real 404 for unknown URLs
  return buildNotFoundSeo(cleanBase, cleanPath, orgNode, websiteNode, navLinks);
}

function buildNotFoundSeo(
  cleanBase: string,
  cleanPath: string,
  orgNode: Record<string, any>,
  websiteNode: Record<string, any>,
  navLinks: Array<{ href: string; label: string }>
): ResolvedRouteSeo {
  return {
    statusCode: 404,
    title: 'Page Not Found (404) | ISHANGI COMPANY LTD',
    description: 'The requested page could not be found on ISHANGI COMPANY LTD Rwanda.',
    canonicalUrl: `${cleanBase}${cleanPath}`,
    ogType: 'website',
    ogImage: toAbsoluteUrl(cleanBase, DEFAULT_LOGO_PATH),
    robots: 'noindex, follow',
    keywords: 'ISHANGI COMPANY LTD',
    lang: 'rw',
    jsonLdGraph: [orgNode, websiteNode],
    ssrHeading: 'Page Not Found (404)',
    ssrSummary: 'The page you requested does not exist or may have moved.',
    ssrLinks: navLinks,
  };
}

/**
 * Injects dynamic SEO meta tags, Open Graph/Twitter cards, verification tags,
 * canonical URL, JSON-LD structured data, and readable semantic HTML inside #root
 * (which React seamlessly replaces when JavaScript loads).
 */
export function injectSeoIntoHtml(rawHtml: string, seo: ResolvedRouteSeo): string {
  const rawGoogleVerify = (process.env.GOOGLE_SITE_VERIFICATION || '').trim();
  const rawBingVerify = (process.env.BING_SITE_VERIFICATION || '').trim();
  const googleVerify = isPlaceholderUrlOrToken(rawGoogleVerify) ? '' : rawGoogleVerify;
  const bingVerify = isPlaceholderUrlOrToken(rawBingVerify) ? '' : rawBingVerify;

  const seoHeadTags = [
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="keywords" content="${escapeHtml(seo.keywords)}" />`,
    `<meta name="robots" content="${escapeHtml(seo.robots)}" />`,
    `<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`,
    `<meta property="og:site_name" content="ISHANGI COMPANY LTD" />`,
    `<meta property="og:type" content="${escapeHtml(seo.ogType)}" />`,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(seo.ogImage)}" />`,
    `<meta property="og:locale" content="rw_RW" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(seo.ogImage)}" />`,
    googleVerify
      ? `<meta name="google-site-verification" content="${escapeHtml(googleVerify)}" />`
      : '',
    bingVerify
      ? `<meta name="msvalidate.01" content="${escapeHtml(bingVerify)}" />`
      : '',
    seo.jsonLdGraph.length > 0
      ? `<script id="ishangi-jsonld" type="application/ld+json">${safeJsonLd({
          '@context': 'https://schema.org',
          '@graph': seo.jsonLdGraph,
        })}</script>`
      : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  // Remove static default tags from index.html so there are zero duplicates
  let html = rawHtml
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name=["']description["'][^>]*\/?>/gi, '')
    .replace(/<meta\s+name=["']keywords["'][^>]*\/?>/gi, '')
    .replace(/<meta\s+name=["']robots["'][^>]*\/?>/gi, '')
    .replace(/<link\s+rel=["']canonical["'][^>]*\/?>/gi, '')
    .replace(/<meta\s+property=["']og:[^"']+["'][^>]*\/?>/gi, '')
    .replace(/<meta\s+name=["']twitter:[^"']+["'][^>]*\/?>/gi, '')
    .replace(/<meta\s+name=["']google-site-verification["'][^>]*\/?>/gi, '')
    .replace(/<meta\s+name=["']msvalidate\.01["'][^>]*\/?>/gi, '')
    .replace(/<script\s+[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');

  html = html.replace('</head>', `    ${seoHeadTags}\n  </head>`);

  // Inject clean semantic fallback inside #root for non-JS crawlers (React replaces on mount)
  const navMarkup = seo.ssrLinks.length
    ? `<nav aria-label="Primary">${seo.ssrLinks
        .map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`)
        .join(' · ')}</nav>`
    : '';
  const hasOwnH1 = Boolean(seo.ssrBodyHtml && /<h1[\s>]/i.test(seo.ssrBodyHtml));
  const bodyContent = hasOwnH1
    ? `<main>${seo.ssrBodyHtml}${navMarkup}</main>`
    : `<main><h1>${escapeHtml(seo.ssrHeading)}</h1><p>${escapeHtml(seo.ssrSummary)}</p>${seo.ssrBodyHtml || ''}${navMarkup}</main>`;

  html = html.replace(
    '<div id="root"></div>',
    `<div id="root"><div class="sr-only" data-ssr-seo="1">${bodyContent}</div></div>`
  );

  return html;
}
