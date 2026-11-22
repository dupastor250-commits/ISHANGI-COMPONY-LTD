import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Leaf,
  MessageCircle,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ThermometerSnowflake,
} from 'lucide-react';
import type { Branch, Category, Currency, CustomerType, DiscountRule, Language } from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import {
  buildWhatsAppUrl,
  formatMoney,
  getStrictText,
  hasStrictText,
  localizeCountry,
  localizeCustomerType,
  TRANSLATIONS,
} from '../i18n.ts';
import { calculateOrderPricing } from '../server/pricing.ts';

interface ProductDetailViewProps {
  product: PublicProduct;
  allProducts: PublicProduct[];
  categories: Category[];
  branches: Branch[];
  inventory: Array<{ branchId: string; productId: string; quantity: number }>;
  discountRules: DiscountRule[];
  whatsappNumber: string;
  language: Language;
  currency: Currency;
  customerType: CustomerType;
  onChangeCustomerType: (type: CustomerType) => void;
  onBack: () => void;
  onSelectProduct: (product: PublicProduct) => void;
  onAddToOrder: (product: PublicProduct, quantity: number) => void;
  onInquireProduct: (product: PublicProduct) => void;
}

export function ProductDetailView({
  product,
  allProducts,
  categories,
  branches,
  inventory,
  discountRules,
  whatsappNumber,
  language,
  currency,
  customerType,
  onChangeCustomerType,
  onBack,
  onSelectProduct,
  onAddToOrder,
  onInquireProduct,
}: ProductDetailViewProps) {
  const t = TRANSLATIONS[language];
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const category = categories.find((c) => c.id === product.categoryId);
  const images = product.images.length > 0 ? product.images : [''];
  const activeImage = images[selectedImageIdx] || images[0];

  const pricing = useMemo(
    () =>
      calculateOrderPricing(
        { items: [{ productId: product.id, quantity }], customerType, language },
        [product],
        discountRules
      ),
    [product, quantity, customerType, language, discountRules]
  );
  const line = pricing.items[0];

  const related = useMemo(
    () =>
      allProducts
        .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
        .slice(0, 3),
    [allProducts, product]
  );

  const branchStockList = useMemo(() => {
    return branches.map((b) => {
      const inv = inventory.find((i) => i.branchId === b.id && i.productId === product.id);
      return { branch: b, quantity: inv?.quantity ?? 0 };
    });
  }, [branches, inventory, product.id]);

  const inStock = product.available && product.totalStock > 0;
  const name = getStrictText(product.name, language, true);

  const handleAdd = () => {
    onAddToOrder(product, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const whatsappMessage =
    language === 'rw'
      ? `Muraho ISHANGI COMPANY LTD, nifuza amakuru cyangwa gutumiza ${name} (${product.sku}), Ingano: ${quantity} (${localizeCustomerType(customerType, language)}).`
      : language === 'fr'
        ? `Bonjour ISHANGI COMPANY LTD, je souhaite des informations ou commander ${name} (Réf : ${product.sku}), Quantité : ${quantity} (${localizeCustomerType(customerType, language)}).`
        : `Hello ISHANGI COMPANY LTD, I would like information or to order ${name} (SKU: ${product.sku}), Quantity: ${quantity} (${localizeCustomerType(customerType, language)}).`;

  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, whatsappMessage);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#14532D] hover:underline mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t.viewAllProducts}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#DCE6DF] bg-[#F3F6F4]">
            {activeImage ? (
              <img
                src={activeImage}
                alt={name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#14532D]">
                <Leaf className="w-12 h-12 opacity-60" />
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-20 h-16 rounded-lg overflow-hidden border transition-colors shrink-0 ${
                    idx === selectedImageIdx ? 'border-[#14532D] ring-2 ring-[#14532D]/20' : 'border-[#DCE6DF]'
                  }`}
                >
                  <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Branch Inventory Availability */}
          <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
            <h4 className="text-sm font-semibold text-[#112419] mb-3">
              {t.locationsTitle} — {t.inStock}
            </h4>
            <div className="divide-y divide-[#E6EDE8] text-sm">
              {branchStockList.map(({ branch, quantity: qty }) => (
                <div key={branch.id} className="py-2 flex items-center justify-between">
                  <span className="text-[#4C6255]">
                    {branch.name} ({branch.district})
                  </span>
                  <span className="font-mono-num font-medium text-[#112419]">
                    {qty}{' '}
                    {language === 'rw' ? 'udupaki' : language === 'fr' ? 'unités' : 'units'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Purchase & Specification Module */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4C6255]">
              <span>{category ? getStrictText(category.name, language, true) : ''}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{t.skuLabel}: {product.sku}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{product.packageSize}</span>
              <span aria-hidden="true">·</span>
              <span className={inStock ? 'text-[#166534] font-semibold' : 'text-[#991B1B] font-semibold'}>
                {inStock ? `${t.inStock} (${product.totalStock})` : t.outOfStock}
              </span>
            </div>

            <h1 className="text-3xl font-semibold text-[#112419] leading-tight">{name}</h1>

            {product.isDemoEntry && (
              <div className="text-xs text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg px-3 py-2">
                {language === 'rw'
                  ? `${t.demoNotice} — Ibisobanuro byose by’umuti, ibikigize n’ibyangombwa byemewe bihindurwa n’ubuyobozi bw’ikigo.`
                  : language === 'fr'
                    ? `${t.demoNotice} — Les descriptions, ingrédients et autorisations peuvent être mis à jour par l’administration.`
                    : `${t.demoNotice} — All product descriptions, ingredients, and regulatory authorizations can be updated by company administrators.`}
              </div>
            )}

            <p className="text-base text-[#364A3E] leading-relaxed">
              {getStrictText(product.description, language)}
            </p>

            {/* Customer Profile & Live Discount Calculator */}
            <div className="p-4 rounded-xl bg-[#F6F9F7] border border-[#DCE6DF] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">
                    {t.customerTypeLabel}
                  </label>
                  <select
                    value={customerType}
                    onChange={(e) => onChangeCustomerType(e.target.value as CustomerType)}
                    className="w-full rounded-lg border border-[#CBD8CE] bg-white px-3 py-2 text-sm text-[#112419]"
                  >
                    <option value="retail">{t.typeRetail}</option>
                    <option value="wholesale">{t.typeWholesale}</option>
                    <option value="distributor">{t.typeDistributor}</option>
                    <option value="pharmacy">{t.typePharmacy}</option>
                    <option value="individual">{t.typeIndividual}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">
                    {language === 'rw'
                      ? 'Umubare w’Udupaki'
                      : language === 'fr'
                        ? 'Quantité (Unités)'
                        : 'Quantity (Packages)'}
                  </label>
                  <div className="flex items-center border border-[#CBD8CE] rounded-lg bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="px-3 py-2 text-[#112419] hover:bg-[#ECF2EE]"
                      aria-label={language === 'rw' ? 'Gabanya' : language === 'fr' ? 'Diminuer' : 'Decrease quantity'}
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full text-center text-sm font-mono-num font-semibold text-[#112419] py-2 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      className="px-3 py-2 text-[#112419] hover:bg-[#ECF2EE]"
                      aria-label={language === 'rw' ? 'Ongeraho' : language === 'fr' ? 'Augmenter' : 'Increase quantity'}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {line && (
                <div className="pt-3 border-t border-[#DCE6DF] space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#4C6255]">
                    <span>{t.originalPrice} ({quantity}x)</span>
                    <span className="font-mono-num">{formatMoney(line.unitPriceRwf * quantity, currency)}</span>
                  </div>
                  {line.discountPercent > 0 && (
                    <div className="flex justify-between text-[#166534] font-medium">
                      <span>
                        {t.discount} ({line.discountPercent}% · {line.appliedRuleName})
                      </span>
                      <span className="font-mono-num">-{formatMoney(line.discountAmountRwf, currency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-semibold text-[#112419] pt-1">
                    <span>{t.finalTotal}</span>
                    <span className="font-mono-num">{formatMoney(line.lineTotalRwf, currency)}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                disabled={!inStock}
                onClick={handleAdd}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] disabled:opacity-40 transition-colors"
              >
                {addedFeedback ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>
                  {addedFeedback
                    ? language === 'rw'
                      ? 'Byongewe mu Gikapu'
                      : language === 'fr'
                        ? 'Ajouté au Panier'
                        : 'Added to Order Bag'
                    : t.addToOrder}
                </span>
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-[#14532D] text-[#14532D] text-sm font-semibold hover:bg-[#ECF2EE] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.whatsappUs}</span>
              </a>

              <button
                type="button"
                onClick={() => onInquireProduct(product)}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-[#CBD8CE] text-[#112419] text-sm font-medium hover:bg-[#F3F6F4] transition-colors"
              >
                <span>{t.askAboutProduct}</span>
              </button>
            </div>
          </div>

          {/* Product Specifications & Safety Disclosures */}
          <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-5">
            {hasStrictText(product.medicalUse, language) && (
              <div className="p-4 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-sm">
                <h4 className="font-semibold text-[#0369A1] mb-1">{t.medicalUseLabel}</h4>
                <p className="text-[#1E3A8A]">{getStrictText(product.medicalUse, language)}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4C6255] mb-1">
                  <Package className="w-3.5 h-3.5" />
                  <span>{t.packagingLabel}</span>
                </div>
                <p className="text-[#112419]">{getStrictText(product.packaging, language)}</p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4C6255] mb-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t.manufacturerLabel}</span>
                </div>
                <p className="text-[#112419]">{product.manufacturerInfo}</p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4C6255] mb-1">
                  <Leaf className="w-3.5 h-3.5" />
                  <span>{t.originLabel}</span>
                </div>
                <p className="text-[#112419]">{localizeCountry(product.productOrigin, language)}</p>
              </div>
            </div>

            <div className="border-t border-[#E6EDE8] pt-4 text-sm">
              <h4 className="font-semibold text-[#112419] mb-1">{t.ingredientsLabel}</h4>
              <p className="text-[#4C6255]">{getStrictText(product.ingredients, language)}</p>
            </div>

            <div className="border-t border-[#E6EDE8] pt-4 text-sm">
              <h4 className="font-semibold text-[#112419] mb-1">{t.usageLabel}</h4>
              <p className="text-[#4C6255]">{getStrictText(product.usageInfo, language)}</p>
            </div>

            <div className="border-t border-[#E6EDE8] pt-4 text-sm">
              <div className="flex items-center gap-1.5 font-semibold text-[#112419] mb-1">
                <ThermometerSnowflake className="w-4 h-4 text-[#0284C7]" />
                <span>{t.storageLabel}</span>
              </div>
              <p className="text-[#4C6255]">{getStrictText(product.storageInstructions, language)}</p>
            </div>

            <div className="border-t border-[#E6EDE8] pt-4 text-sm">
              <h4 className="font-semibold text-[#112419] mb-1">{t.registrationLabel}</h4>
              <p className="text-[#4C6255]">
                {product.registrationInfo ||
                  (language === 'rw'
                    ? 'Bicungwa n’ubuyobozi bwa ISHANGI COMPANY LTD'
                    : language === 'fr'
                      ? 'Géré par l’administration d’ISHANGI COMPANY LTD'
                      : 'Managed by ISHANGI COMPANY LTD')}
              </p>
            </div>

            <div className="rounded-lg bg-[#FEFCE8] border border-[#FDE68A] p-4 text-xs text-[#713F12] flex gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
              <div>
                <div className="font-semibold mb-1">{t.warningsLabel}</div>
                <p>{getStrictText(product.warnings, language)}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-14 pt-10 border-t border-[#DCE6DF]">
          <h2 className="text-2xl font-semibold text-[#112419] mb-6">{t.relatedProducts}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {related.map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => onSelectProduct(rel)}
                className="text-left bg-white border border-[#DCE6DF] rounded-xl p-4 hover:border-[#14532D] transition-colors flex items-center gap-4"
              >
                <img
                  src={rel.images[0]}
                  alt={getStrictText(rel.name, language, true)}
                  referrerPolicy="no-referrer"
                  className="w-20 h-16 rounded-lg object-cover bg-[#F3F6F4] shrink-0"
                />
                <div>
                  <div className="font-semibold text-[#112419] text-sm line-clamp-1">
                    {getStrictText(rel.name, language, true)}
                  </div>
                  <div className="text-xs text-[#4C6255] font-mono-num mt-1">
                    {formatMoney(rel.retailPriceRwf, currency)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
