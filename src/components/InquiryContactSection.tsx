import { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { Inquiry, Language, SiteContent } from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { api } from '../lib/api.ts';
import {
  buildWhatsAppUrl,
  getStrictText,
  localizeContactMethod,
  localizeError,
  localizeInquiryCategory,
  localizeOpeningHours,
  TRANSLATIONS,
} from '../i18n.ts';

interface InquiryContactSectionProps {
  siteContent: SiteContent;
  products: PublicProduct[];
  language: Language;
  preselectedProductId?: string | null;
}

const INQUIRY_CATEGORIES: Inquiry['category'][] = [
  'product_question',
  'health_inquiry',
  'wholesale',
  'distributor',
  'complaint',
  'general',
];

const COPY: Record<
  Language,
  {
    openingHours: string;
    receivedTitle: string;
    receivedDesc: string;
    sendAnother: string;
    categoryLabel: string;
    relatedProductLabel: string;
    noProductOption: string;
    preferredRespLabel: string;
    subjectLabel: string;
    subjectPlaceholder: string;
    messageLabel: string;
    messagePlaceholder: string;
    sending: string;
  }
> = {
  rw: {
    openingHours: 'Amasaha yo Gukora',
    receivedTitle: 'Ubutumwa Bwawe Bwakiriwe',
    receivedDesc:
      'Urakoze kuvugisha ISHANGI COMPANY LTD. Itsinda ryacu ryo mu Ruhango riragusubiza vuba binyuze mu buryo wahisemo.',
    sendAnother: 'Ohereza Ubundi Butumwa',
    categoryLabel: 'Icyiciro cy’Ikibazo',
    relatedProductLabel: 'Umuti Bijyanye (Si Ngombwa)',
    noProductOption: 'Ikibazo rusange / Nta muti wihariye',
    preferredRespLabel: 'Uburyo Wahitamo Gusubizwa',
    subjectLabel: 'Impamvu y’Ubutumwa',
    subjectPlaceholder: 'Urugero: Kubaza umuti cyangwa inama za muganga',
    messageLabel: 'Ubutumwa Bwawe *',
    messagePlaceholder: 'Andika ikibazo cyawe ku muti, inama za muganga cyangwa ubucuruzi...',
    sending: 'Birimo koherezwa...',
  },
  en: {
    openingHours: 'Opening Hours',
    receivedTitle: 'Inquiry Received',
    receivedDesc:
      'Thank you for contacting ISHANGI COMPANY LTD. Our Ruhango team will respond via your preferred channel.',
    sendAnother: 'Send Another Message',
    categoryLabel: 'Inquiry Category',
    relatedProductLabel: 'Related Product (Optional)',
    noProductOption: 'General / No specific product',
    preferredRespLabel: 'Preferred Response',
    subjectLabel: 'Subject',
    subjectPlaceholder: 'e.g. Medicine consultation or wholesale question',
    messageLabel: 'Message *',
    messagePlaceholder: 'Write your product question, wholesale request, or consultation note...',
    sending: 'Sending...',
  },
  fr: {
    openingHours: 'Horaires d’Ouverture',
    receivedTitle: 'Message Reçu',
    receivedDesc:
      'Merci d’avoir contacté ISHANGI COMPANY LTD. Notre équipe de Ruhango vous répondra via le canal choisi.',
    sendAnother: 'Envoyer un Autre Message',
    categoryLabel: 'Catégorie de Demande',
    relatedProductLabel: 'Médicament Associé (Optionnel)',
    noProductOption: 'Demande générale / Aucun produit spécifique',
    preferredRespLabel: 'Moyen de Réponse Souhaité',
    subjectLabel: 'Objet',
    subjectPlaceholder: 'ex. Conseil médical ou demande grossiste',
    messageLabel: 'Message *',
    messagePlaceholder: 'Écrivez votre question sur un produit, demande grossiste ou note médicale...',
    sending: 'Envoi en cours...',
  },
};

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]';

export function InquiryContactSection({
  siteContent,
  products,
  language,
  preselectedProductId = null,
}: InquiryContactSectionProps) {
  const t = TRANSLATIONS[language];
  const copy = COPY[language];
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<Inquiry['category']>('product_question');
  const [preferredResponse, setPreferredResponse] = useState<'whatsapp' | 'phone' | 'email'>('whatsapp');
  const [productId, setProductId] = useState<string>(preselectedProductId || '');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (preselectedProductId) {
      setProductId(preselectedProductId);
      setCategory('product_question');
    }
  }, [preselectedProductId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.submitInquiry({
        fullName,
        phone,
        email,
        subject,
        category,
        preferredResponse,
        productId: productId || null,
        message,
        website_hp: honeypot,
      });
      setSubmitted(true);
      setFullName('');
      setPhone('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err: any) {
      setError(localizeError(err?.message, language));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-[#0F172A]">
      <div className="lg:col-span-5 space-y-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
          <div>
            <h3 className="text-xl font-semibold text-[#002F56]">{siteContent.directorName}</h3>
            <p className="text-sm text-[#A16207] font-medium mt-0.5">
              {getStrictText(siteContent.directorRole, language, true)}
            </p>
          </div>

          <div className="space-y-2.5 text-sm text-[#475569]">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#002F56] shrink-0 mt-1" />
              <span>{getStrictText(siteContent.headOfficeAddress, language)}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-[#002F56] shrink-0" />
              <a href={`tel:${siteContent.phone.replace(/\s+/g, '')}`} className="font-mono-num hover:underline text-[#002F56] font-medium">
                {siteContent.phone}
              </a>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-[#002F56] shrink-0" />
              <a href={`mailto:${siteContent.email}`} className="hover:underline text-[#002F56] font-medium">
                {siteContent.email}
              </a>
            </div>
            {siteContent.openingHours && (
              <div className="pt-3 border-t border-slate-200 text-xs text-[#475569]">
                <strong className="text-[#002F56]">{copy.openingHours}:</strong>{' '}
                {localizeOpeningHours(siteContent.openingHours, language)}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={`tel:${siteContent.phone.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#002F56] text-white text-xs font-semibold hover:bg-[#00447B] whitespace-nowrap transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{t.callUs}</span>
            </a>
            <a
              href={buildWhatsAppUrl(siteContent.whatsapp, t.consultationGreeting)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-200 bg-[#F8FAFC] text-[#002F56] text-xs font-semibold hover:border-[#002F56] whitespace-nowrap transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#A16207]" />
              <span>{t.whatsappUs}</span>
            </a>
            <button
              type="button"
              onClick={() => setCategory('health_inquiry')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-200 bg-[#F8FAFC] text-[#002F56] text-xs font-medium hover:border-[#002F56] whitespace-nowrap transition-colors"
            >
              <span>{t.requestConsultation}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs">
        {submitted ? (
          <div className="py-8 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-[#002F56] mx-auto" />
            <h4 className="text-lg font-semibold text-[#002F56]">{copy.receivedTitle}</h4>
            <p className="text-sm text-[#475569] max-w-md mx-auto">{copy.receivedDesc}</p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="px-5 py-2.5 rounded-full border border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-[#002F56] hover:border-[#002F56]"
            >
              {copy.sendAnother}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="text"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
              tabIndex={-1}
              autoComplete="off"
            />
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">{t.fullName} *</label>
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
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
                <label className="block text-xs font-medium text-[#475569] mb-1">{copy.categoryLabel}</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Inquiry['category'])}
                  className={inputCls}
                >
                  {INQUIRY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {localizeInquiryCategory(cat, language)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  {copy.relatedProductLabel}
                </label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">{copy.noProductOption}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {getStrictText(p.name, language, true)} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  {copy.preferredRespLabel}
                </label>
                <select
                  value={preferredResponse}
                  onChange={(e) => setPreferredResponse(e.target.value as any)}
                  className={inputCls}
                >
                  <option value="whatsapp">{localizeContactMethod('whatsapp', language)}</option>
                  <option value="phone">{localizeContactMethod('phone', language)}</option>
                  <option value="email">{localizeContactMethod('email', language)}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">{copy.subjectLabel}</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={copy.subjectPlaceholder}
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">{copy.messageLabel}</label>
              <textarea
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={copy.messagePlaceholder}
                className={inputCls}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50 transition-colors"
            >
              {submitting ? copy.sending : t.sendInquiry}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
