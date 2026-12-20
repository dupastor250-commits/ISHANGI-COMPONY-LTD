import { useEffect, useState } from 'react';
import { CheckCircle2, Handshake, Send, X } from 'lucide-react';
import type { Language, WholesalePartner } from '../types.ts';
import { api } from '../lib/api.ts';
import { localizeBusinessType, localizeError, localizePartnerStatus } from '../i18n.ts';

interface PartnerRegistrationModalProps {
  open: boolean;
  language: Language;
  onClose: () => void;
}

const PARTNERSHIP_TYPES: WholesalePartner['businessType'][] = [
  'pharmacy',
  'clinic',
  'hospital',
  'medical_business',
  'retailer',
  'organization',
  'other',
];

const COPY: Record<
  Language,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    fullName: string;
    fullNamePh: string;
    companyName: string;
    companyNamePh: string;
    phone: string;
    phonePh: string;
    email: string;
    emailPh: string;
    location: string;
    locationPh: string;
    partnershipType: string;
    notes: string;
    notesPh: string;
    submit: string;
    submitting: string;
    cancel: string;
    requiredErr: string;
    emailErr: string;
    successTitle: string;
    successDesc: string;
    refLabel: string;
    statusLabel: string;
    closeBtn: string;
    submitAnother: string;
  }
> = {
  rw: {
    eyebrow: 'ABAFATANYABIKORWA',
    title: 'Iyandikishe nk’Umufatanyabikorwa',
    subtitle: 'Uzuza iyi fomu kugira ngo ufatanye na ISHANGI COMPANY LTD.',
    fullName: "Amazina y'umufatanyabikorwa",
    fullNamePh: 'Urugero: Jean Claude Habimana',
    companyName: 'Izina rya Company / Organization',
    companyNamePh: 'Urugero: Farumasi y’Akarere',
    phone: 'Telephone Number',
    phonePh: '+250 78X XXX XXX',
    email: 'Email Address',
    emailPh: 'izina@company.rw',
    location: 'Aho abarizwa',
    locationPh: 'Urugero: Ruhango, Intara y’Amajyepfo',
    partnershipType: "Ubwoko bw'ubufatanye",
    notes: "Ubutumwa cyangwa ibisobanuro by'inyongera",
    notesPh: 'Andika ibisobanuro by’inyongera ku bufatanye wifuza...',
    submit: 'Ohereza ubusabe',
    submitting: 'Birimo koherezwa...',
    cancel: 'Funga',
    requiredErr: 'Nyamuneka uzuza amakuru yose akenewe (*).',
    emailErr: 'Nyamuneka andika imeyili ikwiye.',
    successTitle: 'Ubusabe bwawe bwakiriwe!',
    successDesc: 'Turagushimira. Ikipe ya ISHANGI COMPANY LTD iragusubiza vuba.',
    refLabel: 'Nimero y’ubusabe',
    statusLabel: 'Imimerere',
    closeBtn: 'Subira ku rubuga',
    submitAnother: 'Ohereza ubundi busabe',
  },
  en: {
    eyebrow: 'PARTNERSHIP',
    title: 'Partner Registration',
    subtitle: 'Complete this form to partner with ISHANGI COMPANY LTD.',
    fullName: 'Full Name',
    fullNamePh: 'e.g., Jean Claude Habimana',
    companyName: 'Company / Organization Name',
    companyNamePh: 'e.g., Regional Pharmacy Ltd',
    phone: 'Telephone Number',
    phonePh: '+250 78X XXX XXX',
    email: 'Email Address',
    emailPh: 'name@company.rw',
    location: 'Location / Address',
    locationPh: 'e.g., Ruhango, Southern Province',
    partnershipType: 'Partnership Type',
    notes: 'Additional Information',
    notesPh: 'Share details about the partnership you are looking for...',
    submit: 'Ohereza ubusabe',
    submitting: 'Submitting...',
    cancel: 'Close',
    requiredErr: 'Please complete all required fields (*).',
    emailErr: 'Please enter a valid email address.',
    successTitle: 'Partnership Request Received!',
    successDesc: 'Thank you. Our ISHANGI COMPANY LTD team will contact you shortly.',
    refLabel: 'Application ID',
    statusLabel: 'Status',
    closeBtn: 'Back to website',
    submitAnother: 'Submit another request',
  },
  fr: {
    eyebrow: 'PARTENARIAT',
    title: 'Inscription Partenaire',
    subtitle: 'Remplissez ce formulaire pour collaborer avec ISHANGI COMPANY LTD.',
    fullName: 'Nom complet',
    fullNamePh: 'ex. : Jean Claude Habimana',
    companyName: 'Nom de l’entreprise / organisation',
    companyNamePh: 'ex. : Pharmacie Régionale',
    phone: 'Numéro de téléphone',
    phonePh: '+250 78X XXX XXX',
    email: 'Adresse e-mail',
    emailPh: 'nom@entreprise.rw',
    location: 'Localisation / Adresse',
    locationPh: 'ex. : Ruhango, Province du Sud',
    partnershipType: 'Type de partenariat',
    notes: 'Informations complémentaires',
    notesPh: 'Précisez les détails du partenariat souhaité...',
    submit: 'Ohereza ubusabe',
    submitting: 'Envoi en cours...',
    cancel: 'Fermer',
    requiredErr: 'Veuillez remplir tous les champs obligatoires (*).',
    emailErr: 'Veuillez saisir une adresse e-mail valide.',
    successTitle: 'Demande de partenariat reçue !',
    successDesc: 'Merci. L’équipe d’ISHANGI COMPANY LTD vous contactera très bientôt.',
    refLabel: 'Référence',
    statusLabel: 'Statut',
    closeBtn: 'Retour au site',
    submitAnother: 'Envoyer une autre demande',
  },
};

export function PartnerRegistrationModal({
  open,
  language,
  onClose,
}: PartnerRegistrationModalProps) {
  const c = COPY[language];

  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [partnershipType, setPartnershipType] =
    useState<WholesalePartner['businessType']>('pharmacy');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<WholesalePartner | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const resetForm = () => {
    setFullName('');
    setCompanyName('');
    setPhone('');
    setEmail('');
    setLocation('');
    setPartnershipType('pharmacy');
    setNotes('');
    setError('');
    setSubmitted(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim() || !companyName.trim() || !phone.trim() || !location.trim()) {
      setError(c.requiredErr);
      return;
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(c.emailErr);
      return;
    }

    setSubmitting(true);
    try {
      const { partner } = await api.registerWholesalePartner({
        contactPerson: fullName.trim(),
        businessName: companyName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        province: 'Rwanda',
        district: location.trim(),
        businessLocation: location.trim(),
        businessType: partnershipType,
        notes: notes.trim(),
        requestedProducts: [],
        website_hp: honeypot,
      });
      setSubmitted(partner);
    } catch (err: any) {
      setError(localizeError(err?.message, language));
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56] focus:ring-2 focus:ring-[#002F56]/15 transition-colors';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#001631]/70 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl my-auto rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-fade-up">
        {/* Header */}
        <div
          className="relative px-5 sm:px-7 py-5 text-white"
          style={{
            background: 'linear-gradient(135deg, #002F56 0%, #0b5d3b 100%)',
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#fcd34d]">
                <Handshake className="w-4 h-4" />
                <span>{c.eyebrow}</span>
              </div>
              <h2 id="partner-modal-title" className="text-xl sm:text-2xl font-semibold text-white">
                {c.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-200">{c.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={c.cancel}
              className="p-2 rounded-full bg-white/10 hover:bg-white/25 text-white transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-[#fcd34d]/80 to-transparent"
          />
        </div>

        {/* Body */}
        <div className="p-5 sm:p-7 max-h-[78vh] overflow-y-auto">
          {submitted ? (
            <div className="py-6 text-center space-y-4">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-semibold text-[#002F56]">{c.successTitle}</h3>
                <p className="text-sm text-[#475569] max-w-md mx-auto">{c.successDesc}</p>
              </div>
              <div className="max-w-sm mx-auto rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-left text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">{c.companyName}:</span>
                  <span className="font-semibold text-[#002F56] text-right">{submitted.businessName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">{c.refLabel}:</span>
                  <span className="font-mono-num font-semibold text-[#002F56]">{submitted.id.slice(0, 12)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">{c.statusLabel}:</span>
                  <span className="font-semibold text-[#A16207]">
                    {localizePartnerStatus(submitted.status, language)}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-5 py-2.5 rounded-full border border-slate-300 bg-[#F8FAFC] text-xs font-semibold text-[#002F56] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  {c.submitAnother}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    onClose();
                  }}
                  className="px-6 py-2.5 rounded-full bg-[#002F56] text-white text-xs font-semibold hover:bg-[#00447B] cursor-pointer"
                >
                  {c.closeBtn}
                </button>
              </div>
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
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#002F56] mb-1.5">
                    {c.fullName} <span className="text-red-600">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={c.fullNamePh}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#002F56] mb-1.5">
                    {c.companyName} <span className="text-red-600">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder={c.companyNamePh}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#002F56] mb-1.5">
                    {c.phone} <span className="text-red-600">*</span>
                  </label>
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={c.phonePh}
                    className={`${inputCls} font-mono-num`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#002F56] mb-1.5">
                    {c.email}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={c.emailPh}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#002F56] mb-1.5">
                    {c.location} <span className="text-red-600">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={c.locationPh}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#002F56] mb-1.5">
                    {c.partnershipType} <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={partnershipType}
                    onChange={(e) =>
                      setPartnershipType(e.target.value as WholesalePartner['businessType'])
                    }
                    className={inputCls}
                  >
                    {PARTNERSHIP_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {localizeBusinessType(bt, language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#002F56] mb-1.5">
                  {c.notes}
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={c.notesPh}
                  className={inputCls}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-full border border-slate-300 text-xs font-semibold text-[#475569] hover:text-[#002F56] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  {c.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50 transition-colors shadow-sm cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? c.submitting : c.submit}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
