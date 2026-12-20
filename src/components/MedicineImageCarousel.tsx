import { useMemo, useState } from 'react';
import type { Language } from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { getStrictText } from '../i18n.ts';

interface MedicineImageCarouselProps {
  products: PublicProduct[];
  language: Language;
  onSelectProduct?: (product: PublicProduct) => void;
}

interface CarouselSlide {
  key: string;
  src: string;
  alt: string;
  product?: PublicProduct;
}

const SYSTEM_MEDICINE_FALLBACKS: ReadonlyArray<{ src: string; alt: string }> = Array.from(
  { length: 15 },
  (_, i) => ({
    src: `/assets/pdf-products/page-${String(i + 1).padStart(2, '0')}.png`,
    alt: `ISHANGI medicine ${i + 1}`,
  })
);

export function MedicineImageCarousel({
  products,
  language,
  onSelectProduct,
}: MedicineImageCarouselProps) {
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const slides = useMemo<CarouselSlide[]>(() => {
    const fromProducts: CarouselSlide[] = [];
    const seen = new Set<string>();

    for (const product of products) {
      const src = product.images?.[0];
      if (!src || seen.has(src) || failedSrcs[src]) continue;
      seen.add(src);
      fromProducts.push({
        key: product.id,
        src,
        alt: getStrictText(product.name, language, true) || 'ISHANGI medicine',
        product,
      });
    }

    if (fromProducts.length > 0) {
      return fromProducts;
    }

    return SYSTEM_MEDICINE_FALLBACKS.filter((item) => !failedSrcs[item.src]).map((item, idx) => ({
      key: `fallback-${idx}`,
      src: item.src,
      alt: item.alt,
    }));
  }, [products, language, failedSrcs]);

  if (slides.length === 0) return null;

  const renderGroup = (groupKey: string, isDuplicate: boolean) => (
    <div
      key={groupKey}
      aria-hidden={isDuplicate || undefined}
      className="flex shrink-0 items-center gap-4 pr-4 sm:gap-5 sm:pr-5"
    >
      {slides.map((slide) => {
        const cardClass =
          'group relative block w-[210px] sm:w-[240px] lg:w-[265px] aspect-[4/3] shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xs transition-all duration-200 hover:border-[#002F56]/35 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002F56]';

        const imgEl = (
          <img
            src={slide.src}
            alt={isDuplicate ? '' : slide.alt}
            referrerPolicy="no-referrer"
            loading="eager"
            decoding="async"
            draggable={false}
            onError={() =>
              setFailedSrcs((prev) => (prev[slide.src] ? prev : { ...prev, [slide.src]: true }))
            }
            className="h-full w-full rounded-xl object-contain transition-transform duration-300 group-hover:scale-[1.03]"
          />
        );

        if (slide.product && onSelectProduct) {
          return (
            <button
              key={`${groupKey}-${slide.key}`}
              type="button"
              tabIndex={isDuplicate ? -1 : 0}
              onClick={() => onSelectProduct(slide.product!)}
              aria-label={isDuplicate ? undefined : slide.alt}
              className={`${cardClass} cursor-pointer`}
            >
              {imgEl}
            </button>
          );
        }

        return (
          <div key={`${groupKey}-${slide.key}`} className={cardClass}>
            {imgEl}
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      role="region"
      aria-label={
        language === 'rw'
          ? 'Amafoto y’Imiti ya ISHANGI'
          : language === 'fr'
            ? 'Galerie des Médicaments ISHANGI'
            : 'ISHANGI Medicine Gallery'
      }
      className="medicine-marquee-viewport relative w-full overflow-hidden py-1 select-none"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 sm:w-16 bg-gradient-to-r from-[#f8fafc] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 sm:w-16 bg-gradient-to-l from-[#f8fafc] to-transparent"
      />
      <div className="medicine-marquee-track">
        {renderGroup('primary', false)}
        {renderGroup('duplicate', true)}
      </div>
    </div>
  );
}
