import { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import type { Currency, CustomerType, DiscountRule, Language, WholesalePartner } from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { api } from '../lib/api.ts';
import {
  formatMoney,
  getStrictText,
  localizeBusinessType,
  localizeError,
  localizePartnerStatus,
  localizeProvince,
  TRANSLATIONS,
} from '../i18n.ts';
import { calculateOrderPricing } from '../server/pricing.ts';
import { PAGE_SUMMARIES } from '../lib/pageSummaries.ts';
import { PageSummaryBanner } from './PageSummaryBanner.tsx';

interface WholesaleSectionProps {
  products: PublicProduct[];
  discountRules: DiscountRule[];
  language: Language;
  currency: Currency;
  customerType: CustomerType;
  onChangeCustomerType: (t: CustomerType) => void;
  onBuildWholesaleOrder: () => void;
}

const RWANDA_PROVINCES = [
  'Southern Province',
  'Kigali City',
  'Northern Province',
  'Western Province',
  'Eastern Province',
];

const BUSINESS_TYPES: WholesalePartner['businessType'][] = [
  'pharmacy',
  'clinic',
  'hospital',
  'medical_business',
  'retailer',
  'organization',
];

const COPY: Record<
  Language,
  {
    calcTitle: string;
    selectMed: string;
    qtyLabel: string;
    submittedTitle: string;
    statusWord: string;
    submittedDesc: string;
    submitAnother: string;
    bizNameLabel: string;
    bizTypeLabel: string;
    contactPersonLabel: string;
    emailLabel: string;
    provinceLabel: string;
    streetLabel: string;
    reqMedsLabel: string;
    addLine: string;
    removeAria: string;
    notesLabel: string;
    submitPartner: string;
  }
> = {
  rw: {
    calcTitle: 'Ibara ry’Ibiciro by’Abaranguzi',
    selectMed: 'Umuti / Igicuruzwa',
    qtyLabel: 'Umubare w’Amapaki',
    submittedTitle: 'Ubusabe bwo Gukorana na ISHANGI Bwakiriwe',
    statusWord: 'Imiterere',
    submittedDesc: 'Ubuyobozi bwa ISHANGI buzakuvugisha kugira ngo bwemeze ibiciro by’umufatanyabikorwa.',
    submitAnother: 'Ohereza Ubundi Busabe',
    bizNameLabel: 'Izina ry’Ikigo / Farumasi *',
    bizTypeLabel: 'Ubwoko bw’Ikigo',
    contactPersonLabel: 'Uhagarariye Ikigo *',
    emailLabel: 'Imeri',
    provinceLabel: 'Intara',
    streetLabel: 'Aho Ikigo Giherereye',
    reqMedsLabel: 'Imiti wifuza kurangura',
    addLine: 'Ongeraho umuti',
    removeAria: 'Kura ku rutonde',
    notesLabel: 'Ibindi bisobanuro',
    submitPartner: 'Ohereza Ubusabe bw’Umufatanyabikorwa',
  },
  en: {
    calcTitle: 'Wholesale Discount Calculator',
    selectMed: 'Select Medicine',
    qtyLabel: 'Quantity (Packages)',
    submittedTitle: 'Wholesale Partner Request Submitted',
    statusWord: 'Status',
    submittedDesc: 'Our administration team will review your account and confirm custom wholesale rates.',
    submitAnother: 'Submit Another Request',
    bizNameLabel: 'Business / Pharmacy Name *',
    bizTypeLabel: 'Business Type',
    contactPersonLabel: 'Contact Person *',
    emailLabel: 'Email Address',
    provinceLabel: 'Province',
    streetLabel: 'Street / Trading Center',
    reqMedsLabel: 'Requested Medicines & Quantities',
    addLine: 'Add line',
    removeAria: 'Remove line',
    notesLabel: 'Notes / Licensing or Delivery Details',
    submitPartner: 'Submit Partner Request',
  },
  fr: {
    calcTitle: 'Calculateur de Remise Grossiste',
    selectMed: 'Sélectionner un Médicament',
    qtyLabel: 'Quantité (Boîtes)',
    submittedTitle: 'Demande de Partenariat Enregistrée',
    statusWord: 'Statut',
    submittedDesc: 'Notre administration examinera votre dossier et confirmera vos tarifs professionnels.',
    submitAnother: 'Soumettre une Autre Demande',
    bizNameLabel: 'Nom de l’Établissement / Pharmacie *',
    bizTypeLabel: 'Type d’Établissement',
    contactPersonLabel: 'Personne de Contact *',
    emailLabel: 'Courriel',
    provinceLabel: 'Province',
    streetLabel: 'Adresse / Centre Commercial',
    reqMedsLabel: 'Médicaments & Quantités Souhaités',
    addLine: 'Ajouter une ligne',
    removeAria: 'Supprimer la ligne',
    notesLabel: 'Notes / Agrément ou Livraison',
    submitPartner: 'Envoyer la Demande',
  },
};

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]';

export function WholesaleSection({
  products,
  discountRules,
  language,
  currency,
  customerType,
  onChangeCustomerType,
  onBuildWholesaleOrder,
}: WholesaleSectionProps) {
  const t = TRANSLATIONS[language];
  const copy = COPY[language];
  const [simProductId, setSimProductId] = useState(products[0]?.id || '');
  const [simQty, setSimQty] = useState(15);

  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState<WholesalePartner['businessType']>('pharmacy');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [province, setProvince] = useState('Southern Province');
  const [district, setDistrict] = useState('Ruhango');
  const [businessLocation, setBusinessLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedItems, setSelectedItems] = useState<Array<{ productId: string; quantity: number }>>(() =>
    products[0] ? [{ productId: products[0].id, quantity: 20 }] : []
  );
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [registeredPartner, setRegisteredPartner] = useState<WholesalePartner | null>(null);

  const activeSimProductId = simProductId || products[0]?.id || '';

  const simulation = useMemo(() => {
    if (!activeSimProductId) return null;
    return calculateOrderPricing(
      {
        items: [{ productId: activeSimProductId, quantity: simQty }],
        customerType: customerType === 'retail' ? 'wholesale' : customerType,
        language,
      },
      products,
      discountRules
    );
  }, [activeSimProductId, simQty, customerType, language, products, discountRules]);

  const addRequestedRow = () => {
    if (!products[0]) return;
    setSelectedItems((prev) => [...prev, { productId: products[0].id, quantity: 10 }]);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { partner } = await api.registerWholesalePartner({
        businessName,
        businessType,
        contactPerson,
        phone,
        email,
        province,
        district,
        businessLocation,
        requestedProducts: selectedItems,
        notes,
        website_hp: honeypot,
      });
      setRegisteredPartner(partner);
      setBusinessName('');
      setContactPerson('');
      setPhone('');
      setEmail('');
      setBusinessLocation('');
      setNotes('');
    } catch (err: any) {
      setError(localizeError(err?.message, language));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 text-[#002F56]">
      <PageSummaryBanner
        eyebrow={t.navWholesale}
        title={t.wholesaleTitle}
        summary={PAGE_SUMMARIES[language].wholesale.summary}
        bullets={PAGE_SUMMARIES[language].wholesale.bullets}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs">
          <h3 className="text-lg font-semibold text-[#002F56]">{copy.calcTitle}</h3>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">{t.customerTypeLabel}</label>
              <select
                value={customerType === 'retail' ? 'wholesale' : customerType}
                onChange={(e) => onChangeCustomerType(e.target.value as CustomerType)}
                className={inputCls}
              >
                <option value="wholesale">{t.typeWholesale}</option>
                <option value="pharmacy">{t.typePharmacy}</option>
                <option value="distributor">{t.typeDistributor}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">{copy.selectMed}</label>
              <select
                value={activeSimProductId}
                onChange={(e) => setSimProductId(e.target.value)}
                className={inputCls}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {getStrictText(p.name, language, true)}
                    {(p.packageSize || '').trim() ? ` (${p.packageSize})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">{copy.qtyLabel}</label>
              <input
                type="number"
                min={1}
                value={simQty}
                onChange={(e) => setSimQty(Math.max(1, Number(e.target.value) || 1))}
                className={`${inputCls} font-mono-num`}
              />
            </div>
          </div>

          {simulation && simulation.items[0] && (
            <div className="p-4 rounded-xl bg-[#F1F5F9] border border-slate-200 space-y-2 text-sm">
              {simulation.totalAmountRwf > 0 ? (
                <>
                  <div className="flex justify-between text-[#475569]">
                    <span>{t.originalPrice}</span>
                    <span className="font-mono-num">{formatMoney(simulation.subtotalRwf, currency)}</span>
                  </div>
                  <div className="flex justify-between text-[#A16207] font-medium">
                    <span>
                      {t.discount} ({simulation.items[0].discountPercent}%)
                    </span>
                    <span className="font-mono-num">
                      -{formatMoney(simulation.totalDiscountRwf, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-base text-[#002F56] pt-2 border-t border-slate-200">
                    <span>{t.finalTotal}</span>
                    <span className="font-mono-num text-[#002F56]">
                      {formatMoney(simulation.totalAmountRwf, currency)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between font-semibold text-sm text-[#A16207]">
                  <span>{t.finalTotal}</span>
                  <span>{t.quoteOrderNote}</span>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onBuildWholesaleOrder}
            className="w-full py-3 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] transition-colors"
          >
            {t.openWholesaleOrder}
          </button>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs">
          <h3 className="text-xl font-semibold text-[#002F56] mb-4">{t.wholesaleFormTitle}</h3>

          {registeredPartner ? (
            <div className="py-6 space-y-4 text-center">
              <CheckCircle2 className="w-10 h-10 text-[#002F56] mx-auto" />
              <h4 className="text-lg font-semibold text-[#002F56]">{copy.submittedTitle}</h4>
              <p className="text-sm text-[#475569] max-w-md mx-auto">
                {registeredPartner.businessName} — {copy.statusWord}:{' '}
                <span className="font-semibold text-[#A16207]">
                  {localizePartnerStatus(registeredPartner.status, language)}
                </span>
                . {copy.submittedDesc}
              </p>
              <button
                type="button"
                onClick={() => setRegisteredPartner(null)}
                className="px-5 py-2.5 rounded-full border border-slate-200 bg-[#F1F5F9] text-xs font-semibold text-[#002F56] hover:border-[#002F56]"
              >
                {copy.submitAnother}
              </button>
            </div>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <input
                type="text"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
                tabIndex={-1}
                autoComplete="off"
              />
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{copy.bizNameLabel}</label>
                  <input
                    required
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{copy.bizTypeLabel}</label>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value as any)}
                    className={inputCls}
                  >
                    {BUSINESS_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {localizeBusinessType(bt, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{copy.contactPersonLabel}</label>
                  <input
                    required
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{t.phone} *</label>
                  <input
                    required
                    type="tel"
                    placeholder="+250 78..."
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{copy.emailLabel}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{copy.provinceLabel}</label>
                  <select
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className={inputCls}
                  >
                    {RWANDA_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {localizeProvince(p, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{t.district} *</label>
                  <input
                    required
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{copy.streetLabel}</label>
                  <input
                    type="text"
                    value={businessLocation}
                    onChange={(e) => setBusinessLocation(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#475569]">{copy.reqMedsLabel}</label>
                  <button
                    type="button"
                    onClick={addRequestedRow}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#A16207] hover:text-[#00447B] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{copy.addLine}</span>
                  </button>
                </div>
                {selectedItems.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      value={row.productId}
                      onChange={(e) =>
                        setSelectedItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, productId: e.target.value } : r))
                        )
                      }
                      className={`${inputCls} flex-1`}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {getStrictText(p.name, language, true)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={row.quantity}
                      onChange={(e) =>
                        setSelectedItems((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, quantity: Math.max(1, Number(e.target.value) || 1) } : r
                          )
                        )
                      }
                      className="w-24 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm font-mono-num text-[#002F56] focus:outline-none focus:border-[#002F56]"
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                      aria-label={copy.removeAria}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">{copy.notesLabel}</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={inputCls}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50 transition-colors"
              >
                {submitting ? '...' : copy.submitPartner}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
