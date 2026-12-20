import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  Branch,
  Currency,
  CustomerType,
  DiscountRule,
  Language,
  Order,
  OrderType,
  PaymentMethod,
} from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { api } from '../lib/api.ts';
import {
  buildWhatsAppUrl,
  formatMoney,
  localizeContactMethod,
  localizeCustomerType,
  localizeError,
  localizeOrderStatus,
  localizeOrderType,
  localizePaymentMethod,
  localizePaymentStatus,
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
  highlightProductId?: string | null;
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
    orderStatusLabel: string;
    paymentStatusLabel: string;
    paymentPendingNote: string;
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
    orderStatusLabel: 'Aho ikomandishi igeze',
    paymentStatusLabel: 'Imimerere y’ubwishyu',
    paymentPendingNote:
      'Ikomandishi yawe yabitswe mu bubiko bwa ISHANGI. Ubwishyu ntiburagenzurwa: ikipe yacu izakuvugisha kuri telefoni cyangwa WhatsApp kugira ngo yemeze ubwishyu n’igihe uzabona imiti.',
  },
  en: {
    refNote:
      'Save this reference number to track your order status anytime or share it with our Ruhango dispatch team.',
    emptyBag:
      'Your cart is empty. Add medicines from the pharmacy catalog, or submit a pharmacist consultation below.',
    unitsWord: 'packages',
    deliveryPlaceholder: 'Street, cell, or pickup preference',
    fulfillingBranch: 'Fulfilling Branch',
    submitting: 'Submitting...',
    decreaseAria: 'Decrease quantity',
    increaseAria: 'Increase quantity',
    removeAria: 'Remove item',
    orderStatusLabel: 'Order status',
    paymentStatusLabel: 'Payment status',
    paymentPendingNote:
      'Your order has been recorded with ISHANGI COMPANY LTD. Payment is not yet verified online—our team will contact you to confirm payment instructions and delivery/pickup.',
  },
  fr: {
    refNote: 'Conservez cette référence pour suivre votre commande à tout moment auprès de notre équipe.',
    emptyBag:
      'Votre panier est vide. Ajoutez des médicaments depuis la pharmacie ou envoyez une demande ci-dessous.',
    unitsWord: 'boîtes',
    deliveryPlaceholder: 'Rue, secteur ou point de retrait',
    fulfillingBranch: 'Agence de Traitement',
    submitting: 'Envoi en cours...',
    decreaseAria: 'Diminuer la quantité',
    increaseAria: 'Augmenter la quantité',
    removeAria: 'Retirer l’article',
    orderStatusLabel: 'Statut de la commande',
    paymentStatusLabel: 'Statut du paiement',
    paymentPendingNote:
      'Votre commande est enregistrée auprès de ISHANGI COMPANY LTD. Le paiement n’est pas encore vérifié en ligne : notre équipe vous contactera pour confirmer les modalités de paiement et de livraison.',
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
  highlightProductId,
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
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mtn_momo');
  const [preferredContact, setPreferredContact] = useState<'whatsapp' | 'phone' | 'email'>('whatsapp');
  const [branchId, setBranchId] = useState(branches[0]?.id || '');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [prescriberName, setPrescriberName] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [rxReferenceCode, setRxReferenceCode] = useState('');
  const [rxSlipUrl, setRxSlipUrl] = useState('');
  const [rxUploading, setRxUploading] = useState(false);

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

  const hasRxItems = useMemo(
    () =>
      cart.some((entry) => {
        const prod = products.find((p) => p.id === entry.productId);
        return Boolean(prod?.requiresPrescription);
      }),
    [cart, products]
  );

  if (!open) return null;

  const handleRxSlipUpload = (file: File) => {
    setError('');
    setRxUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = String(reader.result || '');
        const res = await api.uploadPrescriptionSlip(dataUrl);
        setRxSlipUrl(res.url);
      } catch (err: any) {
        setError(localizeError(err?.message, language));
      } finally {
        setRxUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (hasRxItems) {
      const hasDoc = prescriberName.trim().length >= 2;
      const hasProof = rxReferenceCode.trim().length >= 3 || rxSlipUrl.trim().length > 0;
      if (!hasDoc || !hasProof) {
        setError(t.rxCheckoutMissingError);
        return;
      }
    }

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
        paymentMethod,
        customerType,
        orderType,
        preferredContact,
        branchId: branchId || branches[0]?.id,
        notes,
        language,
        items: cart,
        prescriptionInfo: hasRxItems
          ? {
              prescriberName: prescriberName.trim(),
              clinicName: clinicName.trim(),
              referenceCode: rxReferenceCode.trim(),
              slipImageUrl: rxSlipUrl || undefined,
            }
          : undefined,
        website_hp: honeypot,
      });
      setConfirmedOrder(order);
      onOrderCreated(order);
      onClearCart();
      setPrescriberName('');
      setClinicName('');
      setRxReferenceCode('');
      setRxSlipUrl('');
    } catch (err: any) {
      setError(localizeError(err?.message, language));
    } finally {
      setSubmitting(false);
    }
  };

  const buildLocalizedWhatsappSummary = () => {
    if (confirmedOrder) {
      const orderTotalLabel =
        confirmedOrder.totalAmountRwf > 0
          ? formatMoney(confirmedOrder.totalAmountRwf, 'RWF')
          : t.quoteOrderNote;
      if (language === 'rw') {
        return `Muraho ISHANGI COMPANY LTD, ntanze ikomandishi ${confirmedOrder.referenceNumber} (${orderTotalLabel}) ku izina rya ${confirmedOrder.customerName}, Akarere: ${confirmedOrder.district}.`;
      }
      if (language === 'fr') {
        return `Bonjour ISHANGI COMPANY LTD, je viens d’enregistrer la commande ${confirmedOrder.referenceNumber} (${orderTotalLabel}) pour ${confirmedOrder.customerName}, District : ${confirmedOrder.district}.`;
      }
      return `Hello ISHANGI COMPANY LTD, I just submitted order ${confirmedOrder.referenceNumber} (${orderTotalLabel}) for ${confirmedOrder.customerName}, District: ${confirmedOrder.district}.`;
    }

    const lines = pricing.items
      .map(
        (item) =>
          `- ${item.productName} (${item.sku}) x${item.quantity} = ${
            item.lineTotalRwf > 0 ? formatMoney(item.lineTotalRwf, 'RWF') : t.priceNotSet
          }`
      )
      .join('\n');
    const summaryTotalLabel =
      pricing.totalAmountRwf > 0 ? formatMoney(pricing.totalAmountRwf, 'RWF') : t.quoteOrderNote;

    if (language === 'rw') {
      return `Muraho ISHANGI COMPANY LTD, nifuza gutumiza imiti (${localizeCustomerType(
        customerType,
        'rw'
      )}):\n${lines}\n${t.finalTotal}: ${summaryTotalLabel}\n${t.fullName}: ${customerName}\n${t.district}: ${district}`;
    }
    if (language === 'fr') {
      return `Bonjour ISHANGI COMPANY LTD, je souhaite passer commande (${localizeCustomerType(
        customerType,
        'fr'
      )}) :\n${lines}\n${t.finalTotal} : ${summaryTotalLabel}\n${t.fullName} : ${customerName}\n${t.district} : ${district}`;
    }
    return `Hello ISHANGI COMPANY LTD, I would like to place an order (${localizeCustomerType(
      customerType,
      'en'
    )}):\n${lines}\nTotal: ${summaryTotalLabel}\nName: ${customerName}\nDistrict: ${district}`;
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#001631]/65 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white text-[#002F56] border-l border-slate-200 h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className="sticky top-0 z-10 bg-[#002F56] border-b border-[#002244] px-6 py-4 flex items-center justify-between no-print">
          <h2 className="text-xl font-semibold text-white">
            {confirmedOrder ? t.orderConfirmedTitle : t.orderFormTitle}
          </h2>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            className="p-2 rounded-full text-slate-200 hover:bg-white/10 hover:text-white"
            aria-label={t.closeLabel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {confirmedOrder ? (
            <div className="space-y-6">
              <div className="p-5 rounded-2xl bg-[#F1F5F9] border border-slate-200 flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#002F56] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-medium text-[#475569]">{t.orderRefLabel}</div>
                  <div className="text-2xl font-bold font-mono-num text-[#002F56]">
                    {confirmedOrder.referenceNumber}
                  </div>
                  <p className="text-sm text-[#475569] mt-1">{copy.refNote}</p>
                </div>
              </div>

              <div className="border border-slate-200 bg-[#F8FAFC] rounded-2xl p-5 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#475569]">{t.fullName}</span>
                  <span className="font-semibold text-[#002F56]">{confirmedOrder.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">{t.phone}</span>
                  <span className="font-mono-num text-[#002F56]">{confirmedOrder.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">
                    {t.district} / {t.sector}
                  </span>
                  <span className="text-[#002F56]">
                    {confirmedOrder.district} {confirmedOrder.sector ? `· ${confirmedOrder.sector}` : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">{t.paymentMethodLabel}</span>
                  <span className="font-medium text-[#002F56]">
                    {localizePaymentMethod(confirmedOrder.paymentMethod, language)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">{copy.orderStatusLabel}</span>
                  <span className="font-medium text-[#002F56]">
                    {localizeOrderStatus(confirmedOrder.status, language)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">{copy.paymentStatusLabel}</span>
                  <span className="font-semibold text-[#854d0e]">
                    {localizePaymentStatus(confirmedOrder.paymentStatus || 'pending', language)}
                  </span>
                </div>
                {(confirmedOrder.paymentStatus || 'pending') !== 'paid' && (
                  <div className="rounded-xl bg-[#fef9ec] border border-[#f2d68a] p-3 text-xs text-[#5c3b09] leading-relaxed">
                    {copy.paymentPendingNote}
                  </div>
                )}
                {confirmedOrder.prescriptionInfo && (
                  <div className="rounded-xl bg-[#F1F5F9] border border-[#002F56]/25 p-3 text-xs text-[#002F56] space-y-1">
                    <div className="font-semibold text-[#A16207]">{t.rxCheckoutHeading}</div>
                    <div>
                      {confirmedOrder.prescriptionInfo.prescriberName}
                      {confirmedOrder.prescriptionInfo.clinicName
                        ? ` · ${confirmedOrder.prescriptionInfo.clinicName}`
                        : ''}
                    </div>
                    {confirmedOrder.prescriptionInfo.referenceCode && (
                      <div className="font-mono-num text-[#002F56]">{confirmedOrder.prescriptionInfo.referenceCode}</div>
                    )}
                  </div>
                )}
                <div className="border-t border-slate-200 pt-3 space-y-2 text-[#475569]">
                  {confirmedOrder.items.map((item) => (
                    <div key={item.productId} className="flex justify-between">
                      <span>
                        {item.productName} × {item.quantity}
                      </span>
                      <span className="font-mono-num text-[#002F56]">
                        {item.lineTotalRwf > 0 ? formatMoney(item.lineTotalRwf, currency) : t.priceNotSet}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-slate-200 pt-3 flex justify-between font-semibold text-base text-[#002F56]">
                  <span>{t.finalTotal}</span>
                  <span className="font-mono-num text-[#002F56]">
                    {confirmedOrder.totalAmountRwf > 0
                      ? formatMoney(confirmedOrder.totalAmountRwf, currency)
                      : t.quoteOrderNote}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 no-print">
                <a
                  href={buildWhatsAppUrl(whatsappNumber, buildLocalizedWhatsappSummary())}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D]"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t.completeViaWhatsapp}</span>
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-slate-200 bg-[#F1F5F9] text-sm font-medium text-[#002F56] hover:border-[#002F56]"
                >
                  <Printer className="w-4 h-4 text-[#A16207]" />
                  <span>{t.printInvoice}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1.5">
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
                    className={inputCls}
                  >
                    <option value="retail">{t.typeRetail}</option>
                    <option value="wholesale">{t.typeWholesale}</option>
                    <option value="distributor">{t.typeDistributor}</option>
                    <option value="pharmacy">{t.typePharmacy}</option>
                    <option value="individual">{t.typeIndividual}</option>
                  </select>
                </div>

                {pricing.items.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] text-sm text-[#475569]">
                    {copy.emptyBag}
                  </div>
                ) : (
                  <div className="border border-slate-200 bg-[#F8FAFC] rounded-2xl divide-y divide-slate-200">
                    {pricing.items.map((item) => {
                      const prod = products.find((p) => p.id === item.productId);
                      const isRx = Boolean(prod?.requiresPrescription);
                      const isHighlighted = Boolean(highlightProductId && item.productId === highlightProductId);
                      return (
                        <div
                          key={item.productId}
                          className={`p-4 flex items-center justify-between gap-4 transition-colors ${
                            isHighlighted ? 'bg-[#e6f5eb]' : ''
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-[#002F56] truncate">
                                {item.productName}
                              </span>
                              {isRx && (
                                <span className="text-[11px] font-semibold text-[#002F56] shrink-0">
                                  · Rx
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#475569] font-mono-num">
                              {item.unitPriceRwf > 0
                                ? `${formatMoney(item.unitPriceRwf, currency)} × ${item.quantity}`
                                : `${t.priceNotSet} · ×${item.quantity}`}
                              {item.unitPriceRwf > 0 && item.discountPercent > 0 && (
                                <span className="text-[#A16207] ml-2">
                                  (-{item.discountPercent}% · {item.appliedRuleName})
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#002F56] text-[#002F56]"
                              aria-label={copy.decreaseAria}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center text-sm font-mono-num font-semibold text-[#002F56]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#002F56] text-[#002F56]"
                              aria-label={copy.increaseAria}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, 0)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                              aria-label={copy.removeAria}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="text-right font-mono-num text-sm font-semibold text-[#002F56] w-28 shrink-0">
                            {item.lineTotalRwf > 0 ? formatMoney(item.lineTotalRwf, currency) : t.priceNotSet}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {pricing.items.length > 0 && (
                  <div className="bg-[#F1F5F9] border border-slate-200 rounded-2xl p-4 space-y-1.5 text-sm">
                    {pricing.totalAmountRwf > 0 ? (
                      <>
                        <div className="flex justify-between text-[#475569]">
                          <span>
                            {t.originalPrice} ({pricing.totalPackages} {copy.unitsWord})
                          </span>
                          <span className="font-mono-num">{formatMoney(pricing.subtotalRwf, currency)}</span>
                        </div>
                        <div className="flex justify-between text-[#A16207] font-medium">
                          <span>{t.discount}</span>
                          <span className="font-mono-num">
                            -{formatMoney(pricing.totalDiscountRwf, currency)}
                          </span>
                        </div>
                        <div className="flex justify-between text-base font-bold text-[#002F56] pt-2 border-t border-slate-200">
                          <span>{t.finalTotal}</span>
                          <span className="font-mono-num text-[#002F56]">
                            {formatMoney(pricing.totalAmountRwf, currency)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between items-center text-sm font-semibold text-[#A16207]">
                        <span>
                          {t.finalTotal} ({pricing.totalPackages} {copy.unitsWord})
                        </span>
                        <span>{t.quoteOrderNote}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 pt-3 border-t border-slate-200">
                <input
                  type="text"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                />

                {hasRxItems && (
                  <div className="rounded-2xl bg-[#F1F5F9] border border-[#002F56]/25 p-4 space-y-3">
                    <div className="flex items-start gap-2.5 text-[#002F56]">
                      <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                      <div>
                        <h3 className="text-sm font-semibold text-[#002F56]">{t.rxCheckoutHeading}</h3>
                        <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">{t.rxSafetyBanner}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-[#002F56] mb-1">
                          {t.rxPrescriberName}
                        </label>
                        <input
                          required
                          type="text"
                          value={prescriberName}
                          onChange={(e) => setPrescriberName(e.target.value)}
                          placeholder="Dr. ..."
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#002F56] mb-1">{t.rxClinicName}</label>
                        <input
                          type="text"
                          value={clinicName}
                          onChange={(e) => setClinicName(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#002F56] focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#002F56] mb-1">
                          {t.rxReferenceCode}
                        </label>
                        <input
                          type="text"
                          value={rxReferenceCode}
                          onChange={(e) => setRxReferenceCode(e.target.value)}
                          placeholder="RX-2026-..."
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm font-mono-num text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div className="flex flex-col justify-end">
                        <label className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] text-[#002F56] font-semibold cursor-pointer hover:border-[#002F56]">
                          {rxSlipUrl ? <FileCheck2 className="w-4 h-4 text-[#002F56]" /> : <Upload className="w-4 h-4 text-[#A16207]" />}
                          <span className="truncate">
                            {rxUploading ? t.rxUploadingSlip : rxSlipUrl ? t.rxSlipUploaded : t.rxUploadSlip}
                          </span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleRxSlipUpload(file);
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    {rxSlipUrl && (
                      <div className="flex items-center gap-3 pt-1">
                        <img
                          src={rxSlipUrl}
                          alt={t.rxSlipUploaded}
                          className="w-16 h-12 rounded-lg object-cover border border-slate-200 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setRxSlipUrl('')}
                          className="text-xs font-semibold text-red-700 hover:underline"
                        >
                          {copy.removeAria}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">{t.fullName} *</label>
                    <input
                      required
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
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
                    <label className="block text-xs font-medium text-[#475569] mb-1">{t.emailOptional}</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">{t.orderTypeLabel}</label>
                    <select
                      value={orderType}
                      onChange={(e) => setOrderType(e.target.value as OrderType)}
                      className={inputCls}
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
                    <label className="block text-xs font-medium text-[#475569] mb-1">{t.sector}</label>
                    <input
                      type="text"
                      value={sector}
                      onChange={(e) => setSector(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      {t.fulfillmentLabel}
                    </label>
                    <select
                      value={fulfillmentMethod}
                      onChange={(e) => setFulfillmentMethod(e.target.value as 'delivery' | 'pickup')}
                      className={inputCls}
                    >
                      <option value="delivery">{t.fulfillmentDelivery}</option>
                      <option value="pickup">{t.fulfillmentPickup}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      {t.deliveryLocation} *
                    </label>
                    <input
                      required
                      type="text"
                      value={deliveryLocation}
                      onChange={(e) => setDeliveryLocation(e.target.value)}
                      placeholder={copy.deliveryPlaceholder}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      {copy.fulfillingBranch}
                    </label>
                    <select
                      value={branchId}
                      onChange={(e) => setBranchId(e.target.value)}
                      className={inputCls}
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.district})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      {t.paymentMethodLabel}
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className={inputCls}
                    >
                      <option value="mtn_momo">{t.payMtnMomo}</option>
                      <option value="airtel_money">{t.payAirtelMoney}</option>
                      <option value="cash_on_delivery">{t.payCashOnDelivery}</option>
                      <option value="bank_transfer">{t.payBankTransfer}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      {t.preferredContact}
                    </label>
                    <select
                      value={preferredContact}
                      onChange={(e) => setPreferredContact(e.target.value as any)}
                      className={inputCls}
                    >
                      <option value="whatsapp">{localizeContactMethod('whatsapp', language)}</option>
                      <option value="phone">{localizeContactMethod('phone', language)}</option>
                      <option value="email">{localizeContactMethod('email', language)}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{t.orderNotes}</label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={submitting || rxUploading}
                    className="flex-1 px-5 py-3 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50 transition-colors"
                  >
                    {submitting ? copy.submitting : t.submitOrder}
                  </button>
                  <a
                    href={buildWhatsAppUrl(whatsappNumber, buildLocalizedWhatsappSummary())}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full border border-slate-200 bg-[#F1F5F9] text-[#002F56] text-sm font-semibold hover:border-[#002F56]"
                  >
                    <MessageCircle className="w-4 h-4 text-[#002F56]" />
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
