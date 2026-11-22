import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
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
  }
> = {
  rw: {
    viewAll: 'Reba abaganga bose →',
    emptyList: 'Amakuru y’abaganga arimo kuvugururwa n’ubuyobozi.',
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
  },
  en: {
    viewAll: 'View all doctors →',
    emptyList: 'Doctor profiles are being updated by administration.',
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
  },
  fr: {
    viewAll: 'Voir tous les médecins →',
    emptyList: 'Les profils médicaux sont en cours de mise à jour par l’administration.',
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
  },
};

export function DoctorsSection({
  doctors,
  language,
  currency,
  embedded = false,
  onOpenFullDoctors,
}: DoctorsSectionProps) {
  const t = TRANSLATIONS[language];
  const copy = COPY[language];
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

  const visibleDoctors = embedded ? doctors.slice(0, 3) : doctors;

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

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#112419]">{t.doctorsTitle}</h2>
          <p className="text-sm sm:text-base text-[#4C6255] mt-2 max-w-2xl">{t.doctorsSubtitle}</p>
        </div>
        {embedded && onOpenFullDoctors && (
          <button
            type="button"
            onClick={onOpenFullDoctors}
            className="text-sm font-semibold text-[#0284C7] hover:text-[#14532D] transition-colors self-start md:self-auto"
          >
            {copy.viewAll}
          </button>
        )}
      </div>

      {visibleDoctors.length === 0 ? (
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-10 text-center text-sm text-[#4C6255]">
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
                className="bg-white border border-[#DCE6DF] rounded-xl overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="p-6 flex items-start gap-4 border-b border-[#E6EDE8] bg-[#FAFBF9]">
                  <img
                    src={doc.photoUrl}
                    alt={doc.fullName}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover border border-[#DCE6DF] bg-white shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] mb-1">
                      <Stethoscope className="w-3.5 h-3.5" />
                      <span>{specialty}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#112419] leading-snug">{doc.fullName}</h3>
                    {doc.qualifications && (
                      <p className="text-xs text-[#4C6255] mt-0.5">{doc.qualifications}</p>
                    )}
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col space-y-4">
                  <p className="text-sm text-[#364A3E] leading-relaxed flex-1">{bio}</p>

                  {doc.services.length > 0 && (
                    <div className="text-xs text-[#14532D] font-medium">
                      {doc.services.map((srv) => localizeServiceName(srv, language)).join(' · ')}
                    </div>
                  )}

                  <div className="pt-3 border-t border-[#E6EDE8] space-y-2 text-xs text-[#4C6255]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#14532D]" />
                        <span>{localizeOpeningHours(doc.availability, language)}</span>
                      </span>
                      {doc.consultationFeeRwf !== null && (
                        <span className="font-mono-num font-semibold text-[#112419]">
                          {doc.consultationFeeRwf === 0
                            ? copy.freeConsult
                            : formatMoney(doc.consultationFeeRwf, currency)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#0284C7]" />
                      <a href={`tel:${doc.phone.replace(/\s+/g, '')}`} className="font-mono-num hover:underline">
                        {doc.phone}
                      </a>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openBooking(doc)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition-colors"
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

      {/* Track Appointment Status Box */}
      {!embedded && (
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-[#0284C7]" />
            <h3 className="text-lg font-semibold text-[#112419]">{t.trackAppointmentTitle}</h3>
          </div>
          <form onSubmit={handleTrackAppointment} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#5B7063] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackRef}
                onChange={(e) => setTrackRef(e.target.value)}
                placeholder={t.trackAppointmentPlaceholder}
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#CBD8CE] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={trackBusy}
              className="px-5 py-2.5 rounded-lg bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] disabled:opacity-50"
            >
              {trackBusy ? '...' : t.trackBtn}
            </button>
          </form>

          {trackError && (
            <p className="text-sm text-[#991B1B] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {trackError}
            </p>
          )}

          {trackResult && (
            <div className="p-4 rounded-lg bg-[#F6F9F7] border border-[#DCE6DF] grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
              <div>
                <div className="text-xs text-[#4C6255]">{copy.refLabel}</div>
                <div className="font-mono-num font-bold text-[#14532D]">{trackResult.referenceNumber}</div>
              </div>
              <div>
                <div className="text-xs text-[#4C6255]">{copy.doctorLabel}</div>
                <div className="font-semibold text-[#112419]">{trackResult.doctorName}</div>
              </div>
              <div>
                <div className="text-xs text-[#4C6255]">{copy.dateTimeLabel}</div>
                <div className="font-mono-num text-[#112419]">
                  {trackResult.preferredDate} · {trackResult.preferredTime}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#4C6255]">{copy.statusLabel}</div>
                <div className="font-semibold text-[#0284C7]">
                  {localizeAppointmentStatus(trackResult.status, language)}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Appointment Booking Modal */}
      {bookingDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl border border-[#DCE6DF] max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E6EDE8] pb-3">
              <div>
                <h3 className="text-xl font-semibold text-[#112419]">{t.bookAppointment}</h3>
                <p className="text-xs text-[#4C6255] mt-0.5">{bookingDoctor.fullName}</p>
              </div>
              <button
                type="button"
                onClick={() => setBookingDoctor(null)}
                className="p-1.5 rounded-lg hover:bg-[#F3F6F4]"
                aria-label={t.closeLabel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {confirmedAppointment ? (
              <div className="space-y-4 py-2">
                <div className="p-4 rounded-xl bg-[#ECF2EE] border border-[#BFD3C5] flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#14532D] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-medium text-[#4C6255]">{copy.aptRefLabel}</div>
                    <div className="text-xl font-bold font-mono-num text-[#14532D]">
                      {confirmedAppointment.referenceNumber}
                    </div>
                    <p className="text-xs text-[#364A3E] mt-1">{copy.aptConfirmNote}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBookingDoctor(null)}
                  className="w-full py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold"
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
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                    {bookingError}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">
                    {copy.reqServiceLabel}
                  </label>
                  <select
                    value={serviceName}
                    onChange={(e) => setServiceName(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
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
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">
                      {copy.prefDateLabel}
                    </label>
                    <input
                      required
                      type="date"
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">
                      {copy.prefTimeLabel}
                    </label>
                    <input
                      required
                      type="time"
                      value={preferredTime}
                      onChange={(e) => setPreferredTime(e.target.value)}
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">{t.fullName} *</label>
                    <input
                      required
                      type="text"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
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
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">{copy.concernLabel}</label>
                  <textarea
                    rows={3}
                    value={concern}
                    onChange={(e) => setConcern(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] disabled:opacity-50"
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
