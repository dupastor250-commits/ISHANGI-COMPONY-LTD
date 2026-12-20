import { useState } from 'react';
import { GitCompareArrows, Plus } from 'lucide-react';
import type { Category, Currency, Language } from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { formatMoney, getStrictText, hasStrictText, TRANSLATIONS } from '../i18n.ts';

interface ProductCardProps {
  product: PublicProduct;
  category?: Category;
  language: Language;
  currency: Currency;
  isCompared: boolean;
  onToggleCompare: (productId: string) => void;
  onOpenDetail: (product: PublicProduct) => void;
  onAddToCart: (product: PublicProduct) => void;
}

export function ProductCard({
  product,
  category,
  language,
  currency,
  isCompared,
  onToggleCompare,
  onOpenDetail,
  onAddToCart,
}: ProductCardProps) {
  const t = TRANSLATIONS[language];
  const [imgFailed, setImgFailed] = useState(false);

  const primaryImage = product.images[0] || '';
  const isBrochureAsset =
    primaryImage.startsWith('/assets/aistudio/') || primaryImage.startsWith('/assets/pdf-products/');
  const name = getStrictText(product.name, language, true);
  const summary = getStrictText(product.shortSummary, language, false);
  const ingredients = hasStrictText(product.ingredients, language)
    ? getStrictText(product.ingredients, language, false)
    : '';
  const packageSize = (product.packageSize || '').trim();
  const catName = category ? getStrictText(category.name, language, true) : '';
  const inStock = product.available && product.totalStock > 0;
  const isRx = Boolean(product.requiresPrescription);
  const hasPrice = product.retailPriceRwf > 0;

  return (
    <article className="group flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs transition-all duration-200 hover:border-[#002F56]/40 hover:shadow-lg">
      {primaryImage && !imgFailed && (
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="relative aspect-[4/3] w-full overflow-hidden bg-[#F8FAFC] border-b border-slate-200 text-left focus-visible:outline-none"
        >
          <img
            src={primaryImage}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full transition-transform duration-200 ease-out group-hover:scale-[1.02] ${
              isBrochureAsset ? 'object-contain bg-white p-2.5' : 'object-cover'
            }`}
          />
        </button>
      )}

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B] mb-2">
          {catName && <span className="font-semibold text-[#A16207]">{catName}</span>}
          {catName && <span aria-hidden="true">·</span>}
          <span className={isRx ? 'font-semibold text-[#A16207]' : 'text-[#64748B]'}>
            {isRx ? t.rxBadgeShort : t.otcBadgeShort}
          </span>
          <span aria-hidden="true">·</span>
          <span className={`font-mono-num font-medium ${inStock ? 'text-[#002F56]' : 'text-red-700'}`}>
            {inStock ? `${t.inStock} (${product.totalStock})` : t.outOfStock}
          </span>
        </div>

        <h3 className="text-lg font-semibold text-[#002F56] leading-snug mb-1.5">
          <button
            type="button"
            onClick={() => onOpenDetail(product)}
            className="text-left hover:text-[#00447B] transition-colors focus-visible:outline-none focus-visible:underline"
          >
            {name}
          </button>
        </h3>

        <p className="text-sm leading-relaxed text-[#475569] line-clamp-2 mb-3">{summary}</p>

        {(ingredients || packageSize) && (
          <div className="text-xs text-[#475569] space-y-1 mb-3">
            {ingredients && (
              <p className="line-clamp-1">
                <span className="text-[#002F56] font-medium">{t.ingredientsLabel}: </span>
                {ingredients}
              </p>
            )}
            {packageSize && (
              <p className="font-mono-num">
                <span className="text-[#002F56] font-medium">{t.sizeLabel}: </span>
                {packageSize}
              </p>
            )}
          </div>
        )}

        <div className="flex-1" />

        {product.isDemoEntry && (
          <p className="text-[11px] text-[#A16207] mb-2.5">{t.demoNotice}</p>
        )}

        <div className="pt-3.5 border-t border-slate-200 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 min-w-0">
              <div className="text-[11px] font-medium text-[#64748B] truncate">{t.retailPrice}</div>
              <div
                className={`font-semibold font-mono-num leading-tight mt-0.5 truncate ${
                  hasPrice ? 'text-sm sm:text-base text-[#002F56]' : 'text-xs text-[#A16207]'
                }`}
              >
                {hasPrice ? formatMoney(product.retailPriceRwf, currency) : t.priceNotSet}
              </div>
            </div>
            <div className="rounded-xl border border-[#EDA100]/40 bg-[#FEF9EC] px-3 py-2 min-w-0">
              <div className="text-[11px] font-medium text-[#A16207] truncate">{t.wholesalePrice}</div>
              <div className="font-semibold font-mono-num leading-tight mt-0.5 text-sm sm:text-base text-[#A16207] truncate">
                {product.wholesalePriceRwf !== null && product.wholesalePriceRwf > 0
                  ? formatMoney(product.wholesalePriceRwf, currency)
                  : '—'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleCompare(product.id)}
              title={isCompared ? t.comparing : t.compare}
              aria-label={isCompared ? t.comparing : t.compare}
              className={`p-2 rounded-full border text-xs transition-colors shrink-0 ${
                isCompared
                  ? 'border-[#002F56] bg-[#002F56] text-white'
                  : 'border-slate-200 text-[#475569] hover:border-[#002F56] hover:text-[#002F56]'
              }`}
            >
              <GitCompareArrows className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenDetail(product)}
              className="flex-1 px-3 py-2 rounded-full border border-slate-300 bg-[#F8FAFC] text-xs font-semibold text-[#002F56] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap"
            >
              {t.viewDetails}
            </button>
            <button
              type="button"
              disabled={!inStock}
              onClick={() => onAddToCart(product)}
              className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-full bg-[#EDA100] text-[#001631] text-xs font-semibold hover:bg-[#FCD34D] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>{t.addToOrder}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
