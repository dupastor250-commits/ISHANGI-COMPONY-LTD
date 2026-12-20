import { ArrowRight, Calendar } from 'lucide-react';
import type { Language, Promotion } from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { getStrictText, localizePromotionStatus, TRANSLATIONS } from '../i18n.ts';
import { PAGE_SUMMARIES } from '../lib/pageSummaries.ts';
import { PageSummaryBanner } from './PageSummaryBanner.tsx';

interface PromotionsSectionProps {
  promotions: Promotion[];
  products: PublicProduct[];
  language: Language;
  compact?: boolean;
  onSelectProduct: (product: PublicProduct) => void;
  onBookDoctor: () => void;
  onViewAllPromotions?: () => void;
}

export function PromotionsSection({
  promotions,
  products,
  language,
  compact = false,
  onSelectProduct,
  onBookDoctor,
  onViewAllPromotions,
}: PromotionsSectionProps) {
  const t = TRANSLATIONS[language];
  const visible = promotions.filter((p) => p.status === 'active' || p.status === 'upcoming');
  const displayList = compact ? visible.slice(0, 3) : visible;

  const promoIntro = PAGE_SUMMARIES[language].promotions;

  if (displayList.length === 0) {
    if (compact) return null;
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
        <PageSummaryBanner
          eyebrow={t.navPromotions}
          title={t.promotionsTitle}
          summary={promoIntro.summary}
          bullets={promoIntro.bullets}
        />
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2 shadow-xs">
          <p className="text-sm text-[#475569] max-w-xl mx-auto">
            {language === 'rw'
              ? 'Nta poromosiyo cyangwa itangazo rihari ubu. Garuka vuba cyangwa ubaze muganga.'
              : language === 'fr'
                ? 'Aucune promotion active pour le moment. Revenez bientôt ou consultez un médecin.'
                : 'No active promotions are currently running. Check back soon or speak with our medical team.'}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
      {compact ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="eyebrow text-[#A16207]">{t.navPromotions}</div>
            <h2 className="text-3xl font-semibold text-[#002F56] mt-1">{t.promotionsTitle}</h2>
            <p className="text-sm text-[#475569] mt-1 max-w-2xl">{t.promotionsSubtitle}</p>
          </div>
          {onViewAllPromotions && (
            <button
              type="button"
              onClick={onViewAllPromotions}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#002F56] hover:text-[#00447B] transition-colors"
            >
              <span>
                {language === 'rw'
                  ? 'Reba Poromosiyo Zose'
                  : language === 'fr'
                    ? 'Voir Toutes les Promotions'
                    : 'View All Promotions'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <PageSummaryBanner
          eyebrow={t.navPromotions}
          title={t.promotionsTitle}
          summary={promoIntro.summary}
          bullets={promoIntro.bullets}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {displayList.map((promo) => {
          const linkedProduct = promo.relatedProductId
            ? products.find((p) => p.id === promo.relatedProductId)
            : undefined;
          const hasImage = Boolean(promo.imageUrl && promo.imageUrl.trim());
          return (
            <article
              key={promo.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs transition-all hover:border-[#002F56]/40 hover:shadow-lg"
            >
              {hasImage && (
                <div className="h-44 w-full bg-[#F8FAFC] border-b border-slate-200 overflow-hidden">
                  <img
                    src={promo.imageUrl}
                    alt={getStrictText(promo.title, language, true)}
                    className="w-full h-full object-contain bg-white p-2"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}

              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-semibold text-[#A16207]">
                      {localizePromotionStatus(promo.status, language)}
                    </span>
                    {promo.discountText && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#002F56]">{promo.discountText}</span>
                      </>
                    )}
                  </div>

                  <h3 className="text-lg font-semibold text-[#002F56] leading-snug">
                    {getStrictText(promo.title, language, true)}
                  </h3>

                  <p className="text-sm text-[#475569] leading-relaxed line-clamp-2">
                    {getStrictText(promo.description, language)}
                  </p>

                  <div className="pt-1.5 space-y-1 text-xs text-[#64748B]">
                    {promo.announcedBy && (
                      <div className="font-medium text-[#002F56]">{promo.announcedBy}</div>
                    )}
                    {(promo.startDate || promo.endDate) && (
                      <div className="flex items-center gap-1.5 font-mono-num">
                        <Calendar className="w-3.5 h-3.5 text-[#A16207]" />
                        <span>
                          {promo.startDate || '—'} → {promo.endDate || '—'}
                        </span>
                      </div>
                    )}
                    {promo.relatedService && (
                      <div className="text-[#00447B] font-medium">
                        {t.serviceLabel}: {promo.relatedService}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200">
                  {linkedProduct ? (
                    <button
                      type="button"
                      onClick={() => onSelectProduct(linkedProduct)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-xs font-semibold hover:bg-[#FCD34D] transition-colors"
                    >
                      <span>{t.viewRelatedMedicine}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onBookDoctor}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-xs font-semibold hover:bg-[#FCD34D] transition-colors"
                    >
                      <span>{t.bookAppointment}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
