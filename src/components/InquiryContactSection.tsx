import { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { Inquiry, Language, SiteContent } from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { api } from '../lib/api.ts';
import { buildWhatsAppUrl, TRANSLATIONS } from '../i18n.ts';

interface InquiryContactSectionProps {
  siteContent: SiteContent;
  products: PublicProduct[];
  language: Language;
  preselectedProductId?: string | null;
}

export function InquiryContactSection({
  siteContent,
  products,
  language,
  preselectedProductId = null,
}: InquiryContactSectionProps) {
  const t = TRANSLATIONS[language];
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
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
      setMessage('');
    } catch (err: any) {
      setError(err.message || 'Unable to submit inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Direct Contact Channels */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-xl font-semibold text-[#112419]">{siteContent.directorName}</h3>
            <p className="text-sm text-[#4C6255]">
              {siteContent.directorRole[language] || siteContent.directorRole.en}
            </p>
          </div>

          <div className="space-y-3 text-sm text-[#364A3E]">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#14532D] shrink-0 mt-1" />
              <span>{siteContent.headOfficeAddress[language] || siteContent.headOfficeAddress.en}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-[#14532D] shrink-0" />
              <a href={`tel:${siteContent.phone.replace(/\s+/g, '')}`} className="font-mono-num hover:underline">
                {siteContent.phone}
              </a>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-[#14532D] shrink-0" />
              <a href={`mailto:${siteContent.email}`} className="hover:underline">
                {siteContent.email}
              </a>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={`tel:${siteContent.phone.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold hover:bg-[#0F3F22]"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{t.callUs}</span>
            </a>
            <a
              href={buildWhatsAppUrl(
                siteContent.whatsapp,
                'Hello ISHANGI COMPANY LTD RWANDA, I would like to request a product consultation.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#14532D] text-[#14532D] text-xs font-semibold hover:bg-[#ECF2EE]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{t.whatsappUs}</span>
            </a>
            <button
              type="button"
              onClick={() => setCategory('health_inquiry')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#CBD8CE] text-[#112419] text-xs font-medium hover:bg-[#F3F6F4]"
            >
              <span>{t.requestConsultation}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inquiry Form */}
      <div className="lg:col-span-7 bg-white border border-[#DCE6DF] rounded-xl p-6 sm:p-8">
        {submitted ? (
          <div className="py-8 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-[#14532D] mx-auto" />
            <h4 className="text-lg font-semibold text-[#112419]">Inquiry Received</h4>
            <p className="text-sm text-[#4C6255] max-w-md mx-auto">
              Thank you for contacting ISHANGI COMPANY LTD RWANDA. Our Ruhango team will respond via your preferred channel.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="px-4 py-2 rounded-lg border border-[#CBD8CE] text-xs font-semibold text-[#112419]"
            >
              Send Another Message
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
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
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
                <label className="block text-xs font-medium text-[#4C6255] mb-1">Inquiry Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Inquiry['category'])}
                  className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
                >
                  <option value="product_question">Product Question</option>
                  <option value="health_inquiry">Health-Related Product Consultation</option>
                  <option value="wholesale">Wholesale Inquiry</option>
                  <option value="distributor">Distributor Partnership</option>
                  <option value="complaint">Complaint / Feedback</option>
                  <option value="general">General Message</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4C6255] mb-1">Related Product (Optional)</label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
                >
                  <option value="">General / No specific product</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name[language] || p.name.en} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4C6255] mb-1">Preferred Response</label>
                <select
                  value={preferredResponse}
                  onChange={(e) => setPreferredResponse(e.target.value as any)}
                  className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
                >
                  <option value="whatsapp">WhatsApp</option>
                  <option value="phone">Phone Call</option>
                  <option value="email">Email</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4C6255] mb-1">Message *</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your product question, wholesale request, or consultation note..."
                className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] disabled:opacity-50"
            >
              {submitting ? 'Sending...' : t.sendInquiry}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
