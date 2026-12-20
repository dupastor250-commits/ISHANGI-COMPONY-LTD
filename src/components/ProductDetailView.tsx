import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  FileCheck2,
  Leaf,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Printer,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  ThermometerSnowflake,
  Upload,
} from 'lucide-react';
import type {
  Appointment,
  Branch,
  Category,
  Currency,
  CustomerType,
  DiscountRule,
  Doctor,
  Language,
  Order,
  PaymentMethod,
} from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { api } from '../lib/api.ts';
import {
  buildWhatsAppUrl,
  formatMoney,
  getStrictText,
  hasStrictText,
  localizeCountry,
  localizeCustomerType,
  localizeError,
  localizePaymentMethod,
  TRANSLATIONS,
} from '../i18n.ts';
import { calculateOrderPricing } from '../server/pricing.ts';

interface ProductDetailViewProps {
  product: PublicProduct;
  allProducts: PublicProduct[];
  categories: Category[];
  branches: Branch[];
  doctors: Doctor[];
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
  onOrderCreated?: (order: Order) => void;
  onInquireProduct: (product: PublicProduct) => void;
}

export function ProductDetailView({
  product,
  allProducts,
  categories,
  branches,
  doctors,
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
  onOrderCreated,
  onInquireProduct,
}: ProductDetailViewProps) {
  const t = TRANSLATIONS[language];
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const [failedRelatedImages, setFailedRelatedImages] = useState<Record<string, boolean>>({});
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [actionTab, setActionTab] = useState<'buy' | 'doctor'>('buy');

  const [expressCheckoutOpen, setExpressCheckoutOpen] = useState(false);
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerDistrict, setBuyerDistrict] = useState('Ruhango');
  const [buyerDeliveryLocation, setBuyerDeliveryLocation] = useState('');
  const [fulfillmentMethod, setFulfillmentMethod] = useState<'delivery' | 'pickup'>('delivery');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mtn_momo');
  const [branchId, setBranchId] = useState(branches[0]?.id || '');
  const [buyerNotes, setBuyerNotes] = useState('');
  const [prescriberName, setPrescriberName] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [rxReferenceCode, setRxReferenceCode] = useState('');
  const [rxSlipUrl, setRxSlipUrl] = useState('');
  const [rxUploading, setRxUploading] = useState(false);
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const activeDoctors = useMemo(() => doctors.filter((d) => d.status === 'active'), [doctors]);
  const [selectedDoctorId, setSelectedDoctorId] = useState(activeDoctors[0]?.id || '');
  const [preferredDate, setPreferredDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [preferredTime, setPreferredTime] = useState('10:00');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [concern, setConcern] = useState('');
  const [aptSubmitting, setAptSubmitting] = useState(false);
  const [aptError, setAptError] = useState('');
  const [confirmedApt, setConfirmedApt] = useState<Appointment | null>(null);

  const name = getStrictText(product.name, language, true);

  useEffect(() => {
    setSelectedImageIdx(0);
    setImgFailed(false);
    setConfirmedOrder(null);
    setConfirmedApt(null);
    setOrderError('');
    setAptError('');
    setConcern(
      language === 'rw'
        ? `Inama ya muganga kuri ${name} (${product.sku})`
        : language === 'fr'
          ? `Demande de conseil médical concernant ${name} (${product.sku})`
          : `Medical consultation regarding ${name} (${product.sku})`
    );
  }, [product.id, product.sku, name, language]);

  useEffect(() => {
    if (!branchId && branches[0]?.id) setBranchId(branches[0].id);
  }, [branchId, branches]);

  useEffect(() => {
    if (!selectedDoctorId && activeDoctors[0]?.id) setSelectedDoctorId(activeDoctors[0].id);
  }, [selectedDoctorId, activeDoctors]);

  const category = categories.find((c) => c.id === product.categoryId);
  const images = product.images.length > 0 ? product.images : [];
  const activeImage = images[selectedImageIdx] || images[0] || '';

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
  const isRx = Boolean(product.requiresPrescription);

  const handleAdd = () => {
    onAddToOrder(product, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleRxSlipUpload = (file: File) => {
    setOrderError('');
    setRxUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = String(reader.result || '');
        const res = await api.uploadPrescriptionSlip(dataUrl);
        setRxSlipUrl(res.url);
      } catch (err: any) {
        setOrderError(localizeError(err?.message, language));
      } finally {
        setRxUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExpressOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderError('');
    if (isRx) {
      const hasDoc = prescriberName.trim().length >= 2;
      const hasProof = rxReferenceCode.trim().length >= 3 || rxSlipUrl.trim().length > 0;
      if (!hasDoc || !hasProof) {
        setOrderError(t.rxCheckoutMissingError);
        return;
      }
    }

    setOrderSubmitting(true);
    try {
      const orderType =
        customerType === 'wholesale' || customerType === 'distributor' || customerType === 'pharmacy'
          ? 'wholesale'
          : 'retail';
      const { order } = await api.submitOrder({
        customerName: buyerName,
        phone: buyerPhone,
        email: buyerEmail,
        district: buyerDistrict,
        sector: '',
        deliveryLocation:
          buyerDeliveryLocation.trim() ||
          (fulfillmentMethod === 'pickup' ? 'Branch Pickup' : buyerDistrict),
        fulfillmentMethod,
        paymentMethod,
        customerType,
        orderType,
        preferredContact: 'whatsapp',
        branchId: branchId || branches[0]?.id,
        notes: buyerNotes,
        language,
        items: [{ productId: product.id, quantity }],
        prescriptionInfo: isRx
          ? {
              prescriberName: prescriberName.trim(),
              clinicName: clinicName.trim(),
              referenceCode: rxReferenceCode.trim(),
              slipImageUrl: rxSlipUrl || undefined,
            }
          : undefined,
      });
      setConfirmedOrder(order);
      if (onOrderCreated) onOrderCreated(order);
    } catch (err: any) {
      setOrderError(localizeError(err?.message, language));
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handleMeetDoctorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAptError('');
    setAptSubmitting(true);
    try {
      const doc = activeDoctors.find((d) => d.id === selectedDoctorId) || activeDoctors[0];
      const { appointment } = await api.submitAppointment({
        doctorId: doc?.id || '',
        serviceName:
          language === 'rw'
            ? `Inama ku muti: ${name}`
            : language === 'fr'
              ? `Conseil médical : ${name}`
              : `Medicine Consultation: ${name}`,
        preferredDate,
        preferredTime,
        patientName,
        phone: patientPhone,
        email: patientEmail,
        concern,
      });
      setConfirmedApt(appointment);
    } catch (err: any) {
      setAptError(localizeError(err?.message, language));
    } finally {
      setAptSubmitting(false);
    }
  };

  const whatsappMessage =
    language === 'rw'
      ? `Muraho ISHANGI COMPANY LTD, nifuza inama z’umuhanga mu miti kuri ${name} (${product.sku}), Ingano: ${quantity} (${localizeCustomerType(customerType, language)}).`
      : language === 'fr'
        ? `Bonjour ISHANGI COMPANY LTD, je souhaite consulter un pharmacien au sujet de ${name} (Réf : ${product.sku}), Quantité : ${quantity} (${localizeCustomerType(customerType, language)}).`
        : `Hello ISHANGI COMPANY LTD, I would like to consult a pharmacist about ${name} (SKU: ${product.sku}), Quantity: ${quantity} (${localizeCustomerType(customerType, language)}).`;

  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, whatsappMessage);
  const inputCls =
    'rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]';

  return (
    <div className="bg-[#F8FAFC] text-[#002F56]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#A16207] hover:text-[#00447B] hover:underline mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.viewAllProducts}</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 space-y-4">
            {activeImage && !imgFailed && (
              <>
                <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-slate-200 bg-[#F8FAFC] p-2 sm:p-3 shadow-xs">
                  <img
                    src={activeImage}
                    alt={name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className={`w-full h-full rounded-xl ${
                      activeImage.startsWith('/assets/aistudio/') ||
                      activeImage.startsWith('/assets/pdf-products/')
                        ? 'object-contain bg-white p-2'
                        : 'object-cover'
                    }`}
                  />
                </div>
                {images.length > 1 && (
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {images.map((img, idx) => (
                      <button
                        key={`${img}-${idx}`}
                        type="button"
                        onClick={() => {
                          setImgFailed(false);
                          setSelectedImageIdx(idx);
                        }}
                        className={`w-20 h-16 rounded-xl overflow-hidden border bg-[#F8FAFC] transition-colors shrink-0 ${
                          idx === selectedImageIdx ? 'border-[#002F56] ring-2 ring-[#002F56]/40' : 'border-slate-200'
                        }`}
                      >
                        <img
                          src={img}
                          alt=""
                          referrerPolicy="no-referrer"
                          className={`w-full h-full ${
                            img.startsWith('/assets/aistudio/') || img.startsWith('/assets/pdf-products/')
                              ? 'object-contain bg-white'
                              : 'object-cover'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
              <h3 className="text-sm font-semibold text-[#002F56] mb-3">
                {t.locationsTitle} — {t.inStock}
              </h3>
              <div className="divide-y divide-slate-200 text-sm">
                {branchStockList.map(({ branch, quantity: qty }) => (
                  <div key={branch.id} className="py-2.5 flex items-center justify-between">
                    <span className="text-[#475569]">
                      {branch.name} ({branch.district})
                    </span>
                    <span className="font-mono-num font-semibold text-[#A16207]">
                      {qty}{' '}
                      {language === 'rw' ? 'udupaki' : language === 'fr' ? 'unités' : 'units'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    isRx ? 'text-[#002F56]' : 'text-[#A16207]'
                  }`}
                >
                  {isRx ? <ShieldAlert className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  <span>{isRx ? t.rxRequiredLabel : t.otcLabel}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#A16207] font-semibold">
                  {category ? getStrictText(category.name, language, true) : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{t.skuLabel}: {product.sku}</span>
                {(product.packageSize || '').trim() && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{product.packageSize}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className={inStock ? 'text-[#A16207] font-semibold' : 'text-red-700 font-semibold'}>
                  {inStock ? `${t.inStock} (${product.totalStock})` : t.outOfStock}
                </span>
              </div>

              <h1 className="text-3xl font-semibold text-[#002F56] leading-tight" style={{ textWrap: 'balance' }}>
                {name}
              </h1>

              {isRx && (
                <div className="rounded-xl bg-[#F1F5F9] border border-[#002F56]/25 px-4 py-3 text-xs text-[#002F56] flex items-start gap-2.5 leading-relaxed">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#002F56]" />
                  <span>{t.rxSafetyBanner}</span>
                </div>
              )}

              <p className="text-base text-[#475569] leading-relaxed">
                {getStrictText(product.description, language)}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3">
                  <div className="text-xs font-medium text-[#64748B]">{t.retailPrice}</div>
                  <div className="text-xl font-bold font-mono-num text-[#002F56] mt-0.5">
                    {product.retailPriceRwf > 0 ? formatMoney(product.retailPriceRwf, currency) : t.priceNotSet}
                  </div>
                </div>
                <div className="rounded-xl border border-[#EDA100]/45 bg-[#FEF9EC] px-4 py-3">
                  <div className="text-xs font-medium text-[#A16207]">{t.wholesalePrice}</div>
                  <div className="text-xl font-bold font-mono-num text-[#A16207] mt-0.5">
                    {product.wholesalePriceRwf !== null && product.wholesalePriceRwf > 0
                      ? formatMoney(product.wholesalePriceRwf, currency)
                      : '—'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#F1F5F9] border border-slate-200">
                <button
                  type="button"
                  onClick={() => setActionTab('buy')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                    actionTab === 'buy'
                      ? 'bg-[#002F56] text-white shadow-xs'
                      : 'text-[#475569] hover:text-[#002F56]'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>{t.buyOnlineTab}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionTab('doctor')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                    actionTab === 'doctor'
                      ? 'bg-[#002F56] text-white shadow-xs'
                      : 'text-[#475569] hover:text-[#002F56]'
                  }`}
                >
                  <Stethoscope className="w-4 h-4 shrink-0" />
                  <span>{t.meetDoctorTab}</span>
                </button>
              </div>

              {actionTab === 'buy' ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#F1F5F9] border border-slate-200 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1.5">
                          {t.customerTypeLabel}
                        </label>
                        <select
                          value={customerType}
                          onChange={(e) => onChangeCustomerType(e.target.value as CustomerType)}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#002F56] focus:outline-none focus:border-[#002F56]"
                        >
                          <option value="retail">{t.typeRetail}</option>
                          <option value="wholesale">{t.typeWholesale}</option>
                          <option value="distributor">{t.typeDistributor}</option>
                          <option value="pharmacy">{t.typePharmacy}</option>
                          <option value="individual">{t.typeIndividual}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1.5">
                          {language === 'rw'
                            ? 'Umubare w’Udupaki'
                            : language === 'fr'
                              ? 'Quantité (Unités)'
                              : 'Quantity (Packages)'}
                        </label>
                        <div className="flex items-center border border-slate-200 rounded-xl bg-[#F8FAFC] overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                            className="px-3 py-2 text-[#A16207] hover:bg-white"
                            aria-label={language === 'rw' ? 'Gabanya' : language === 'fr' ? 'Diminuer' : 'Decrease quantity'}
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={quantity}
                            onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                            className="w-full text-center text-sm font-mono-num font-semibold bg-transparent text-[#002F56] py-2 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setQuantity((q) => q + 1)}
                            className="px-3 py-2 text-[#A16207] hover:bg-white"
                            aria-label={language === 'rw' ? 'Ongeraho' : language === 'fr' ? 'Augmenter' : 'Increase quantity'}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {line && (
                      <div className="pt-3 border-t border-slate-200 space-y-1.5 text-sm">
                        {line.unitPriceRwf > 0 ? (
                          <>
                            <div className="flex justify-between text-[#475569]">
                              <span>{t.originalPrice} ({quantity}x)</span>
                              <span className="font-mono-num">{formatMoney(line.unitPriceRwf * quantity, currency)}</span>
                            </div>
                            {line.discountPercent > 0 && (
                              <div className="flex justify-between text-[#A16207] font-medium">
                                <span>
                                  {t.discount} ({line.discountPercent}% · {line.appliedRuleName})
                                </span>
                                <span className="font-mono-num">-{formatMoney(line.discountAmountRwf, currency)}</span>
                              </div>
                            )}
                            <div className="flex justify-between text-base font-semibold text-[#002F56] pt-1">
                              <span>{t.finalTotal}</span>
                              <span className="font-mono-num text-[#002F56]">{formatMoney(line.lineTotalRwf, currency)}</span>
                            </div>
                          </>
                        ) : (
                          <div className="flex justify-between text-sm font-semibold text-[#A16207] pt-1">
                            <span>{t.retailPrice}</span>
                            <span>{t.priceNotSet}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={handleAdd}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-40 transition-colors"
                    >
                      {addedFeedback ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      <span>
                        {addedFeedback
                          ? language === 'rw'
                            ? 'Byongewe mu Gikapu'
                            : language === 'fr'
                              ? 'Ajouté au Panier'
                              : 'Added to Cart'
                          : t.addToOrder}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={() => setExpressCheckoutOpen((v) => !v)}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full border border-slate-300 bg-[#F1F5F9] text-[#002F56] text-sm font-semibold hover:border-[#002F56] hover:text-[#00447B] disabled:opacity-40 transition-colors"
                    >
                      <ShoppingBag className="w-4 h-4 text-[#A16207]" />
                      <span>{t.expressOrderBtn}</span>
                    </button>
                  </div>

                  {confirmedOrder ? (
                    <div className="rounded-2xl bg-[#F1F5F9] border border-slate-200 p-5 space-y-3">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-[#002F56] shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-medium text-[#475569]">{t.orderRefLabel}</div>
                          <div className="text-xl font-bold font-mono-num text-[#002F56]">
                            {confirmedOrder.referenceNumber}
                          </div>
                          <div className="text-xs text-[#002F56] mt-1">
                            {confirmedOrder.customerName} · {localizePaymentMethod(confirmedOrder.paymentMethod, language)}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-[#002F56] hover:border-[#002F56]"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#A16207]" />
                          <span>{t.printInvoice}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    expressCheckoutOpen && (
                      <form
                        onSubmit={handleExpressOrderSubmit}
                        className="rounded-2xl bg-[#F1F5F9] border border-slate-200 p-5 space-y-3"
                      >
                        <div className="text-xs font-medium text-[#475569]">{t.expressOrderHint}</div>

                        {isRx && (
                          <div className="rounded-xl bg-white border border-[#002F56]/25 p-3.5 space-y-2.5 text-xs">
                            <div className="font-semibold text-[#A16207]">{t.rxCheckoutHeading}</div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <input
                                required
                                type="text"
                                value={prescriberName}
                                onChange={(e) => setPrescriberName(e.target.value)}
                                placeholder={t.rxPrescriberName}
                                className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                              />
                              <input
                                type="text"
                                value={clinicName}
                                onChange={(e) => setClinicName(e.target.value)}
                                placeholder={t.rxClinicName}
                                className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                              />
                              <input
                                type="text"
                                value={rxReferenceCode}
                                onChange={(e) => setRxReferenceCode(e.target.value)}
                                placeholder={t.rxReferenceCode}
                                className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-mono-num text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                              />
                              <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] text-[#002F56] font-semibold cursor-pointer">
                                {rxSlipUrl ? <FileCheck2 className="w-3.5 h-3.5 text-[#002F56]" /> : <Upload className="w-3.5 h-3.5 text-[#A16207]" />}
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
                        )}

                        {orderError && (
                          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                            {orderError}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                          <input
                            required
                            type="text"
                            value={buyerName}
                            onChange={(e) => setBuyerName(e.target.value)}
                            placeholder={`${t.fullName} *`}
                            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                          <input
                            required
                            type="tel"
                            value={buyerPhone}
                            onChange={(e) => setBuyerPhone(e.target.value)}
                            placeholder={`${t.phone} *`}
                            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                          <input
                            type="email"
                            value={buyerEmail}
                            onChange={(e) => setBuyerEmail(e.target.value)}
                            placeholder={t.emailOptional}
                            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                          <input
                            required
                            type="text"
                            value={buyerDistrict}
                            onChange={(e) => setBuyerDistrict(e.target.value)}
                            placeholder={`${t.district} *`}
                            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                          <select
                            value={fulfillmentMethod}
                            onChange={(e) => setFulfillmentMethod(e.target.value as 'delivery' | 'pickup')}
                            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#002F56] focus:outline-none focus:border-[#002F56]"
                          >
                            <option value="delivery">{t.fulfillmentDelivery}</option>
                            <option value="pickup">{t.fulfillmentPickup}</option>
                          </select>
                          <select
                            value={paymentMethod}
                            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#002F56] focus:outline-none focus:border-[#002F56]"
                          >
                            <option value="mtn_momo">{t.payMtnMomo}</option>
                            <option value="airtel_money">{t.payAirtelMoney}</option>
                            <option value="cash_on_delivery">{t.payCashOnDelivery}</option>
                            <option value="bank_transfer">{t.payBankTransfer}</option>
                          </select>
                          <select
                            value={branchId}
                            onChange={(e) => setBranchId(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#002F56] focus:outline-none focus:border-[#002F56]"
                          >
                            {branches.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name} ({b.district})
                              </option>
                            ))}
                          </select>
                          <input
                            required
                            type="text"
                            value={buyerDeliveryLocation}
                            onChange={(e) => setBuyerDeliveryLocation(e.target.value)}
                            placeholder={`${t.deliveryLocation} *`}
                            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={buyerNotes}
                          onChange={(e) => setBuyerNotes(e.target.value)}
                          placeholder={t.orderNotes}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                        <button
                          type="submit"
                          disabled={orderSubmitting || rxUploading}
                          className="w-full py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50"
                        >
                          {orderSubmitting ? '...' : t.submitOrder}
                        </button>
                      </form>
                    )
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#F1F5F9] border border-slate-200 text-xs text-[#475569] leading-relaxed">
                    {t.meetDoctorHint}
                  </div>

                  {confirmedApt ? (
                    <div className="rounded-2xl bg-[#F1F5F9] border border-slate-200 p-5 space-y-2">
                      <div className="flex items-center gap-2 text-[#A16207] font-semibold">
                        <CheckCircle2 className="w-5 h-5" />
                        <span>{t.appointmentConfirmedTitle}</span>
                      </div>
                      <div className="text-lg font-bold font-mono-num text-[#002F56]">
                        {confirmedApt.referenceNumber}
                      </div>
                      <div className="text-xs text-[#475569]">
                        {t.doctorLabel}: {confirmedApt.doctorName} · {confirmedApt.preferredDate} {confirmedApt.preferredTime}
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleMeetDoctorSubmit} className="space-y-3">
                      {aptError && (
                        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                          {aptError}
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          {t.selectDoctorLabel} *
                        </label>
                        <select
                          required
                          value={selectedDoctorId}
                          onChange={(e) => setSelectedDoctorId(e.target.value)}
                          className={`w-full ${inputCls}`}
                        >
                          {activeDoctors.map((doc) => (
                            <option key={doc.id} value={doc.id}>
                              {doc.fullName} — {getStrictText(doc.specialty, language, true)} ({doc.availability})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#475569] mb-1">
                            {t.preferredDateLabel} *
                          </label>
                          <input
                            required
                            type="date"
                            value={preferredDate}
                            onChange={(e) => setPreferredDate(e.target.value)}
                            className={`w-full ${inputCls}`}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#475569] mb-1">
                            {t.preferredTimeLabel} *
                          </label>
                          <input
                            required
                            type="time"
                            value={preferredTime}
                            onChange={(e) => setPreferredTime(e.target.value)}
                            className={`w-full ${inputCls}`}
                          />
                        </div>
                        <input
                          required
                          type="text"
                          value={patientName}
                          onChange={(e) => setPatientName(e.target.value)}
                          placeholder={`${t.fullName} *`}
                          className={inputCls}
                        />
                        <input
                          required
                          type="tel"
                          value={patientPhone}
                          onChange={(e) => setPatientPhone(e.target.value)}
                          placeholder={`${t.phone} *`}
                          className={inputCls}
                        />
                      </div>

                      <input
                        type="email"
                        value={patientEmail}
                        onChange={(e) => setPatientEmail(e.target.value)}
                        placeholder={t.emailOptional}
                        className={`w-full ${inputCls}`}
                      />
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          {t.consultationReasonLabel}
                        </label>
                        <textarea
                          required
                          rows={2}
                          value={concern}
                          onChange={(e) => setConcern(e.target.value)}
                          className={`w-full ${inputCls}`}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={aptSubmitting}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50 transition-colors"
                      >
                        <Calendar className="w-4 h-4" />
                        <span>{aptSubmitting ? '...' : t.bookWithDoctorBtn}</span>
                      </button>
                    </form>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-3 border-t border-slate-200">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-slate-200 bg-[#F1F5F9] text-[#002F56] text-xs font-semibold hover:border-[#002F56] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#002F56]" />
                  <span>{t.consultPharmacist}</span>
                </a>

                <button
                  type="button"
                  onClick={() => onInquireProduct(product)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-slate-200 bg-[#F8FAFC] text-[#002F56] text-xs font-medium hover:border-[#002F56] transition-colors"
                >
                  <span>{t.askAboutProduct}</span>
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs">
              {hasStrictText(product.medicalUse, language) && (
                <div className="p-4 rounded-xl bg-[#F1F5F9] border border-slate-200 text-sm">
                  <h3 className="font-semibold text-[#002F56] mb-1">{t.medicalUseLabel}</h3>
                  <p className="text-[#475569]">{getStrictText(product.medicalUse, language)}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#475569] mb-1">
                    <Package className="w-3.5 h-3.5 text-[#A16207]" />
                    <span>{t.packagingLabel}</span>
                  </div>
                  <p className="text-[#002F56]">{getStrictText(product.packaging, language)}</p>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#475569] mb-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#A16207]" />
                    <span>{t.manufacturerLabel}</span>
                  </div>
                  <p className="text-[#002F56]">{product.manufacturerInfo}</p>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#475569] mb-1">
                    <Leaf className="w-3.5 h-3.5 text-[#A16207]" />
                    <span>{t.originLabel}</span>
                  </div>
                  <p className="text-[#002F56]">{localizeCountry(product.productOrigin, language)}</p>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 text-sm">
                <h3 className="font-semibold text-[#002F56] mb-1">{t.ingredientsLabel}</h3>
                <p className="text-[#475569]">
                  {hasStrictText(product.ingredients, language)
                    ? getStrictText(product.ingredients, language)
                    : t.notSpecifiedPdf}
                </p>
              </div>

              <div className="border-t border-slate-200 pt-4 text-sm">
                <h3 className="font-semibold text-[#002F56] mb-1">{t.usageLabel}</h3>
                <p className="text-[#475569]">{getStrictText(product.usageInfo, language)}</p>
              </div>

              <div className="border-t border-slate-200 pt-4 text-sm">
                <div className="flex items-center gap-1.5 font-semibold text-[#002F56] mb-1">
                  <ThermometerSnowflake className="w-4 h-4 text-[#A16207]" />
                  <span>{t.storageLabel}</span>
                </div>
                <p className="text-[#475569]">{getStrictText(product.storageInstructions, language)}</p>
              </div>

              <div className="border-t border-slate-200 pt-4 text-sm">
                <h3 className="font-semibold text-[#002F56] mb-1">{t.registrationLabel}</h3>
                <p className="text-[#475569]">
                  {product.registrationInfo ||
                    (language === 'rw'
                      ? 'Bicungwa n’ubuyobozi bwa ISHANGI COMPANY LTD'
                      : language === 'fr'
                        ? 'Géré par l’administration d’ISHANGI COMPANY LTD'
                        : 'Managed by ISHANGI COMPANY LTD')}
                </p>
              </div>

              <div className="rounded-xl bg-[#F1F5F9] border border-[#002F56]/25 p-4 text-xs text-[#002F56] flex gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#002F56]" />
                <div>
                  <div className="font-semibold text-[#A16207] mb-1">{t.warningsLabel}</div>
                  <p className="text-[#475569]">{getStrictText(product.warnings, language)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <section className="mt-6 pt-5 border-t border-slate-200">
            <h2 className="text-2xl font-semibold text-[#002F56] mb-6">{t.relatedProducts}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectProduct(rel)}
                  className="text-left bg-white border border-slate-200 rounded-2xl p-4 hover:border-[#002F56] transition-colors flex items-center gap-4 shadow-xs"
                >
                  {rel.images[0] && !failedRelatedImages[rel.id] && (
                    <img
                      src={rel.images[0]}
                      alt={getStrictText(rel.name, language, true)}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedRelatedImages((prev) => ({ ...prev, [rel.id]: true }))}
                      className={`w-20 h-16 rounded-xl shrink-0 border border-slate-200 ${
                        rel.images[0]?.startsWith('/assets/pdf-products/') ||
                        rel.images[0]?.startsWith('/assets/aistudio/')
                          ? 'object-contain bg-white p-0.5'
                          : 'object-cover bg-[#F8FAFC]'
                      }`}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold text-[#002F56] text-sm line-clamp-1">
                      {getStrictText(rel.name, language, true)}
                    </div>
                    <div className="text-xs text-[#002F56] font-mono-num font-semibold mt-1">
                      {rel.retailPriceRwf > 0 ? formatMoney(rel.retailPriceRwf, currency) : t.priceNotSet}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
