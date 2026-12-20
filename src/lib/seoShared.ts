import type { Language, NewsPost, Product, StoreData } from '../types.ts';

export const SEO_KEYWORDS = [
  'ISHANGI COMPANY LTD',
  'ISHANGI Rwanda',
  'Medicinal plants in Rwanda',
  'Herbal products in Rwanda',
  'Medicinal products',
  'Natural plant products',
  'ISHANGI NEWS',
  'Imiti y’ibimera mu Rwanda',
  'Ruhango Rwanda',
];

export const DEFAULT_LOGO_PATH = '/assets/aistudio/ishangi-logo-transparent.png';

export function slugifySeo(input: string, maxLen = 72): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/g, '');
}

/**
 * Deterministic SEO-friendly slug for any news article without requiring DB schema changes.
 * Always ends with a compact identifier so URLs remain unique even for similar titles.
 */
export function getNewsSlug(post: Pick<NewsPost, 'id' | 'title'>): string {
  const rawTitle = post.title?.rw || post.title?.en || post.title?.fr || 'news';
  const baseSlug = slugifySeo(rawTitle, 64) || 'article';
  const idToken = slugifySeo(post.id, 32);
  if (!idToken) return baseSlug;
  if (baseSlug.endsWith(idToken)) return baseSlug;
  return `${baseSlug}-${idToken}`;
}

export function findNewsBySlugOrId(newsList: NewsPost[], slugOrId: string): NewsPost | null {
  const target = decodeURIComponent(slugOrId || '').trim().toLowerCase();
  if (!target) return null;
  return (
    newsList.find(
      (post) =>
        post.id.toLowerCase() === target ||
        getNewsSlug(post).toLowerCase() === target ||
        target.endsWith(`-${slugifySeo(post.id, 32)}`)
    ) ?? null
  );
}

export function clampSeoText(text: string, maxLen: number): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > maxLen * 0.65 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[.,;:\-–—]+$/, '').trim()}…`;
}

export function pickLocalized(
  text: { rw?: string; en?: string; fr?: string } | undefined,
  lang: Language = 'rw'
): string {
  if (!text) return '';
  if (lang === 'en') return (text.en || text.rw || text.fr || '').trim();
  if (lang === 'fr') return (text.fr || text.rw || text.en || '').trim();
  return (text.rw || text.en || text.fr || '').trim();
}

export function toAbsoluteUrl(baseUrl: string, maybeRelative: string | undefined): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  if (!maybeRelative || !maybeRelative.trim()) {
    return `${cleanBase}${DEFAULT_LOGO_PATH}`;
  }
  const value = maybeRelative.trim();
  if (/^https?:\/\//i.test(value)) return value;
  return `${cleanBase}${value.startsWith('/') ? value : `/${value}`}`;
}

export function buildOrganizationJsonLd(baseUrl: string, siteContent: StoreData['siteContent']) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const socialUrls = Object.values(siteContent.socialLinks || {}).filter(
    (u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim())
  );

  return {
    '@type': ['Organization', 'MedicalBusiness'],
    '@id': `${cleanBase}/#organization`,
    name: 'ISHANGI COMPANY LTD',
    alternateName: 'ISHANGI Rwanda',
    url: `${cleanBase}/`,
    logo: {
      '@type': 'ImageObject',
      url: toAbsoluteUrl(cleanBase, DEFAULT_LOGO_PATH),
    },
    image: toAbsoluteUrl(cleanBase, DEFAULT_LOGO_PATH),
    description:
      'ISHANGI COMPANY LTD provides medicinal plants in Rwanda, herbal products, natural plant products, medical consultations, and pharmacy distribution from Ruhango.',
    slogan: pickLocalized(siteContent.slogan, 'rw') || 'Ubuvuzi bufite ireme.',
    telephone: siteContent.phone || '+250785402252',
    email: siteContent.email || 'ishangicompony@gmail.com',
    founder: {
      '@type': 'Person',
      name: siteContent.directorName || 'Dr. Tugirimana Victor',
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: pickLocalized(siteContent.headOfficeAddress, 'en') || 'Ruhango',
      addressLocality: 'Ruhango',
      addressCountry: 'RW',
    },
    areaServed: {
      '@type': 'Country',
      name: 'Rwanda',
    },
    ...(socialUrls.length > 0 ? { sameAs: socialUrls } : {}),
  };
}

export function buildWebsiteJsonLd(baseUrl: string) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return {
    '@type': 'WebSite',
    '@id': `${cleanBase}/#website`,
    url: `${cleanBase}/`,
    name: 'ISHANGI COMPANY LTD',
    alternateName: 'ISHANGI Rwanda',
    inLanguage: ['rw', 'en', 'fr'],
    publisher: {
      '@id': `${cleanBase}/#organization`,
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${cleanBase}/pharmacy?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbJsonLd(
  baseUrl: string,
  items: Array<{ name: string; path: string }>
) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${cleanBase}${item.path.startsWith('/') ? item.path : `/${item.path}`}`,
    })),
  };
}

export function buildProductJsonLd(
  baseUrl: string,
  product: Product & { totalStock?: number },
  lang: Language = 'rw'
) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const productUrl = `${cleanBase}/products/${encodeURIComponent(product.slug)}`;
  const name = pickLocalized(product.name, lang) || product.sku;
  const description = clampSeoText(
    pickLocalized(product.description, lang) ||
      pickLocalized(product.shortSummary, lang) ||
      pickLocalized(product.medicalUse, lang) ||
      `${name} — medicinal and natural plant product by ISHANGI COMPANY LTD in Rwanda.`,
    500
  );
  const images =
    product.images && product.images.length > 0
      ? product.images.map((img) => toAbsoluteUrl(cleanBase, img))
      : [toAbsoluteUrl(cleanBase, DEFAULT_LOGO_PATH)];

  const inStock =
    product.available !== false &&
    (typeof product.totalStock === 'number' ? product.totalStock > 0 : true);

  const schema: Record<string, any> = {
    '@type': 'Product',
    '@id': `${productUrl}#product`,
    name,
    sku: product.sku,
    url: productUrl,
    image: images,
    description,
    brand: {
      '@type': 'Brand',
      name: product.manufacturerInfo || 'ISHANGI COMPANY LTD',
    },
  };

  if (Number(product.retailPriceRwf) > 0) {
    schema.offers = {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'RWF',
      price: String(product.retailPriceRwf),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@id': `${cleanBase}/#organization`,
      },
    };
  }

  return schema;
}

export function buildNewsArticleJsonLd(
  baseUrl: string,
  post: NewsPost,
  lang: Language = 'rw'
) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const slug = getNewsSlug(post);
  const articleUrl = `${cleanBase}/news/${encodeURIComponent(slug)}`;
  const headline = pickLocalized(post.title, lang) || 'ISHANGI NEWS';
  const description = clampSeoText(
    pickLocalized(post.summary, lang) || pickLocalized(post.content, lang) || headline,
    300
  );
  const published = /^\d{4}-\d{2}-\d{2}/.test(post.publishedAt || '')
    ? post.publishedAt
    : post.createdAt || new Date().toISOString();

  return {
    '@type': 'NewsArticle',
    '@id': `${articleUrl}#article`,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
    headline: clampSeoText(headline, 110),
    description,
    image: [toAbsoluteUrl(cleanBase, post.imageUrl)],
    datePublished: published,
    dateModified: published,
    articleSection: post.category || 'ISHANGI NEWS',
    author: {
      '@id': `${cleanBase}/#organization`,
    },
    publisher: {
      '@id': `${cleanBase}/#organization`,
    },
  };
}
