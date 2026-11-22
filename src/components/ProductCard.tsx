import { useState } from 'react';
import { GitCompareArrows, Leaf, Plus, Eye } from 'lucide-react';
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
  const name = getStrictText(product.name, language, true);
  const summary = getStrictText(product.shortSummary, language, false);
  const medicalUse = hasStrictText(product.medicalUse, language)
    ? getStrictText(product.medicalUse, language, false)
    : '';
  const catName = category ? getStrictText(category.name, language, true) : '';
  const inStock = product.available && product.totalStock > 0;

  return (
    <article className="group flex flex-col bg-white border border-[#DCE6DF] rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#F3F6F4] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D]"
      >
        {primaryImage && !imgFailed ? (
          <img
            src={primaryImage}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#ECF2EE] to-[#DCE6DF] text-[#14532D]">
            <Leaf className="w-8 h-8 mb-2 opacity-75" />
            <span className="text-xs font-medium">{name}</span>
          </div>
        )}
      </button>

      <div className="flex flex-1 flex-col p-5">
        {/* Zero-pill metadata line */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#4C6255] mb-2">
          <span className="text-[#0284C7] font-medium">{catName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">{product.packageSize}</span>
          <span aria-hidden="true">·</span>
          <span className={inStock ? 'text-[#166534] font-medium' : 'text-[#991B1B] font-medium'}>
            {inStock ? `${t.inStock} (${product.totalStock})` : t.outOfStock}
          </span>
        </div>

        <h3 className="text-lg font-semibold text-[#112419] leading-snug mb-1.5">
          <button
            type="button"
            onClick={() => onOpenDetail(product)}
            className="text-left hover:text-[#14532D] transition-colors focus-visible:outline-none focus-visible:underline"
          >
            {name}
          </button>
        </h3>

        <p className="text-sm text-[#4C6255] line-clamp-2 mb-2">{summary}</p>

        {medicalUse && (
          <p className="text-xs text-[#14532D] line-clamp-1 mb-3 font-medium">
            {t.medicalUseLabel}: {medicalUse}
          </p>
        )}

        <div className="flex-1" />

        {product.isDemoEntry && (
          <p className="text-[11px] text-[#0284C7] mb-3">{t.demoNotice}</p>
        )}

        <div className="pt-3 border-t border-[#E6EDE8] flex items-end justify-between gap-3">
          <div>
            <div className="text-[11px] text-[#5B7063]">{t.retailPrice}</div>
            <div className="text-base font-semibold text-[#112419] font-mono-num">
              {formatMoney(product.retailPriceRwf, currency)}
            </div>
            {product.wholesalePriceRwf !== null && (
              <div className="text-xs text-[#166534] font-mono-num">
                {t.wholesalePrice}: {formatMoney(product.wholesalePriceRwf, currency)}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleCompare(product.id)}
              title={isCompared ? t.comparing : t.compare}
              aria-label={isCompared ? t.comparing : t.compare}
              className={`p-2 rounded-lg border text-xs transition-colors ${
                isCompared
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#DCE6DF] text-[#4C6255] hover:border-[#14532D] hover:text-[#14532D]'
              }`}
            >
              <GitCompareArrows className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenDetail(product)}
              title={t.viewDetails}
              aria-label={t.viewDetails}
              className="p-2 rounded-lg border border-[#DCE6DF] text-[#4C6255] hover:border-[#14532D] hover:text-[#14532D] transition-colors"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!inStock}
              onClick={() => onAddToCart(product)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#14532D] text-white text-xs font-medium hover:bg-[#0F3F22] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.addToOrder}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
