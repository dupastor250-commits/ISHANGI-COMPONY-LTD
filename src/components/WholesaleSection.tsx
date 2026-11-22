import { useMemo, useState } from 'react';
import { Building2, CheckCircle2, Plus, Trash2 } from 'lucide-react';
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
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl sm:text-3xl font-semibold text-[#112419]">{t.wholesaleTitle}</h2>
        <p className="text-sm sm:text-base text-[#4C6255] mt-2 max-w-2xl">{t.wholesaleSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2 text-base font-semibold text-[#112419]">
            <Building2 className="w-5 h-5 text-[#14532D]" />
            <span>{copy.calcTitle}</span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#4C6255] mb-1">
                {t.customerTypeLabel}
              </label>
              <select
                value={customerType === 'retail' ? 'wholesale' : customerType}
                onChange={(e) => onChangeCustomerType(e.target.value as CustomerType)}
                className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
              >
                <option value="wholesale">{t.typeWholesale}</option>
                <option value="pharmacy">{t.typePharmacy}</option>
                <option value="distributor">{t.typeDistributor}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4C6255] mb-1">{copy.selectMed}</label>
              <select
                value={activeSimProductId}
                onChange={(e) => setSimProductId(e.target.value)}
                className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {getStrictText(p.name, language, true)} ({p.packageSize})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4C6255] mb-1">{copy.qtyLabel}</label>
              <input
                type="number"
                min={1}
                value={simQty}
                onChange={(e) => setSimQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm font-mono-num"
              />
            </div>
          </div>

          {simulation && simulation.items[0] && (
            <div className="p-4 rounded-xl bg-[#F6F9F7] border border-[#DCE6DF] space-y-2 text-sm">
              <div className="flex justify-between text-[#4C6255]">
                <span>{t.originalPrice}</span>
                <span className="font-mono-num">{formatMoney(simulation.subtotalRwf, currency)}</span>
              </div>
              <div className="flex justify-between text-[#166534] font-medium">
                <span>
                  {t.discount} ({simulation.items[0].discountPercent}%)
                </span>
                <span className="font-mono-num">
                  -{formatMoney(simulation.totalDiscountRwf, currency)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-base text-[#112419] pt-2 border-t border-[#DCE6DF]">
                <span>{t.finalTotal}</span>
                <span className="font-mono-num">{formatMoney(simulation.totalAmountRwf, currency)}</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onBuildWholesaleOrder}
            className="w-full py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22]"
          >
            {t.openWholesaleOrder}
          </button>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#DCE6DF] rounded-xl p-6 sm:p-8">
          <h3 className="text-xl font-semibold text-[#112419] mb-4">{t.wholesaleFormTitle}</h3>

          {registeredPartner ? (
            <div className="py-6 space-y-4 text-center">
              <CheckCircle2 className="w-10 h-10 text-[#14532D] mx-auto" />
              <h4 className="text-lg font-semibold text-[#112419]">{copy.submittedTitle}</h4>
              <p className="text-sm text-[#4C6255] max-w-md mx-auto">
                {registeredPartner.businessName} — {copy.statusWord}:{' '}
                <span className="font-semibold text-[#0284C7]">
                  {localizePartnerStatus(registeredPartner.status, language)}
                </span>
                . {copy.submittedDesc}
              </p>
              <button
                type="button"
                onClick={() => setRegisteredPartner(null)}
                className="px-4 py-2 rounded-lg border border-[#CBD8CE] text-xs font-semibold"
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
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">
                    {copy.bizNameLabel}
                  </label>
                  <input
                    required
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">
                    {copy.bizTypeLabel}
                  </label>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value as any)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
                  >
                    {BUSINESS_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {localizeBusinessType(bt, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">
                    {copy.contactPersonLabel}
                  </label>
                  <input
                    required
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">{t.phone} *</label>
                  <input
                    required
                    type="tel"
                    placeholder="+250 78..."
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">
                    {copy.emailLabel}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">
                    {copy.provinceLabel}
                  </label>
                  <select
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
                  >
                    {RWANDA_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {localizeProvince(p, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">{t.district} *</label>
                  <input
                    required
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">
                    {copy.streetLabel}
                  </label>
                  <input
                    type="text"
                    value={businessLocation}
                    onChange={(e) => setBusinessLocation(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#4C6255]">{copy.reqMedsLabel}</label>
                  <button
                    type="button"
                    onClick={addRequestedRow}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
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
                      className="flex-1 rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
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
                      className="w-24 rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm font-mono-num"
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 text-[#991B1B] hover:bg-red-50 rounded"
                      aria-label={copy.removeAria}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4C6255] mb-1">{copy.notesLabel}</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-lg bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] disabled:opacity-50"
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
