import { useMemo, useState } from 'react';
import { MessageCircle, Printer, Search, ShieldAlert, X } from 'lucide-react';
import type { Category, Currency, Language } from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { buildWhatsAppUrl, formatMoney, getStrictText, TRANSLATIONS } from '../i18n.ts';
import { ProductCard } from './ProductCard.tsx';
import { PAGE_SUMMARIES } from '../lib/pageSummaries.ts';
import { PageSummaryBanner } from './PageSummaryBanner.tsx';

interface CatalogSectionProps {
  products: PublicProduct[];
  categories: Category[];
  whatsappNumber: string;
  language: Language;
  currency: Currency;
  selectedCategoryId: string;
  onSelectCategoryId: (id: string) => void;
  comparedIds: string[];
  onToggleCompare: (productId: string) => void;
  recentlyViewedIds: string[];
  onOpenDetail: (product: PublicProduct) => void;
  onAddToCart: (product: PublicProduct) => void;
}

const OFFICIAL_PRICE_LIST_SKUS = [
  'ISH-TH-004',
  'ISH-TH-013',
  'ISH-HW-007',
  'ISH-TH-012',
  'ISH-HS-014',
  'ISH-HW-003',
  'ISH-HW-008',
  'ISH-HS-002',
  'ISH-HS-016',
  'ISH-HW-001',
  'ISH-HS-015',
  'ISH-HS-017',
  'ISH-GW-018',
  'ISH-HW-019',
  'ISH-HS-010',
  'ISH-HS-006',
  'ISH-HS-011',
];

export function CatalogSection({
  products,
  categories,
  whatsappNumber,
  language,
  currency,
  selectedCategoryId,
  onSelectCategoryId,
  comparedIds,
  onToggleCompare,
  recentlyViewedIds,
  onOpenDetail,
  onAddToCart,
}: CatalogSectionProps) {
  const t = TRANSLATIONS[language];
  const [search, setSearch] = useState('');
  const [rxFilter, setRxFilter] = useState<'all' | 'otc' | 'rx'>('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [maxPriceRwf, setMaxPriceRwf] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [failedRecentImages, setFailedRecentImages] = useState<Record<string, boolean>>({});

  const PAGE_SIZE = 30;
  const [page, setPage] = useState(1);

  const highestPrice = useMemo(
    () => Math.max(20000, ...products.map((p) => p.retailPriceRwf)),
    [products]
  );

  const effectiveMaxPrice = maxPriceRwf > 0 ? maxPriceRwf : highestPrice;

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategoryId && p.categoryId !== selectedCategoryId) return false;
      if (rxFilter === 'otc' && p.requiresPrescription) return false;
      if (rxFilter === 'rx' && !p.requiresPrescription) return false;
      if (inStockOnly && (!p.available || p.totalStock <= 0)) return false;
      if (p.retailPriceRwf > effectiveMaxPrice) return false;
      if (q) {
        const hay = [
          p.name.en || '',
          p.name.rw || '',
          p.name.fr || '',
          p.sku,
          p.shortSummary[language] || '',
          p.description?.[language] || '',
          p.medicalUse?.[language] || '',
          p.ingredients?.[language] || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'price_asc') return a.retailPriceRwf - b.retailPriceRwf;
      if (sortBy === 'price_desc') return b.retailPriceRwf - a.retailPriceRwf;
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return getStrictText(a.name, language, true).localeCompare(getStrictText(b.name, language, true));
    });
    return list;
  }, [products, selectedCategoryId, rxFilter, inStockOnly, effectiveMaxPrice, search, sortBy, language]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = useMemo(
    () => filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredProducts, safePage]
  );

  const comparedProducts = useMemo(
    () => products.filter((p) => comparedIds.includes(p.id)),
    [products, comparedIds]
  );

  const recentlyViewed = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is PublicProduct => Boolean(p)),
    [recentlyViewedIds, products]
  );

  const officialPriceListProducts = useMemo(() => {
    const bySku = new Map(products.map((p) => [p.sku, p]));
    return OFFICIAL_PRICE_LIST_SKUS.map((sku) => bySku.get(sku)).filter(
      (p): p is PublicProduct => Boolean(p && p.retailPriceRwf > 0)
    );
  }, [products]);

  return (
    <div className="bg-[#F8FAFC] text-[#002F56]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <PageSummaryBanner
          eyebrow={t.navPharmacy}
          title={t.navProducts}
          summary={PAGE_SUMMARIES[language].catalog.summary}
          bullets={PAGE_SUMMARIES[language].catalog.bullets}
          actions={
            <div className="flex flex-wrap items-center gap-2.5 no-print">
              <a
                href={buildWhatsAppUrl(whatsappNumber, t.consultationGreeting)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-slate-300 text-[#A16207] text-xs font-semibold hover:bg-[#F1F5F9] whitespace-nowrap shrink-0 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#002F56]" />
                <span>{t.consultPharmacist}</span>
              </a>

              {comparedProducts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCompareModal(true)}
                  className="px-4 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-xs font-semibold hover:bg-[#FCD34D] whitespace-nowrap shrink-0 transition-colors"
                >
                  {t.compare} ({comparedProducts.length})
                </button>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-[#002F56] hover:border-[#002F56] whitespace-nowrap shrink-0 transition-colors"
              >
                <Printer className="w-3.5 h-3.5 text-[#002F56]" />
                <span>{t.downloadCatalog}</span>
              </button>
            </div>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 no-print">
          <div className="lg:col-span-7 rounded-2xl bg-[#F1F5F9] border border-[#002F56]/25 px-4 py-3 flex items-start gap-2.5 text-xs text-[#002F56] leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#002F56]" />
            <span>{t.rxSafetyBanner}</span>
          </div>
          <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 px-4 py-3 flex items-center text-xs font-medium text-[#A16207]">
            {t.demoPricesNotice}
          </div>
        </div>

        <div className="shelf-scroll flex items-center gap-2 overflow-x-auto pb-1.5 no-print">
          <button
            type="button"
            onClick={() => {
              onSelectCategoryId('');
              setPage(1);
            }}
            className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              selectedCategoryId === ''
                ? 'bg-[#002F56] text-white border-[#002F56]'
                : 'bg-white text-[#475569] border-slate-200 hover:border-[#002F56] hover:text-[#002F56]'
            }`}
          >
            {t.allCategories} ({products.length})
          </button>
          {categories.map((cat) => {
            const count = products.filter((p) => p.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onSelectCategoryId(cat.id);
                  setPage(1);
                }}
                className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategoryId === cat.id
                    ? 'bg-[#002F56] text-white border-[#002F56]'
                    : 'bg-white text-[#475569] border-slate-200 hover:border-[#002F56] hover:text-[#002F56]'
                }`}
              >
                {getStrictText(cat.name, language, true)} ({count})
              </button>
            );
          })}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-md no-print">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t.searchProductsPlaceholder}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={selectedCategoryId}
                onChange={(e) => {
                  onSelectCategoryId(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-[#F8FAFC] text-[#002F56] focus:outline-none focus:border-[#002F56]"
              >
                <option value="">{t.allCategories}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {getStrictText(cat.name, language, true)}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as any);
                  setPage(1);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-[#F8FAFC] text-[#002F56] focus:outline-none focus:border-[#002F56]"
              >
                <option value="featured">{t.sortFeatured}</option>
                <option value="price_asc">{t.sortPriceAsc}</option>
                <option value="price_desc">{t.sortPriceDesc}</option>
              </select>
            </div>

            <div className="md:col-span-2 flex items-center">
              <label className="inline-flex items-center gap-2 text-sm text-[#002F56] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => {
                    setInStockOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="rounded border-slate-200 bg-[#F8FAFC] accent-[#002F56]"
                />
                <span>{t.inStockOnly}</span>
              </label>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-slate-200 text-xs text-[#475569]">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: t.rxFilterAll },
                  { id: 'otc', label: t.rxFilterOtc },
                  { id: 'rx', label: t.rxFilterRx },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setRxFilter(tab.id);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-full font-semibold border transition-colors ${
                    rxFilter === tab.id
                      ? 'bg-[#002F56] text-white border-[#002F56]'
                      : 'bg-[#F8FAFC] text-[#475569] border-slate-200 hover:border-[#002F56] hover:text-[#002F56]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 flex-1 max-w-md">
              <span className="whitespace-nowrap">{t.maxPriceLabel}:</span>
              <input
                type="range"
                min={1000}
                max={highestPrice}
                step={500}
                value={effectiveMaxPrice}
                onChange={(e) => {
                  setMaxPriceRwf(Number(e.target.value));
                  setPage(1);
                }}
                className="flex-1 accent-[#002F56]"
              />
              <span className="font-mono-num font-semibold text-[#002F56]">
                {formatMoney(effectiveMaxPrice, currency)}
              </span>
            </div>

            <div className="font-mono-num font-semibold text-[#A16207]">
              {filteredProducts.length} / {products.length}
            </div>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
            <p className="text-base font-medium text-[#002F56]">
              {language === 'rw'
                ? 'Nta muti uhuye n’ibyo wahisemo.'
                : language === 'fr'
                  ? 'Aucun médicament ne correspond à vos filtres.'
                  : 'No medicines match your current filters.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                onSelectCategoryId('');
                setRxFilter('all');
                setInStockOnly(false);
                setMaxPriceRwf(0);
                setPage(1);
              }}
              className="px-6 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-xs font-semibold hover:bg-[#FCD34D] transition-colors"
            >
              {language === 'rw' ? 'Ongera Ushake' : language === 'fr' ? 'Réinitialiser' : 'Reset Filters'}
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedProducts.map((prod) => (
                <ProductCard
                  key={prod.id}
                  product={prod}
                  category={categories.find((c) => c.id === prod.categoryId)}
                  language={language}
                  currency={currency}
                  isCompared={comparedIds.includes(prod.id)}
                  onToggleCompare={onToggleCompare}
                  onOpenDetail={onOpenDetail}
                  onAddToCart={onAddToCart}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-4 no-print">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-4 py-2 rounded-full border border-slate-200 bg-white text-xs font-semibold disabled:opacity-40 hover:border-[#002F56] text-[#002F56]"
                >
                  {language === 'rw' ? 'Ahabanza' : language === 'fr' ? 'Précédent' : 'Prev'}
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setPage(pNum)}
                    className={`px-3.5 py-2 rounded-full text-xs font-mono-num font-semibold border ${
                      pNum === safePage
                        ? 'bg-[#002F56] text-white border-[#002F56]'
                        : 'bg-white text-[#002F56] border-slate-200 hover:border-[#002F56]'
                    }`}
                  >
                    {pNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-4 py-2 rounded-full border border-slate-200 bg-white text-xs font-semibold disabled:opacity-40 hover:border-[#002F56] text-[#002F56]"
                >
                  {language === 'rw' ? 'Ibikurikira' : language === 'fr' ? 'Suivant' : 'Next'}
                </button>
              </div>
            )}
          </>
        )}

        {officialPriceListProducts.length > 0 && (
          <section className="pt-8 border-t border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-semibold text-[#002F56]">
                  {language === 'rw'
                    ? 'Urutonde rw’Ibiciro (RWF)'
                    : language === 'fr'
                      ? 'Liste Officielle des Prix (RWF)'
                      : 'Official Product Price List (RWF)'}
                </h2>
                <p className="text-sm text-[#475569] mt-0.5">
                  {language === 'rw'
                    ? 'Ibiciro bisanzwe n’iby’abaranguzi mu mafaranga y’u Rwanda (RWF).'
                    : language === 'fr'
                      ? 'Prix de détail et tarifs de gros en francs rwandais (RWF).'
                      : 'Retail selling prices and wholesale rates in Rwandan Francs (RWF).'}
                </p>
              </div>
              <span className="text-xs font-mono-num font-semibold text-[#A16207]">
                {officialPriceListProducts.length}{' '}
                {language === 'rw' ? 'imiti' : language === 'fr' ? 'produits' : 'products'}
              </span>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="bg-[#002F56] text-white text-xs uppercase tracking-wider">
                      <th className="py-3.5 px-4 font-semibold w-12">#</th>
                      <th className="py-3.5 px-4 font-semibold">
                        {language === 'rw' ? 'Izina ry’Umuti' : language === 'fr' ? 'Produit' : 'Product Name'}
                      </th>
                      <th className="py-3.5 px-4 font-semibold text-right whitespace-nowrap">
                        {t.retailPrice} (RWF)
                      </th>
                      <th className="py-3.5 px-4 font-semibold text-right whitespace-nowrap bg-[#001F3A]">
                        {t.wholesalePrice} (RWF)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {officialPriceListProducts.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="hover:bg-[#F8FAFC] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono-num text-[#64748B]">{idx + 1}</td>
                        <td className="py-3 px-4 font-medium text-[#002F56]">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(item)}
                            className="text-left hover:text-[#00447B] hover:underline focus-visible:outline-none focus-visible:underline"
                          >
                            {getStrictText(item.name, language, true)}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#002F56] whitespace-nowrap">
                          {formatMoney(item.retailPriceRwf, 'RWF')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#A16207] bg-[#FEF9EC]/60 whitespace-nowrap">
                          {item.wholesalePriceRwf !== null && item.wholesalePriceRwf > 0
                            ? formatMoney(item.wholesalePriceRwf, 'RWF')
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {recentlyViewed.length > 0 && (
          <section className="pt-8 border-t border-slate-200 no-print">
            <h3 className="text-lg font-semibold text-[#002F56] mb-4">{t.recentlyViewed}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recentlyViewed.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenDetail(item)}
                  className="flex items-center gap-3 p-3.5 bg-white border border-slate-200 rounded-2xl text-left hover:border-[#002F56] transition-colors shadow-sm"
                >
                  {item.images[0] && !failedRecentImages[item.id] && (
                    <img
                      src={item.images[0]}
                      alt={getStrictText(item.name, language, true)}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedRecentImages((prev) => ({ ...prev, [item.id]: true }))}
                      className={`w-14 h-12 rounded-xl shrink-0 border border-slate-200 ${
                        item.images[0]?.startsWith('/assets/pdf-products/') ||
                        item.images[0]?.startsWith('/assets/aistudio/')
                          ? 'object-contain bg-white p-0.5'
                          : 'object-cover bg-[#F1F5F9]'
                      }`}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#002F56] truncate">
                      {getStrictText(item.name, language, true)}
                    </div>
                    <div className="text-xs text-[#A16207] font-mono-num font-semibold">
                      {item.retailPriceRwf > 0 ? formatMoney(item.retailPriceRwf, currency) : t.priceNotSet}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {showCompareModal && comparedProducts.length > 0 && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#001631]/65 backdrop-blur-xs p-4">
            <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[85vh] overflow-auto p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-xl font-semibold text-[#002F56]">
                  {language === 'rw'
                    ? 'Kugereranya Imiti'
                    : language === 'fr'
                      ? 'Comparaison des Médicaments'
                      : 'Product Comparison'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCompareModal(false)}
                  className="p-1.5 rounded-full hover:bg-[#F1F5F9] text-[#475569] hover:text-[#002F56]"
                  aria-label={t.closeLabel}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="py-2 pr-4 text-[#475569] font-medium">
                        {language === 'rw' ? 'Ikiranga' : language === 'fr' ? 'Caractéristique' : 'Attribute'}
                      </th>
                      {comparedProducts.map((p) => (
                        <th key={p.id} className="py-2 px-3 font-semibold text-[#002F56]">
                          {getStrictText(p.name, language, true)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-[#002F56]">
                    <tr>
                      <td className="py-2.5 pr-4 text-[#475569]">{t.skuLabel}</td>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="py-2.5 px-3 font-mono-num">{p.sku}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-[#475569]">{t.retailPrice}</td>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="py-2.5 px-3 font-mono-num font-semibold text-[#002F56]">
                          {p.retailPriceRwf > 0 ? formatMoney(p.retailPriceRwf, currency) : t.priceNotSet}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-[#475569]">{t.wholesalePrice}</td>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="py-2.5 px-3 font-mono-num text-[#A16207]">
                          {p.wholesalePriceRwf !== null && p.wholesalePriceRwf > 0
                            ? formatMoney(p.wholesalePriceRwf, currency)
                            : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-[#475569]">{t.sizeLabel}</td>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="py-2.5 px-3 font-mono-num">
                          {(p.packageSize || '').trim() || '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-[#475569]">{t.packagingLabel}</td>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="py-2.5 px-3">{getStrictText(p.packaging, language, true)}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-[#475569]">{t.inStock}</td>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="py-2.5 px-3 font-mono-num">{p.totalStock}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
