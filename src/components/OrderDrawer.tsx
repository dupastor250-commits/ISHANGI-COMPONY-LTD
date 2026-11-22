import { useMemo, useState } from 'react';
import { CheckCircle2, MessageCircle, Minus, Plus, Printer, Trash2, X } from 'lucide-react';
import type {
  Branch,
  Currency,
  CustomerType,
  DiscountRule,
  Language,
  Order,
  OrderType,
} from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { api } from '../lib/api.ts';
import {
  buildWhatsAppUrl,
  formatMoney,
  localizeContactMethod,
  localizeCustomerType,
  localizeError,
  localizeOrderType,
  TRANSLATIONS,
} from '../i18n.ts';
import { calculateOrderPricing } from '../server/pricing.ts';

export interface CartEntry {
  productId: string;
  quantity: number;
}

interface OrderDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartEntry[];
  products: PublicProduct[];
  branches: Branch[];
  discountRules: DiscountRule[];
  whatsappNumber: string;
  language: Language;
  currency: Currency;
  customerType: CustomerType;
  onChangeCustomerType: (type: CustomerType) => void;
  onUpdateQty: (productId: string, qty: number) => void;
  onClearCart: () => void;
  onOrderCreated: (order: Order) => void;
}

const COPY: Record<
  Language,
  {
    refNote: string;
    emptyBag: string;
    unitsWord: string;
    deliveryPlaceholder: string;
    fulfillingBranch: string;
    submitting: string;
    decreaseAria: string;
    increaseAria: string;
    removeAria: string;
  }
> = {
  rw: {
    refNote: 'Bika iyi nimero yo gukurikirana kugira ngo urebe aho ikomandishi yawe igeze igihe icyo ari cyo cyose.',
    emptyBag:
      'Igikapu cyawe kirimo ubusa. Hitamo imiti mu bubiko cyangwa utange ubusabe bw’inama cyangwa ubucuruzi hasi.',
    unitsWord: 'amapaki',
    deliveryPlaceholder: 'Umuhanda, akagari cyangwa aho wafatira',
    fulfillingBranch: 'Ishami Ritanga Imiti',
    submitting: 'Birimo koherezwa...',
    decreaseAria: 'Gabanya',
    increaseAria: 'Ongeraho',
    removeAria: 'Kura mu gikapu',
  },
  en: {
    refNote:
      'Save this reference number to track your order status anytime or share it with our Ruhango dispatch team.',
    emptyBag:
      'Your order bag is empty. Add medicines from the catalog, or submit a consultation or distributor inquiry below.',
    unitsWord: 'packages',
    deliveryPlaceholder: 'Street, cell, or pickup preference',
    fulfillingBranch: 'Fulfilling Branch',
    submitting: 'Submitting...',
    decreaseAria: 'Decrease quantity',
    increaseAria: 'Increase quantity',
    removeAria: 'Remove item',
  },
  fr: {
    refNote: 'Conservez cette référence pour suivre votre commande à tout moment auprès de notre équipe.',
    emptyBag:
      'Votre panier est vide. Ajoutez des médicaments depuis le catalogue ou envoyez une demande ci-dessous.',
    unitsWord: 'boîtes',
    deliveryPlaceholder: 'Rue, secteur ou point de retrait',
    fulfillingBranch: 'Agence de Traitement',
    submitting: 'Envoi en cours...',
    decreaseAria: 'Diminuer la quantité',
    increaseAria: 'Augmenter la quantité',
    removeAria: 'Retirer l’article',
  },
};

export function OrderDrawer({
  open,
  onClose,
  cart,
  products,
  branches,
  discountRules,
  whatsappNumber,
  language,
  currency,
  customerType,
  onChangeCustomerType,
  onUpdateQty,
  onClearCart,
  onOrderCreated,
}: OrderDrawerProps) {
  const t = TRANSLATIONS[language];
  const copy = COPY[language];
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [district, setDistrict] = useState('Ruhango');
  const [sector, setSector] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('retail');
  const [fulfillmentMethod, setFulfillmentMethod] = useState<'delivery' | 'pickup'>('delivery');
  const [preferredContact, setPreferredContact] = useState<'whatsapp' | 'phone' | 'email'>('whatsapp');
  const [branchId, setBranchId] = useState(branches[0]?.id || '');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const pricing = useMemo(
    () =>
      calculateOrderPricing(
        { items: cart, customerType, language },
        products,
        discountRules
      ),
    [cart, customerType, language, products, discountRules]
  );

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { order } = await api.submitOrder({
        customerName,
        phone,
        email,
        district,
        sector,
        deliveryLocation,
        fulfillmentMethod,
        customerType,
        orderType,
        preferredContact,
        branchId: branchId || branches[0]?.id,
        notes,
        language,
        items: cart,
        website_hp: honeypot,
      });
      setConfirmedOrder(order);
      onOrderCreated(order);
      onClearCart();
    } catch (err: any) {
      setError(localizeError(err?.message, language));
    } finally {
      setSubmitting(false);
    }
  };

  const buildLocalizedWhatsappSummary = () => {
    if (confirmedOrder) {
      if (language === 'rw') {
        return `Muraho ISHANGI COMPANY LTD, ntanze ikomandishi ${confirmedOrder.referenceNumber} (${formatMoney(
          confirmedOrder.totalAmountRwf,
          'RWF'
        )}) ku izina rya ${confirmedOrder.customerName}, Akarere: ${confirmedOrder.district}.`;
      }
      if (language === 'fr') {
        return `Bonjour ISHANGI COMPANY LTD, je viens d’enregistrer la commande ${confirmedOrder.referenceNumber} (${formatMoney(
          confirmedOrder.totalAmountRwf,
          'RWF'
        )}) pour ${confirmedOrder.customerName}, District : ${confirmedOrder.district}.`;
      }
      return `Hello ISHANGI COMPANY LTD, I just submitted order ${confirmedOrder.referenceNumber} (${formatMoney(
        confirmedOrder.totalAmountRwf,
        'RWF'
      )}) for ${confirmedOrder.customerName}, District: ${confirmedOrder.district}.`;
    }

    const lines = pricing.items
      .map(
        (item) =>
          `- ${item.productName} (${item.sku}) x${item.quantity} = ${formatMoney(item.lineTotalRwf, 'RWF')}`
      )
      .join('\n');

    if (language === 'rw') {
      return `Muraho ISHANGI COMPANY LTD, nifuza gutumiza imiti (${localizeCustomerType(
        customerType,
        'rw'
      )}):\n${lines}\n${t.finalTotal}: ${formatMoney(
        pricing.totalAmountRwf,
        'RWF'
      )}\n${t.fullName}: ${customerName}\n${t.district}: ${district}`;
    }
    if (language === 'fr') {
      return `Bonjour ISHANGI COMPANY LTD, je souhaite passer commande (${localizeCustomerType(
        customerType,
        'fr'
      )}) :\n${lines}\n${t.finalTotal} : ${formatMoney(
        pricing.totalAmountRwf,
        'RWF'
      )}\n${t.fullName} : ${customerName}\n${t.district} : ${district}`;
    }
    return `Hello ISHANGI COMPANY LTD, I would like to place an order (${localizeCustomerType(
      customerType,
      'en'
    )}):\n${lines}\nTotal: ${formatMoney(
      pricing.totalAmountRwf,
      'RWF'
    )}\nName: ${customerName}\nDistrict: ${district}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]">
      <div className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className="sticky top-0 z-10 bg-white border-b border-[#DCE6DF] px-6 py-4 flex items-center justify-between no-print">
          <h2 className="text-xl font-semibold text-[#112419]">
            {confirmedOrder ? t.orderConfirmedTitle : t.orderFormTitle}
          </h2>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            className="p-2 rounded-lg text-[#4C6255] hover:bg-[#F3F6F4]"
            aria-label={t.closeLabel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {confirmedOrder ? (
            <div className="space-y-6">
              <div className="p-5 rounded-xl bg-[#ECF2EE] border border-[#BFD3C5] flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#14532D] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-medium text-[#4C6255]">{t.orderRefLabel}</div>
                  <div className="text-2xl font-bold font-mono-num text-[#14532D]">
                    {confirmedOrder.referenceNumber}
                  </div>
                  <p className="text-sm text-[#364A3E] mt-1">{copy.refNote}</p>
                </div>
              </div>

              <div className="border border-[#DCE6DF] rounded-xl p-5 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#4C6255]">{t.fullName}</span>
                  <span className="font-semibold text-[#112419]">{confirmedOrder.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4C6255]">{t.phone}</span>
                  <span className="font-mono-num text-[#112419]">{confirmedOrder.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4C6255]">
                    {t.district} / {t.sector}
                  </span>
                  <span className="text-[#112419]">
                    {confirmedOrder.district} {confirmedOrder.sector ? `· ${confirmedOrder.sector}` : ''}
                  </span>
                </div>
                <div className="border-t border-[#E6EDE8] pt-3 space-y-2">
                  {confirmedOrder.items.map((item) => (
                    <div key={item.productId} className="flex justify-between">
                      <span>
                        {item.productName} × {item.quantity}
                      </span>
                      <span className="font-mono-num">{formatMoney(item.lineTotalRwf, currency)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-[#E6EDE8] pt-3 flex justify-between font-semibold text-base text-[#112419]">
                  <span>{t.finalTotal}</span>
                  <span className="font-mono-num">{formatMoney(confirmedOrder.totalAmountRwf, currency)}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 no-print">
                <a
                  href={buildWhatsAppUrl(whatsappNumber, buildLocalizedWhatsappSummary())}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22]"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t.completeViaWhatsapp}</span>
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#CBD8CE] text-sm font-medium text-[#112419] hover:bg-[#F3F6F4]"
                >
                  <Printer className="w-4 h-4" />
                  <span>{t.printInvoice}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#4C6255] mb-1.5">
                    {t.customerTypeLabel}
                  </label>
                  <select
                    value={customerType}
                    onChange={(e) => {
                      const val = e.target.value as CustomerType;
                      onChangeCustomerType(val);
                      if (val === 'wholesale' || val === 'distributor' || val === 'pharmacy') {
                        setOrderType('wholesale');
                      } else {
                        setOrderType('retail');
                      }
                    }}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm text-[#112419]"
                  >
                    <option value="retail">{t.typeRetail}</option>
                    <option value="wholesale">{t.typeWholesale}</option>
                    <option value="distributor">{t.typeDistributor}</option>
                    <option value="pharmacy">{t.typePharmacy}</option>
                    <option value="individual">{t.typeIndividual}</option>
                  </select>
                </div>

                {pricing.items.length === 0 ? (
                  <div className="p-6 text-center rounded-xl border border-dashed border-[#CBD8CE] bg-[#FAFBF9] text-sm text-[#4C6255]">
                    {copy.emptyBag}
                  </div>
                ) : (
                  <div className="border border-[#DCE6DF] rounded-xl divide-y divide-[#E6EDE8]">
                    {pricing.items.map((item) => (
                      <div key={item.productId} className="p-4 flex items-center justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-sm text-[#112419] truncate">
                            {item.productName}
                          </div>
                          <div className="text-xs text-[#4C6255] font-mono-num">
                            {formatMoney(item.unitPriceRwf, currency)} × {item.quantity}
                            {item.discountPercent > 0 && (
                              <span className="text-[#166534] ml-2">
                                (-{item.discountPercent}% · {item.appliedRuleName})
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                            className="p-1.5 rounded border border-[#CBD8CE] hover:bg-[#F3F6F4]"
                            aria-label={copy.decreaseAria}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-sm font-mono-num font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                            className="p-1.5 rounded border border-[#CBD8CE] hover:bg-[#F3F6F4]"
                            aria-label={copy.increaseAria}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, 0)}
                            className="p-1.5 text-[#991B1B] hover:bg-red-50 rounded"
                            aria-label={copy.removeAria}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="text-right font-mono-num text-sm font-semibold text-[#112419] w-24 shrink-0">
                          {formatMoney(item.lineTotalRwf, currency)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {pricing.items.length > 0 && (
                  <div className="bg-[#F6F9F7] border border-[#DCE6DF] rounded-xl p-4 space-y-1.5 text-sm">
                    <div className="flex justify-between text-[#4C6255]">
                      <span>
                        {t.originalPrice} ({pricing.totalPackages} {copy.unitsWord})
                      </span>
                      <span className="font-mono-num">{formatMoney(pricing.subtotalRwf, currency)}</span>
                    </div>
                    <div className="flex justify-between text-[#166534] font-medium">
                      <span>{t.discount}</span>
                      <span className="font-mono-num">
                        -{formatMoney(pricing.totalDiscountRwf, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-base font-bold text-[#112419] pt-2 border-t border-[#DCE6DF]">
                      <span>{t.finalTotal}</span>
                      <span className="font-mono-num">{formatMoney(pricing.totalAmountRwf, currency)}</span>
                    </div>
                  </div>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 pt-2 border-t border-[#E6EDE8]">
                <input
                  type="text"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                />

                {error && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">{t.fullName} *</label>
                    <input
                      required
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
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
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">{t.emailOptional}</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">{t.orderTypeLabel}</label>
                    <select
                      value={orderType}
                      onChange={(e) => setOrderType(e.target.value as OrderType)}
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                    >
                      <option value="retail">{localizeOrderType('retail', language)}</option>
                      <option value="wholesale">{localizeOrderType('wholesale', language)}</option>
                      <option value="distributor_inquiry">
                        {localizeOrderType('distributor_inquiry', language)}
                      </option>
                      <option value="consultation_request">
                        {localizeOrderType('consultation_request', language)}
                      </option>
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
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">{t.sector}</label>
                    <input
                      type="text"
                      value={sector}
                      onChange={(e) => setSector(e.target.value)}
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">
                      {t.fulfillmentLabel}
                    </label>
                    <select
                      value={fulfillmentMethod}
                      onChange={(e) => setFulfillmentMethod(e.target.value as 'delivery' | 'pickup')}
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
                    >
                      <option value="delivery">{t.fulfillmentDelivery}</option>
                      <option value="pickup">{t.fulfillmentPickup}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">
                      {t.deliveryLocation} *
                    </label>
                    <input
                      required
                      type="text"
                      value={deliveryLocation}
                      onChange={(e) => setDeliveryLocation(e.target.value)}
                      placeholder={copy.deliveryPlaceholder}
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">
                      {copy.fulfillingBranch}
                    </label>
                    <select
                      value={branchId}
                      onChange={(e) => setBranchId(e.target.value)}
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.district})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">
                      {t.preferredContact}
                    </label>
                    <select
                      value={preferredContact}
                      onChange={(e) => setPreferredContact(e.target.value as any)}
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                    >
                      <option value="whatsapp">{localizeContactMethod('whatsapp', language)}</option>
                      <option value="phone">{localizeContactMethod('phone', language)}</option>
                      <option value="email">{localizeContactMethod('email', language)}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">{t.orderNotes}</label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 px-5 py-3 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] disabled:opacity-50"
                  >
                    {submitting ? copy.submitting : t.submitOrder}
                  </button>
                  <a
                    href={buildWhatsAppUrl(whatsappNumber, buildLocalizedWhatsappSummary())}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-[#14532D] text-[#14532D] text-sm font-semibold hover:bg-[#ECF2EE]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{t.completeViaWhatsapp}</span>
                  </a>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
