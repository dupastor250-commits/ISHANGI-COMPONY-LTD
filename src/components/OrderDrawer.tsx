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
import { buildWhatsAppUrl, formatMoney, TRANSLATIONS } from '../i18n.ts';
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
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [district, setDistrict] = useState('Ruhango');
  const [sector, setSector] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('retail');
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
      setError(err.message || 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappSummaryText = confirmedOrder
    ? `Hello ISHANGI COMPANY LTD, I just submitted order ${confirmedOrder.referenceNumber} (${formatMoney(
        confirmedOrder.totalAmountRwf,
        'RWF'
      )}) for ${confirmedOrder.customerName}, District: ${confirmedOrder.district}.`
    : `Hello ISHANGI COMPANY LTD, I would like to place a ${customerType} order:\n${pricing.items
        .map(
          (item) =>
            `- ${item.productName} (${item.sku}) x${item.quantity} = ${formatMoney(
              item.lineTotalRwf,
              'RWF'
            )}`
        )
        .join('\n')}\nTotal: ${formatMoney(pricing.totalAmountRwf, 'RWF')}\nName: ${customerName}\nDistrict: ${district}`;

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
            aria-label="Close order drawer"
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
                  <p className="text-sm text-[#364A3E] mt-1">
                    Save this reference number to track your order status anytime or share it with our Ruhango dispatch team.
                  </p>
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
                  <span className="text-[#4C6255]">{t.district} / {t.sector}</span>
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
                  href={buildWhatsAppUrl(whatsappNumber, whatsappSummaryText)}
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
              {/* Customer Type & Cart Items */}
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
                    Your order bag is empty. Add herbal products from the catalog, or submit a consultation / distributor inquiry below.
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
                            aria-label="Decrease"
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
                            aria-label="Increase"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, 0)}
                            className="p-1.5 text-[#991B1B] hover:bg-red-50 rounded"
                            aria-label="Remove item"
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
                      <span>{t.originalPrice} ({pricing.totalPackages} packages)</span>
                      <span className="font-mono-num">{formatMoney(pricing.subtotalRwf, currency)}</span>
                    </div>
                    <div className="flex justify-between text-[#166534] font-medium">
                      <span>{t.discount}</span>
                      <span className="font-mono-num">-{formatMoney(pricing.totalDiscountRwf, currency)}</span>
                    </div>
                    <div className="flex justify-between text-base font-bold text-[#112419] pt-2 border-t border-[#DCE6DF]">
                      <span>{t.finalTotal}</span>
                      <span className="font-mono-num">{formatMoney(pricing.totalAmountRwf, currency)}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Order Details Form */}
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
                      <option value="retail">Retail Order</option>
                      <option value="wholesale">Wholesale Order</option>
                      <option value="distributor_inquiry">Distributor Inquiry</option>
                      <option value="consultation_request">Product Consultation Request</option>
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

                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">{t.deliveryLocation} *</label>
                  <input
                    required
                    type="text"
                    value={deliveryLocation}
                    onChange={(e) => setDeliveryLocation(e.target.value)}
                    placeholder="Street, cell, or pickup preference"
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">Fulfilling Branch</label>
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
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">{t.preferredContact}</label>
                    <select
                      value={preferredContact}
                      onChange={(e) => setPreferredContact(e.target.value as any)}
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                    >
                      <option value="whatsapp">WhatsApp</option>
                      <option value="phone">Phone Call</option>
                      <option value="email">Email</option>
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
                    {submitting ? 'Submitting...' : t.submitOrder}
                  </button>
                  <a
                    href={buildWhatsAppUrl(whatsappNumber, whatsappSummaryText)}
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
