import { useMemo, useState } from 'react';
import { ArrowUpRight, Info, Package, ShoppingBag } from 'lucide-react';
import type { Category, Currency, Language } from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { formatMoney, getStrictText } from '../i18n.ts';
import { IcyoUvuraModal } from './IcyoUvuraModal.tsx';

interface MedicineShopSectionProps {
  products: PublicProduct[];
  categories: Category[];
  language: Language;
  currency: Currency;
  onBuyNow: (product: PublicProduct) => void;
  onOpenFullCatalog: () => void;
  onOpenProductDetail: (product: PublicProduct) => void;
}

type ShopFilter = 'all' | 'with_photos' | 'ishangi';

const SHOP_COPY: Record<
  Language,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    viewAllCatalog: string;
    filterAll: string;
    filterWithPhotos: string;
    filterIshangi: string;
    icyoUvura: string;
    buyNow: string;
    requestQuote: string;
    priceOnRequest: string;
    clickToBuyHint: string;
    photoPending: string;
    emptyState: string;
    showingCount: (count: number) => string;
  }
> = {
  rw: {
    eyebrow: 'IDUKA RY’IMITI',
    title: 'MEDICINE SHOP',
    subtitle:
      'Reba imiti yose iri mu bubiko, ibiciro byayo byemewe, icyo buri muti uvura, maze ugure cyangwa utumize ako kanya.',
    viewAllCatalog: 'Reba Farumasi Yose',
    filterAll: 'Imiti Yose',
    filterWithPhotos: 'Ifite Amafoto',
    filterIshangi: 'Imiti ya ISHANGI',
    icyoUvura: 'ICYO UVURA',
    buyNow: 'BUY NOW',
    requestQuote: 'Saba Igiciro',
    priceOnRequest: 'Baza igiciro',
    clickToBuyHint: 'Kanda ku giciro kugira ngo wishyure',
    photoPending: 'Ifoto iracyategurwa',
    emptyState: 'Nta miti iboneka muri iki cyiciro ubu.',
    showingCount: (count) => `Imiti ${count} iboneka`,
  },
  en: {
    eyebrow: 'ISHANGI PHARMACY STORE',
    title: 'MEDICINE SHOP',
    subtitle:
      'Browse available medicines with transparent selling prices, view verified usage details under ICYO UVURA, and proceed directly to checkout.',
    viewAllCatalog: 'Full Pharmacy Catalog',
    filterAll: 'All Medicines',
    filterWithPhotos: 'With Photos',
    filterIshangi: 'ISHANGI Line',
    icyoUvura: 'ICYO UVURA',
    buyNow: 'BUY NOW',
    requestQuote: 'Request Quote',
    priceOnRequest: 'Price on request',
    clickToBuyHint: 'Click price to buy now',
    photoPending: 'Photo pending upload',
    emptyState: 'No medicines match this filter right now.',
    showingCount: (count) => `${count} medicines available`,
  },
  fr: {
    eyebrow: 'BOUTIQUE PHARMACIE ISHANGI',
    title: 'MEDICINE SHOP',
    subtitle:
      'Découvrez les médicaments disponibles avec leurs prix de vente, consultez les indications vérifiées dans ICYO UVURA et commandez directement.',
    viewAllCatalog: 'Tout le Catalogue',
    filterAll: 'Tous les Produits',
    filterWithPhotos: 'Avec Photos',
    filterIshangi: 'Gamme ISHANGI',
    icyoUvura: 'ICYO UVURA',
    buyNow: 'BUY NOW',
    requestQuote: 'Demander le prix',
    priceOnRequest: 'Prix sur demande',
    clickToBuyHint: 'Cliquez sur le prix pour acheter',
    photoPending: 'Photo en attente',
    emptyState: 'Aucun médicament ne correspond à ce filtre pour le moment.',
    showingCount: (count) => `${count} médicaments disponibles`,
  },
};

export function MedicineShopSection({
  products,
  categories,
  language,
  currency,
  onBuyNow,
  onOpenFullCatalog,
  onOpenProductDetail,
}: MedicineShopSectionProps) {
  const copy = SHOP_COPY[language];
  const [filter, setFilter] = useState<ShopFilter>('all');
  const [icyoUvuraProduct, setIcyoUvuraProduct] = useState<PublicProduct | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      map.set(cat.id, getStrictText(cat.name, language, true) || cat.slug);
    }
    return map;
  }, [categories, language]);

  const availableProducts = useMemo(() => {
    const active = products.filter((p) => p.available !== false && p.status === 'published');
    // Put products that have real photos first, then ISHANGI products, then others
    return [...active].sort((a, b) => {
      const aHasPhoto = a.images && a.images.length > 0 && !failedImages[a.images[0]] ? 1 : 0;
      const bHasPhoto = b.images && b.images.length > 0 && !failedImages[b.images[0]] ? 1 : 0;
      if (aHasPhoto !== bHasPhoto) return bHasPhoto - aHasPhoto;

      const aIsIsh = a.sku?.toUpperCase().startsWith('ISH-') ? 1 : 0;
      const bIsIsh = b.sku?.toUpperCase().startsWith('ISH-') ? 1 : 0;
      if (aIsIsh !== bIsIsh) return bIsIsh - aIsIsh;

      const aPriced = Number(a.retailPriceRwf) > 0 ? 1 : 0;
      const bPriced = Number(b.retailPriceRwf) > 0 ? 1 : 0;
      if (aPriced !== bPriced) return bPriced - aPriced;

      return (a.name.en || a.name.rw || '').localeCompare(b.name.en || b.name.rw || '');
    });
  }, [products, failedImages]);

  const withPhotosCount = useMemo(
    () => availableProducts.filter((p) => p.images && p.images.length > 0 && !failedImages[p.images[0]]).length,
    [availableProducts, failedImages]
  );

  const ishangiCount = useMemo(
    () => availableProducts.filter((p) => p.sku?.toUpperCase().startsWith('ISH-')).length,
    [availableProducts]
  );

  const visibleProducts = useMemo(() => {
    if (filter === 'with_photos') {
      return availableProducts.filter((p) => p.images && p.images.length > 0 && !failedImages[p.images[0]]);
    }
    if (filter === 'ishangi') {
      return availableProducts.filter((p) => p.sku?.toUpperCase().startsWith('ISH-'));
    }
    return availableProducts;
  }, [availableProducts, filter, failedImages]);

  if (availableProducts.length === 0) return null;

  return (
    <section
      id="medicine-shop"
      className="relative overflow-hidden bg-gradient-to-b from-[#e1f3e6] via-[#ebf8ef] to-[#d9efe0] py-12 sm:py-16 border-b border-[#b2d9bf]"
    >
      {/* Subtle botanical ambient light washes — no busy clutter */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#b6e3c6]/50 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#002F56]/[0.06] blur-3xl"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#b8dfc5]">
          <div className="space-y-2 max-w-2xl">
            <div className="eyebrow inline-flex items-center gap-3 text-[#0b663d]">
              <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
              <span>{copy.eyebrow}</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#002F56]">
              {copy.title}
            </h2>
            <p className="text-sm sm:text-base text-[#234737] leading-relaxed">
              {copy.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-[#2d5743] tabular-nums">
              {copy.showingCount(visibleProducts.length)}
            </span>
            <button
              type="button"
              onClick={onOpenFullCatalog}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#002F56] text-white text-xs sm:text-sm font-semibold hover:bg-[#00447B] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{copy.viewAllCatalog}</span>
              <ArrowUpRight className="w-4 h-4 text-[#fcd34d]" />
            </button>
          </div>
        </div>

        {/* Interactive Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter medicines"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#d2ebd9] border border-[#b6ddc2]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              onClick={() => setFilter('all')}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-[#002F56] text-white shadow-xs'
                  : 'text-[#1c4634] hover:bg-white/60 hover:text-[#002F56]'
              }`}
            >
              {copy.filterAll} ({availableProducts.length})
            </button>
            {withPhotosCount > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'with_photos'}
                onClick={() => setFilter('with_photos')}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  filter === 'with_photos'
                    ? 'bg-[#002F56] text-white shadow-xs'
                    : 'text-[#1c4634] hover:bg-white/60 hover:text-[#002F56]'
                }`}
              >
                {copy.filterWithPhotos} ({withPhotosCount})
              </button>
            )}
            {ishangiCount > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'ishangi'}
                onClick={() => setFilter('ishangi')}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  filter === 'ishangi'
                    ? 'bg-[#002F56] text-white shadow-xs'
                    : 'text-[#1c4634] hover:bg-white/60 hover:text-[#002F56]'
                }`}
              >
                {copy.filterIshangi} ({ishangiCount})
              </button>
            )}
          </div>
        </div>

        {/* Product Grid */}
        {visibleProducts.length === 0 ? (
          <div className="rounded-2xl border border-[#bddfc8] bg-[#f7fcf9] p-10 text-center text-sm text-[#2d5743]">
            {copy.emptyState}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6 items-stretch">
            {visibleProducts.map((product) => {
              const name = getStrictText(product.name, language, true) || product.sku;
              const shortDesc =
                getStrictText(product.shortSummary, language, true) ||
                getStrictText(product.description, language, true);
              const categoryName = categoryNameMap.get(product.categoryId) || '';
              const imgUrl = product.images?.[0] || '';
              const hasValidImg = Boolean(imgUrl && !failedImages[imgUrl]);
              const hasPrice = Number(product.retailPriceRwf) > 0;
              const isBrochureImg = imgUrl.startsWith('/assets/pdf-products/');

              return (
                <article
                  key={product.id}
                  className="group flex flex-col h-full rounded-2xl bg-[#fcfffd] border border-[#c3e2cc] overflow-hidden shadow-xs hover:shadow-lg hover:-translate-y-0.5 hover:border-[#0b663d]/50 transition-all duration-200"
                >
                  {/* 1. Original Product Photograph */}
                  <button
                    type="button"
                    onClick={() => setIcyoUvuraProduct(product)}
                    aria-label={`${name} — ${copy.icyoUvura}`}
                    className="relative aspect-[4/3] w-full bg-[#f1f9f3] border-b border-[#d5ecdc] overflow-hidden flex items-center justify-center p-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0b663d]"
                  >
                    {hasValidImg ? (
                      <img
                        src={imgUrl}
                        alt={name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setFailedImages((prev) =>
                            prev[imgUrl] ? prev : { ...prev, [imgUrl]: true }
                          )
                        }
                        className={`w-full h-full rounded-lg transition-transform duration-300 group-hover:scale-[1.03] ${
                          isBrochureImg ? 'object-contain bg-white' : 'object-cover'
                        }`}
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-2 text-center px-4 text-[#47755a]">
                        <div className="w-12 h-12 rounded-full bg-[#e0f2e6] flex items-center justify-center">
                          <Package className="w-6 h-6 text-[#0b663d] stroke-[1.6]" />
                        </div>
                        <span className="text-xs font-medium">{copy.photoPending}</span>
                      </div>
                    )}
                  </button>

                  {/* Card Content */}
                  <div className="flex flex-col flex-1 p-4 sm:p-5">
                    {/* Quiet unboxed metadata line */}
                    {(categoryName || product.sku) && (
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#3b6a50] truncate mb-1">
                        {categoryName && <span className="truncate">{categoryName}</span>}
                        {categoryName && product.sku && <span aria-hidden="true">·</span>}
                        {product.sku && <span className="font-mono-num shrink-0">{product.sku}</span>}
                      </div>
                    )}

                    {/* 2. Medicine Name */}
                    <h3 className="text-base sm:text-[17px] font-semibold text-[#002F56] leading-snug line-clamp-2">
                      {name}
                    </h3>

                    {/* Short Description */}
                    {shortDesc && (
                      <p className="mt-1.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed line-clamp-2">
                        {shortDesc}
                      </p>
                    )}

                    {/* Price + ICYO UVURA + BUY NOW anchored cleanly at bottom */}
                    <div className="mt-auto pt-4 space-y-2.5">
                      {/* 3. Bold Clickable Selling Price */}
                      <div className="pt-3 border-t border-[#e0efe4]">
                        <button
                          type="button"
                          onClick={() => onBuyNow(product)}
                          title={copy.clickToBuyHint}
                          className="group/price inline-flex items-baseline gap-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eda100] rounded"
                        >
                          <span className="text-xl font-bold font-mono-num tracking-tight text-[#002F56] group-hover/price:text-[#0b663d] group-hover/price:underline underline-offset-4 decoration-[#eda100] decoration-2 transition-colors">
                            {hasPrice
                              ? formatMoney(product.retailPriceRwf, currency)
                              : copy.priceOnRequest}
                          </span>
                        </button>
                      </div>

                      {/* 4. "ICYO UVURA" Link */}
                      <div>
                        <button
                          type="button"
                          onClick={() => setIcyoUvuraProduct(product)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#0b663d] hover:text-[#002F56] hover:underline underline-offset-2 transition-colors cursor-pointer"
                        >
                          <Info className="w-3.5 h-3.5 shrink-0" />
                          <span>{copy.icyoUvura}</span>
                        </button>
                      </div>

                      {/* 5. BUY NOW Button */}
                      <button
                        type="button"
                        onClick={() => onBuyNow(product)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#eda100] text-[#001631] text-sm font-bold tracking-wide hover:bg-[#fcd34d] active:scale-[0.99] transition-all duration-150 cursor-pointer whitespace-nowrap"
                      >
                        <ShoppingBag className="w-4 h-4 shrink-0" />
                        <span>{hasPrice ? copy.buyNow : copy.requestQuote}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* ICYO UVURA Details Modal */}
      <IcyoUvuraModal
        product={icyoUvuraProduct}
        onClose={() => setIcyoUvuraProduct(null)}
        language={language}
        currency={currency}
        onBuyNow={onBuyNow}
        onOpenFullPage={onOpenProductDetail}
      />
    </section>
  );
}
