import { useEffect } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowUpRight,
  ClipboardList,
  Leaf,
  Package,
  ShoppingBag,
  Stethoscope,
  X,
} from 'lucide-react';
import type { Currency, Language } from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { formatMoney, getStrictText } from '../i18n.ts';

interface IcyoUvuraModalProps {
  product: PublicProduct | null;
  onClose: () => void;
  language: Language;
  currency: Currency;
  onBuyNow: (product: PublicProduct) => void;
  onOpenFullPage?: (product: PublicProduct) => void;
}

const MODAL_COPY: Record<
  Language,
  {
    badge: string;
    intendedUse: string;
    description: string;
    ingredients: string;
    usage: string;
    precautions: string;
    storage: string;
    noVerifiedDetails: string;
    adviceNote: string;
    buyNow: string;
    requestQuote: string;
    fullDetails: string;
    close: string;
    priceOnRequest: string;
    retailPrice: string;
    photoPending: string;
  }
> = {
  rw: {
    badge: 'ICYO UVURA',
    intendedUse: 'Icyo uvura / Akamaro mu buvuzi',
    description: 'Ibisobanuro by’umuti',
    ingredients: 'Ibikigize / Ibimera',
    usage: 'Uko umuti ukoreshwa',
    precautions: 'Ibyitonderwa & Umutekano',
    storage: 'Uko umuti ubikwa',
    noVerifiedDetails:
      'Ibisobanuro birambuye by’icyo uyu muti uvura bizashyirwaho n’ubuyobozi bwa ISHANGI COMPANY LTD. Baza muganga cyangwa umuhanga mu miti mbere yo kuwukoresha.',
    adviceNote:
      'Amakuru agaragara hano akomoka ku makuru yemejwe ari mu bubiko bwa ISHANGI COMPANY LTD. Kurikiza amabwiriza cyangwa usabe inama muganga.',
    buyNow: 'BUY NOW',
    requestQuote: 'Saba Igiciro',
    fullDetails: 'Reba ibindi bisobanuro',
    close: 'Funga',
    priceOnRequest: 'Baza igiciro',
    retailPrice: 'Igiciro',
    photoPending: 'Ifoto iracyategurwa',
  },
  en: {
    badge: 'ICYO UVURA',
    intendedUse: 'Intended use (What it treats)',
    description: 'Product description',
    ingredients: 'Ingredients',
    usage: 'How it is used',
    precautions: 'Important precautions',
    storage: 'Storage instructions',
    noVerifiedDetails:
      'Detailed verified usage information for this medicine will be added by ISHANGI COMPANY LTD administrators. Please consult a doctor or pharmacist before use.',
    adviceNote:
      'All details shown here come directly from verified records stored in the ISHANGI COMPANY LTD catalog. Always follow product directions or consult a doctor.',
    buyNow: 'BUY NOW',
    requestQuote: 'Request Quote',
    fullDetails: 'View full page',
    close: 'Close',
    priceOnRequest: 'Price on request',
    retailPrice: 'Selling price',
    photoPending: 'Photo pending upload',
  },
  fr: {
    badge: 'ICYO UVURA',
    intendedUse: 'Indication prévue (À quoi il sert)',
    description: 'Description du produit',
    ingredients: 'Ingrédients',
    usage: 'Mode d’emploi',
    precautions: 'Précautions importantes',
    storage: 'Conservation',
    noVerifiedDetails:
      'Les informations détaillées vérifiées pour ce médicament seront ajoutées par l’administration ISHANGI COMPANY LTD. Veuillez consulter un médecin ou un pharmacien.',
    adviceNote:
      'Les informations affichées proviennent uniquement des données enregistrées dans le catalogue ISHANGI COMPANY LTD. Suivez les instructions ou consultez un spécialiste.',
    buyNow: 'BUY NOW',
    requestQuote: 'Demander le prix',
    fullDetails: 'Voir la fiche complète',
    close: 'Fermer',
    priceOnRequest: 'Prix sur demande',
    retailPrice: 'Prix de vente',
    photoPending: 'Photo en attente',
  },
};

export function IcyoUvuraModal({
  product,
  onClose,
  language,
  currency,
  onBuyNow,
  onOpenFullPage,
}: IcyoUvuraModalProps) {
  const copy = MODAL_COPY[language];

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const name = getStrictText(product.name, language, true) || product.sku;
  const medicalUse = getStrictText(product.medicalUse, language, true).trim();
  const shortSummary = getStrictText(product.shortSummary, language, true).trim();
  const description = getStrictText(product.description, language, true).trim();
  const ingredients = getStrictText(product.ingredients, language, true).trim();
  const usageInfo = getStrictText(product.usageInfo, language, true).trim();
  const warnings = getStrictText(product.warnings, language, true).trim();
  const storage = getStrictText(product.storageInstructions, language, true).trim();
  const imageSrc = product.images?.[0] || '';
  const hasPrice = Number(product.retailPriceRwf) > 0;
  const displayDesc = description || shortSummary;
  const hasAnyVerified = Boolean(medicalUse || displayDesc || ingredients || usageInfo || warnings || storage);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#001631]/65 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="icyo-uvura-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#f7fcf9] border border-[#b9dfc6] shadow-2xl text-[#002F56]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-5 py-4 sm:px-6 bg-gradient-to-r from-[#002F56] via-[#064350] to-[#0b663d] text-white border-b border-white/15">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#fcd34d]">
              <Stethoscope className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.badge}</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="font-mono-num font-normal text-white/85">{product.sku}</span>
            </div>
            <h3 id="icyo-uvura-title" className="text-xl sm:text-2xl font-semibold text-white leading-tight">
              {name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/15 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Top Product Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pb-5 border-b border-[#cde7d5]">
            <div className="sm:col-span-5 aspect-[4/3] w-full rounded-xl bg-white border border-[#cde7d5] overflow-hidden flex items-center justify-center p-2">
              {imageSrc ? (
                <img
                  src={imageSrc}
                  alt={name}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full rounded-lg ${
                    imageSrc.startsWith('/assets/pdf-products/') ? 'object-contain' : 'object-cover'
                  }`}
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center gap-2 px-3 text-[#4d7a60]">
                  <Package className="w-9 h-9 stroke-[1.5]" />
                  <span className="text-xs font-medium">{copy.photoPending}</span>
                </div>
              )}
            </div>

            <div className="sm:col-span-7 space-y-2.5">
              <div>
                <div className="text-xs font-medium text-[#3c634d]">{copy.retailPrice}</div>
                <div className="text-2xl font-bold font-mono-num text-[#002F56]">
                  {hasPrice ? formatMoney(product.retailPriceRwf, currency) : copy.priceOnRequest}
                </div>
              </div>
              {product.packageSize && (
                <div className="text-xs text-[#3c634d] flex items-center gap-1.5">
                  <span className="font-medium text-[#002F56]">{product.packageSize}</span>
                </div>
              )}
              {shortSummary && shortSummary !== description && (
                <p className="text-sm text-slate-700 leading-relaxed">{shortSummary}</p>
              )}
            </div>
          </div>

          {!hasAnyVerified ? (
            <div className="rounded-xl bg-[#ebf7ef] border border-[#c2e1cc] p-4 text-sm text-[#1e4030] leading-relaxed">
              {copy.noVerifiedDetails}
            </div>
          ) : (
            <div className="space-y-4">
              {medicalUse && (
                <div className="rounded-xl bg-[#e6f5eb] border border-[#bddfc8] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#0b663d]">
                    <Stethoscope className="w-4 h-4 shrink-0" />
                    <span>{copy.intendedUse}</span>
                  </div>
                  <p className="text-sm sm:text-[15px] font-medium text-[#002F56] leading-relaxed">
                    {medicalUse}
                  </p>
                </div>
              )}

              {displayDesc && (
                <div className="space-y-1.5 pb-4 border-b border-[#d4ecdc]">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#3c634d]">
                    <ClipboardList className="w-4 h-4 shrink-0 text-[#0b663d]" />
                    <span>{copy.description}</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{displayDesc}</p>
                </div>
              )}

              {ingredients && (
                <div className="space-y-1.5 pb-4 border-b border-[#d4ecdc]">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#3c634d]">
                    <Leaf className="w-4 h-4 shrink-0 text-[#0b663d]" />
                    <span>{copy.ingredients}</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{ingredients}</p>
                </div>
              )}

              {usageInfo && (
                <div className="space-y-1.5 pb-4 border-b border-[#d4ecdc]">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#3c634d]">
                    <Package className="w-4 h-4 shrink-0 text-[#0b663d]" />
                    <span>{copy.usage}</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{usageInfo}</p>
                </div>
              )}

              {(warnings || storage) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  {warnings && (
                    <div className="rounded-xl bg-[#fef9ec] border border-[#f2d68a] p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#854d0e]">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{copy.precautions}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#5c3b09] leading-relaxed">{warnings}</p>
                    </div>
                  )}
                  {storage && (
                    <div className="rounded-xl bg-white border border-[#cde7d5] p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#002F56]">
                        <Archive className="w-3.5 h-3.5 shrink-0 text-[#0b663d]" />
                        <span>{copy.storage}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{storage}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <p className="text-xs text-[#3c634d] leading-relaxed pt-1">{copy.adviceNote}</p>
        </div>

        {/* Footer Actions */}
        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6 bg-[#eaf6ee] border-t border-[#c2e1cc]">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onBuyNow(product);
              }}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#eda100] text-[#001631] text-sm font-bold hover:bg-[#fcd34d] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{hasPrice ? copy.buyNow : copy.requestQuote}</span>
            </button>

            {onOpenFullPage && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullPage(product);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#b4d9c0] bg-white text-[#002F56] text-xs sm:text-sm font-semibold hover:border-[#0b663d] hover:text-[#0b663d] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{copy.fullDetails}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#2d523d] hover:bg-white/70 transition-colors cursor-pointer"
          >
            {copy.close}
          </button>
        </div>
      </div>
    </div>
  );
}
