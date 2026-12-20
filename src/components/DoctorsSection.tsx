import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Handshake,
  Phone,
  Search,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react';
import type { Appointment, Currency, Doctor, Language } from '../types.ts';
import { api } from '../lib/api.ts';
import {
  formatMoney,
  getStrictText,
  localizeAppointmentStatus,
  localizeError,
  localizeOpeningHours,
  localizeServiceName,
  TRANSLATIONS,
} from '../i18n.ts';

interface DoctorsSectionProps {
  doctors: Doctor[];
  language: Language;
  currency: Currency;
  embedded?: boolean;
  onOpenFullDoctors?: () => void;
  onOpenPartnersForm?: () => void;
}

const COPY: Record<
  Language,
  {
    viewAll: string;
    emptyList: string;
    freeConsult: string;
    refLabel: string;
    doctorLabel: string;
    dateTimeLabel: string;
    statusLabel: string;
    aptRefLabel: string;
    aptConfirmNote: string;
    doneLabel: string;
    reqServiceLabel: string;
    prefDateLabel: string;
    prefTimeLabel: string;
    concernLabel: string;
    submitApt: string;
    searchDoctorsPlaceholder: string;
    allSpecialties: string;
  }
> = {
  rw: {
    viewAll: 'Reba abaganga bose →',
    emptyList: 'Nta muganga uhuye n’ibyo ushakisha.',
    freeConsult: 'Ku buntu',
    refLabel: 'Nimero',
    doctorLabel: 'Muganga',
    dateTimeLabel: 'Itariki n’Isaha',
    statusLabel: 'Imiterere',
    aptRefLabel: 'Nimero ya Gahunda Yawe',
    aptConfirmNote: 'Gahunda yawe yakiriwe. Itsinda ryacu rirayemeza kuri telefoni cyangwa WhatsApp.',
    doneLabel: 'Funga',
    reqServiceLabel: 'Serivisi wifuza',
    prefDateLabel: 'Itariki wifuza *',
    prefTimeLabel: 'Isaha wifuza *',
    concernLabel: 'Sobanura ikibazo cy’ubuzima ufite',
    submitApt: 'Ohereza Gahunda ya Muganga',
    searchDoctorsPlaceholder: 'Shakisha izina rya muganga cyangwa ubumenyi bwe...',
    allSpecialties: 'Inzobere Zose',
  },
  en: {
    viewAll: 'View all doctors →',
    emptyList: 'No doctors match your current search criteria.',
    freeConsult: 'Free Consultation',
    refLabel: 'Reference',
    doctorLabel: 'Doctor',
    dateTimeLabel: 'Date & Time',
    statusLabel: 'Status',
    aptRefLabel: 'Appointment Reference',
    aptConfirmNote: 'Your appointment request has been recorded. Our team will confirm via phone or WhatsApp.',
    doneLabel: 'Done',
    reqServiceLabel: 'Requested Service',
    prefDateLabel: 'Preferred Date *',
    prefTimeLabel: 'Preferred Time *',
    concernLabel: 'Health Concern / Notes',
    submitApt: 'Submit Appointment Request',
    searchDoctorsPlaceholder: 'Search doctor by name or medical specialty...',
    allSpecialties: 'All Specialties',
  },
  fr: {
    viewAll: 'Voir tous les médecins →',
    emptyList: 'Aucun médecin ne correspond à votre recherche.',
    freeConsult: 'Consultation gratuite',
    refLabel: 'Référence',
    doctorLabel: 'Médecin',
    dateTimeLabel: 'Date & Heure',
    statusLabel: 'Statut',
    aptRefLabel: 'Référence du Rendez-vous',
    aptConfirmNote: 'Votre demande de rendez-vous a été enregistrée. Notre équipe la confirmera par téléphone ou WhatsApp.',
    doneLabel: 'Terminer',
    reqServiceLabel: 'Service demandé',
    prefDateLabel: 'Date souhaitée *',
    prefTimeLabel: 'Heure souhaitée *',
    concernLabel: 'Motif médical / Notes',
    submitApt: 'Envoyer la Demande',
    searchDoctorsPlaceholder: 'Rechercher un médecin par nom ou spécialité...',
    allSpecialties: 'Toutes Spécialités',
  },
};

export function DoctorsSection({
  doctors,
  language,
  currency,
  embedded = false,
  onOpenFullDoctors,
  onOpenPartnersForm,
}: DoctorsSectionProps) {
  const t = TRANSLATIONS[language];
  const copy = COPY[language];
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [serviceName, setServiceName] = useState('Medical Consultation');
  const [preferredDate, setPreferredDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [preferredTime, setPreferredTime] = useState('10:00');
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [concern, setConcern] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmedAppointment, setConfirmedAppointment] = useState<Appointment | null>(null);

  const [trackRef, setTrackRef] = useState('');
  const [trackResult, setTrackResult] = useState<any | null>(null);
  const [trackError, setTrackError] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);

  const specialtyOptions = useMemo(() => {
    const set = new Set<string>();
    doctors.forEach((d) => {
      const s = getStrictText(d.specialty, language, true);
      if (s) set.add(s);
    });
    return Array.from(set);
  }, [doctors, language]);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doctors.filter((doc) => {
      const sp = getStrictText(doc.specialty, language, true);
      if (selectedSpecialty && sp !== selectedSpecialty) return false;
      if (q) {
        const hay = `${doc.fullName} ${sp} ${doc.qualifications || ''} ${getStrictText(doc.bio, language)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [doctors, searchQuery, selectedSpecialty, language]);

  const visibleDoctors = embedded ? filteredDoctors.slice(0, 3) : filteredDoctors;

  const openBooking = (doctor: Doctor) => {
    setBookingDoctor(doctor);
    setServiceName(doctor.services[0] || 'Medical Consultation');
    setConfirmedAppointment(null);
    setBookingError('');
  };

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingDoctor) return;
    setBookingError('');
    setSubmitting(true);
    try {
      const { appointment } = await api.submitAppointment({
        doctorId: bookingDoctor.id,
        serviceName,
        preferredDate,
        preferredTime,
        patientName,
        phone,
        email,
        concern,
        website_hp: honeypot,
      });
      setConfirmedAppointment(appointment);
      setPatientName('');
      setPhone('');
      setEmail('');
      setConcern('');
    } catch (err: any) {
      setBookingError(localizeError(err?.message, language));
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackRef.trim()) return;
    setTrackError('');
    setTrackResult(null);
    setTrackBusy(true);
    try {
      const res = await api.trackAppointment(trackRef.trim());
      setTrackResult(res);
    } catch (err: any) {
      setTrackError(localizeError(err?.message || 'not found', language));
    } finally {
      setTrackBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]';

  return (
    <div className="space-y-8 sm:space-y-10">
      {embedded ? (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 animate-fade-up">
          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#002F56]" style={{ textWrap: 'balance' }}>
              {t.doctorsTitle}
            </h2>
            {onOpenFullDoctors && (
              <button
                type="button"
                onClick={onOpenFullDoctors}
                className="text-sm font-semibold text-[#A16207] hover:text-[#002F56] hover:underline transition-colors cursor-pointer"
              >
                {copy.viewAll}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenPartnersForm}
            className="group self-start sm:self-auto inline-flex items-center gap-3 rounded-full border border-[#002F56]/20 bg-[#002F56] hover:bg-[#eda100] pl-3.5 pr-5 py-2.5 text-white hover:text-[#001631] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002F56]"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#fcd34d]/20 group-hover:bg-[#001631]/10 text-[#fcd34d] group-hover:text-[#001631] transition-colors">
              <Handshake className="w-4 h-4" strokeWidth={2} />
            </span>
            <span className="text-base sm:text-lg font-semibold tracking-wide">
              Abafatanyabikorwa
            </span>
            <ArrowUpRight className="w-4 h-4 text-[#fcd34d] group-hover:text-[#001631] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>
      ) : (
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl sm:text-4xl font-semibold text-[#002F56]" style={{ textWrap: 'balance' }}>
              {t.doctorsTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#475569] mt-2 max-w-2xl">{t.doctorsSubtitle}</p>
          </div>
          {onOpenFullDoctors && (
            <button
              type="button"
              onClick={onOpenFullDoctors}
              className="text-sm font-semibold text-[#A16207] hover:text-[#00447B] transition-colors self-start md:self-auto"
            >
              {copy.viewAll}
            </button>
          )}
        </div>
      )}

      {!embedded && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3 shadow-md">
          <div className="md:col-span-7 relative">
            <Search className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchDoctorsPlaceholder}
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
            />
          </div>
          <div className="md:col-span-5">
            <select
              value={selectedSpecialty}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-[#002F56] focus:outline-none focus:border-[#002F56]"
            >
              <option value="">{copy.allSpecialties}</option>
              {specialtyOptions.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {visibleDoctors.length === 0 ? (
        <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-10 text-center text-sm text-[#475569]">
          {copy.emptyList}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleDoctors.map((doc) => {
            const specialty = getStrictText(doc.specialty, language, true);
            const bio = getStrictText(doc.bio, language);
            return (
              <article
                key={doc.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#002F56]/40 hover:shadow-xl"
              >
                <div className="p-5 flex items-start gap-4 border-b border-slate-200 bg-[#F1F5F9]">
                  {doc.photoUrl && !failedImages[doc.id] && (
                    <img
                      src={doc.photoUrl}
                      alt={doc.fullName}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((prev) => ({ ...prev, [doc.id]: true }))}
                      className="w-16 h-16 rounded-2xl object-cover border border-slate-200 bg-[#F8FAFC] shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A16207] mb-1">
                      <Stethoscope className="w-3.5 h-3.5 text-[#002F56]" />
                      <span>{specialty}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#002F56] leading-snug">{doc.fullName}</h3>
                    {doc.qualifications && (
                      <p className="text-xs text-[#475569] mt-0.5">{doc.qualifications}</p>
                    )}
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col space-y-3">
                  <p className="text-sm text-[#475569] leading-relaxed line-clamp-2 flex-1">{bio}</p>

                  {doc.services.length > 0 && (
                    <div className="text-xs text-[#A16207] font-medium">
                      {doc.services.map((srv) => localizeServiceName(srv, language)).join(' · ')}
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-200 space-y-2 text-xs text-[#475569]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#002F56]" />
                        <span>{localizeOpeningHours(doc.availability, language)}</span>
                      </span>
                      {doc.consultationFeeRwf !== null && (
                        <span className="font-mono-num font-semibold text-[#002F56]">
                          {doc.consultationFeeRwf === 0
                            ? copy.freeConsult
                            : formatMoney(doc.consultationFeeRwf, currency)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#002F56]" />
                      <a href={`tel:${doc.phone.replace(/\s+/g, '')}`} className="font-mono-num text-[#002F56] hover:text-[#00447B] hover:underline">
                        {doc.phone}
                      </a>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openBooking(doc)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] transition-colors"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>{t.bookAppointment}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!embedded && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-md">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-[#002F56]" />
            <h3 className="text-lg font-semibold text-[#002F56]">{t.trackAppointmentTitle}</h3>
          </div>
          <form onSubmit={handleTrackAppointment} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackRef}
                onChange={(e) => setTrackRef(e.target.value)}
                placeholder={t.trackAppointmentPlaceholder}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
              />
            </div>
            <button
              type="submit"
              disabled={trackBusy}
              className="px-6 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50 transition-colors"
            >
              {trackBusy ? '...' : t.trackBtn}
            </button>
          </form>

          {trackError && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {trackError}
            </p>
          )}

          {trackResult && (
            <div className="p-4 rounded-xl bg-[#F1F5F9] border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
              <div>
                <div className="text-xs text-[#475569]">{copy.refLabel}</div>
                <div className="font-mono-num font-bold text-[#002F56]">{trackResult.referenceNumber}</div>
              </div>
              <div>
                <div className="text-xs text-[#475569]">{copy.doctorLabel}</div>
                <div className="font-semibold text-[#002F56]">{trackResult.doctorName}</div>
              </div>
              <div>
                <div className="text-xs text-[#475569]">{copy.dateTimeLabel}</div>
                <div className="font-mono-num text-[#002F56]">
                  {trackResult.preferredDate} · {trackResult.preferredTime}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#475569]">{copy.statusLabel}</div>
                <div className="font-semibold text-[#002F56]">
                  {localizeAppointmentStatus(trackResult.status, language)}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {bookingDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#001631]/65 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-xl font-semibold text-[#002F56]">{t.bookAppointment}</h3>
                <p className="text-xs text-[#A16207] font-semibold mt-0.5">{bookingDoctor.fullName}</p>
              </div>
              <button
                type="button"
                onClick={() => setBookingDoctor(null)}
                className="p-1.5 rounded-full hover:bg-[#F1F5F9] text-[#475569] hover:text-[#002F56]"
                aria-label={t.closeLabel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {confirmedAppointment ? (
              <div className="space-y-4 py-2">
                <div className="p-4 rounded-2xl bg-[#F1F5F9] border border-slate-200 flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#002F56] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-medium text-[#475569]">{copy.aptRefLabel}</div>
                    <div className="text-xl font-bold font-mono-num text-[#002F56]">
                      {confirmedAppointment.referenceNumber}
                    </div>
                    <p className="text-xs text-[#475569] mt-1">{copy.aptConfirmNote}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBookingDoctor(null)}
                  className="w-full py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D]"
                >
                  {copy.doneLabel}
                </button>
              </div>
            ) : (
              <form onSubmit={handleBookSubmit} className="space-y-4">
                <input
                  type="text"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                />
                {bookingError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                    {bookingError}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {copy.reqServiceLabel}
                  </label>
                  <select
                    value={serviceName}
                    onChange={(e) => setServiceName(e.target.value)}
                    className={inputCls}
                  >
                    {(bookingDoctor.services.length > 0
                      ? bookingDoctor.services
                      : ['Medical Consultation', 'Herbal Guidance', 'Follow-up']
                    ).map((s) => (
                      <option key={s} value={s}>
                        {localizeServiceName(s, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      {copy.prefDateLabel}
                    </label>
                    <input
                      required
                      type="date"
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      {copy.prefTimeLabel}
                    </label>
                    <input
                      required
                      type="time"
                      value={preferredTime}
                      onChange={(e) => setPreferredTime(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">{t.fullName} *</label>
                    <input
                      required
                      type="text"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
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
                  <label className="block text-xs font-medium text-[#475569] mb-1">{copy.concernLabel}</label>
                  <textarea
                    rows={3}
                    value={concern}
                    onChange={(e) => setConcern(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50 transition-colors"
                >
                  {submitting ? '...' : copy.submitApt}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
