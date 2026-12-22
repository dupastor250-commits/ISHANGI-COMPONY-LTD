import type { SiteContent } from '../types.ts';

export function getGroupWebsiteHref(_siteContent?: Partial<SiteContent> | null, subPath = ''): string {
  if (!subPath) return '/group';
  const clean = subPath.startsWith('/') ? subPath : `/${subPath}`;
  return `/group${clean}`;
}

export function getCompanyWebsiteHref(_siteContent?: Partial<SiteContent> | null, subPath = ''): string {
  if (!subPath || subPath === '/') return '/';
  return subPath.startsWith('/') ? subPath : `/${subPath}`;
}

export function getCompanyAdminHref(_siteContent?: Partial<SiteContent> | null): string {
  return '/admin/company';
}

export function getGroupAdminHref(_siteContent?: Partial<SiteContent> | null): string {
  return '/admin/group';
}
