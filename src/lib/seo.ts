import type { Language } from '../types.ts';

export interface ClientSeoPayload {
  title: string;
  description: string;
  path: string;
  language?: Language;
  ogType?: 'website' | 'product' | 'article';
  image?: string;
  robots?: string;
  keywords?: string[];
  jsonLdGraph?: Record<string, any>[];
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(graph: Record<string, any>[] | undefined) {
  const existing = document.getElementById('ishangi-jsonld');
  if (!graph || graph.length === 0) {
    existing?.remove();
    return;
  }
  const script = (existing as HTMLScriptElement | null) || document.createElement('script');
  script.id = 'ishangi-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  });
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function applyClientSeo(payload: ClientSeoPayload) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const origin = window.location.origin;
  const cleanPath = payload.path.startsWith('/') ? payload.path : `/${payload.path}`;
  const canonicalUrl = `${origin}${cleanPath}`;
  const imageUrl = payload.image
    ? /^https?:\/\//i.test(payload.image)
      ? payload.image
      : `${origin}${payload.image.startsWith('/') ? payload.image : `/${payload.image}`}`
    : `${origin}/assets/aistudio/ishangi-logo-transparent.png`;

  document.title = payload.title;
  if (payload.language) {
    document.documentElement.lang = payload.language;
  }

  upsertCanonical(canonicalUrl);
  upsertMeta('name', 'description', payload.description);
  upsertMeta('name', 'robots', payload.robots || 'index, follow, max-image-preview:large');
  if (payload.keywords && payload.keywords.length > 0) {
    upsertMeta('name', 'keywords', payload.keywords.join(', '));
  }

  upsertMeta('property', 'og:site_name', 'ISHANGI COMPANY LTD');
  upsertMeta('property', 'og:type', payload.ogType || 'website');
  upsertMeta('property', 'og:title', payload.title);
  upsertMeta('property', 'og:description', payload.description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', imageUrl);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', payload.title);
  upsertMeta('name', 'twitter:description', payload.description);
  upsertMeta('name', 'twitter:image', imageUrl);

  upsertJsonLd(payload.jsonLdGraph);
}
