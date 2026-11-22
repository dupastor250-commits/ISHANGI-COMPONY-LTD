import { useMemo, useState } from 'react';
import { Printer, Search, X } from 'lucide-react';
import type { Category, Currency, Language } from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { formatMoney, getStrictText, TRANSLATIONS } from '../i18n.ts';
import { ProductCard } from './ProductCard.tsx';

interface CatalogSectionProps {
  products: PublicProduct[];
  categories: Category[];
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

export function CatalogSection({
  products,
  categories,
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
  const [inStockOnly, setInStockOnly] = useState(false);
  const [maxPriceRwf, setMaxPriceRwf] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [showCompareModal, setShowCompareModal] = useState(false);

  const PAGE_SIZE = 9;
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
      if (inStockOnly && (!p.available || p.totalStock <= 0)) return false;
      if (p.retailPriceRwf > effectiveMaxPrice) return false;
      if (q) {
        const hay = [
          p.name[language] || '',
          p.sku,
          p.shortSummary[language] || '',
          p.medicalUse?.[language] || '',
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
  }, [products, selectedCategoryId, inStockOnly, effectiveMaxPrice, search, sortBy, language]);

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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#112419]">{t.navProducts}</h1>
          <p className="text-base text-[#4C6255] mt-2 max-w-2xl">{t.featuredSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {comparedProducts.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="px-4 py-2 rounded-lg border border-[#0284C7] bg-[#EFF6FF] text-[#0284C7] text-xs font-semibold hover:bg-blue-100 whitespace-nowrap shrink-0"
            >
              {t.compare} ({comparedProducts.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#CBD8CE] bg-white text-xs font-semibold text-[#112419] hover:bg-[#F3F6F4] whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t.downloadCatalog}</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-[#DCE6DF] rounded-xl p-4 sm:p-5 space-y-4 no-print">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#5B7063] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t.searchProductsPlaceholder}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD8CE] text-sm focus:outline-none focus:border-[#14532D]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedCategoryId}
              onChange={(e) => {
                onSelectCategoryId(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD8CE] text-sm bg-white"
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
              className="w-full px-3 py-2 rounded-lg border border-[#CBD8CE] text-sm bg-white"
            >
              <option value="featured">{t.sortFeatured}</option>
              <option value="price_asc">{t.sortPriceAsc}</option>
              <option value="price_desc">{t.sortPriceDesc}</option>
            </select>
          </div>

          <div className="md:col-span-2 flex items-center">
            <label className="inline-flex items-center gap-2 text-sm text-[#112419] cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  setInStockOnly(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-[#CBD8CE] text-[#14532D] focus:ring-[#14532D]"
              />
              <span>{t.inStockOnly}</span>
            </label>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E6EDE8] text-xs text-[#4C6255]">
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
              className="flex-1 accent-[#14532D]"
            />
            <span className="font-mono-num font-semibold text-[#112419]">
              {formatMoney(effectiveMaxPrice, currency)}
            </span>
          </div>
          <div className="font-mono-num">
            {filteredProducts.length} / {products.length}
          </div>
        </div>
      </div>

      {/* Catalog Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-medium text-[#112419]">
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
              setInStockOnly(false);
              setMaxPriceRwf(0);
              setPage(1);
            }}
            className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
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
                className="px-3 py-1.5 rounded-lg border border-[#CBD8CE] text-xs font-semibold disabled:opacity-40 hover:bg-[#F3F6F4]"
              >
                {language === 'rw' ? 'Ahabanza' : language === 'fr' ? 'Précédent' : 'Prev'}
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono-num font-semibold border ${
                    pNum === safePage
                      ? 'bg-[#14532D] text-white border-[#14532D]'
                      : 'bg-white text-[#112419] border-[#CBD8CE] hover:bg-[#F3F6F4]'
                  }`}
                >
                  {pNum}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-[#CBD8CE] text-xs font-semibold disabled:opacity-40 hover:bg-[#F3F6F4]"
              >
                {language === 'rw' ? 'Ibikurikira' : language === 'fr' ? 'Suivant' : 'Next'}
              </button>
            </div>
          )}
        </>
      )}

      {/* Recently Viewed Shelf */}
      {recentlyViewed.length > 0 && (
        <section className="pt-8 border-t border-[#DCE6DF] no-print">
          <h3 className="text-lg font-semibold text-[#112419] mb-4">{t.recentlyViewed}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentlyViewed.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenDetail(item)}
                className="flex items-center gap-3 p-3 bg-white border border-[#DCE6DF] rounded-xl text-left hover:border-[#14532D]"
              >
                <img
                  src={item.images[0]}
                  alt={getStrictText(item.name, language, true)}
                  referrerPolicy="no-referrer"
                  className="w-14 h-12 rounded-lg object-cover bg-[#F3F6F4] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#112419] truncate">
                    {getStrictText(item.name, language, true)}
                  </div>
                  <div className="text-xs text-[#4C6255] font-mono-num">
                    {formatMoney(item.retailPriceRwf, currency)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Comparison Modal */}
      {showCompareModal && comparedProducts.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl border border-[#DCE6DF] max-w-4xl w-full max-h-[85vh] overflow-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E6EDE8] pb-3">
              <h3 className="text-xl font-semibold text-[#112419]">
                {language === 'rw'
                  ? 'Kugereranya Imiti'
                  : language === 'fr'
                    ? 'Comparaison des Médicaments'
                    : 'Product Comparison'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="p-1.5 rounded-lg hover:bg-[#F3F6F4]"
                aria-label={t.closeLabel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE6DF]">
                    <th className="py-2 pr-4 text-[#4C6255] font-medium">
                      {language === 'rw' ? 'Ikiranga' : language === 'fr' ? 'Caractéristique' : 'Attribute'}
                    </th>
                    {comparedProducts.map((p) => (
                      <th key={p.id} className="py-2 px-3 font-semibold text-[#112419]">
                        {getStrictText(p.name, language, true)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6EDE8]">
                  <tr>
                    <td className="py-2.5 pr-4 text-[#4C6255]">{t.skuLabel}</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-3 font-mono-num">{p.sku}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[#4C6255]">{t.retailPrice}</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-3 font-mono-num font-semibold">
                        {formatMoney(p.retailPriceRwf, currency)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[#4C6255]">{t.wholesalePrice}</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-3 font-mono-num text-[#166534]">
                        {p.wholesalePriceRwf !== null ? formatMoney(p.wholesalePriceRwf, currency) : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[#4C6255]">{t.sizeLabel}</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-3 font-mono-num">{p.packageSize}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[#4C6255]">{t.packagingLabel}</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-3">{getStrictText(p.packaging, language, true)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[#4C6255]">{t.inStock}</td>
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
  );
}
