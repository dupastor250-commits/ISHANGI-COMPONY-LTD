import { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  GraduationCap,
  Lock,
  MapPin,
  Printer,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  CertificateRecord,
  Language,
  TrainingProgram,
  TrainingRegistration,
  TrainingSchedule,
  TrainingTrackKey,
} from '../types.ts';
import { api } from '../lib/api.ts';
import {
  formatMoney,
  getStrictText,
  localizeError,
  localizePaymentMethod,
  localizeTrainingTrack,
  TRANSLATIONS,
} from '../i18n.ts';
import { downloadCertificatePdf } from '../lib/certificatePdf.ts';

interface TrainingAndCertificatesSectionProps {
  mode: 'training' | 'certificates' | 'combined';
  trainingPrograms: TrainingProgram[];
  trainingSchedules: TrainingSchedule[];
  feeRwf: number;
  language: Language;
  initialTrack?: TrainingTrackKey;
  onNavigateTab?: (target: 'training' | 'certificates') => void;
}

export function TrainingAndCertificatesSection({
  mode,
  trainingPrograms,
  trainingSchedules,
  feeRwf,
  language,
  initialTrack,
  onNavigateTab,
}: TrainingAndCertificatesSectionProps) {
  const t = TRANSLATIONS[language];
  const activePrograms = trainingPrograms.filter((p) => p.status === 'active');
  const [selectedProgramKey, setSelectedProgramKey] = useState<TrainingTrackKey>(
    initialTrack || activePrograms[0]?.key || 'soap_making'
  );

  useEffect(() => {
    if (initialTrack) {
      setSelectedProgramKey(initialTrack);
    }
  }, [initialTrack]);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [district, setDistrict] = useState('Ruhango');
  const [sector, setSector] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'mtn_momo' | 'airtel_money' | 'cash' | 'bank_transfer'>('mtn_momo');
  const [paymentReference, setPaymentReference] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState('');
  const [createdReg, setCreatedReg] = useState<TrainingRegistration | null>(null);

  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupResult, setLookupResult] = useState<{
    registration: TrainingRegistration;
    certificate: CertificateRecord | null;
    schedules: TrainingSchedule[];
  } | null>(null);

  const [certVerifyCode, setCertVerifyCode] = useState('');
  const [certVerifyLoading, setCertVerifyLoading] = useState(false);
  const [certVerifyError, setCertVerifyError] = useState('');
  const [verifiedCert, setVerifiedCert] = useState<CertificateRecord | null>(null);

  const selectedProgram =
    activePrograms.find((p) => p.key === selectedProgramKey) || activePrograms[0];

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setRegSubmitting(true);
    try {
      const { registration } = await api.registerTraining({
        fullName,
        phone,
        email,
        district,
        sector,
        nationalId,
        paymentMethod,
        paymentReference,
      });
      setCreatedReg(registration);
      setLookupQuery(registration.registrationCode);
    } catch (err: any) {
      setRegError(localizeError(err?.message, language));
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupQuery.trim()) return;
    setLookupError('');
    setLookupLoading(true);
    try {
      const data = await api.lookupTrainingParticipant(lookupQuery.trim());
      setLookupResult(data);
    } catch (err: any) {
      setLookupResult(null);
      setLookupError(localizeError(err?.message, language));
    } finally {
      setLookupLoading(false);
    }
  };

  const handleVerifyCert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certVerifyCode.trim()) return;
    setCertVerifyError('');
    setCertVerifyLoading(true);
    try {
      const { certificate } = await api.verifyCertificate(certVerifyCode.trim());
      setVerifiedCert(certificate);
    } catch (err: any) {
      setVerifiedCert(null);
      setCertVerifyError(localizeError(err?.message, language));
    } finally {
      setCertVerifyLoading(false);
    }
  };

  const showTrainingBlock = mode === 'training' || mode === 'combined';
  const showCertificateBlock = mode === 'certificates' || mode === 'combined';
  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]';

  const renderProgressChecklist = (reg: TrainingRegistration) => {
    const tracks: Array<{ key: TrainingTrackKey; done: boolean; date: string | null }> = [
      { key: 'soap_making', done: reg.soapCompleted, date: reg.soapCompletedAt },
      { key: 'mushroom_cultivation', done: reg.mushroomCompleted, date: reg.mushroomCompletedAt },
      { key: 'juice_making', done: reg.juiceCompleted, date: reg.juiceCompletedAt },
    ];
    const doneCount = tracks.filter((x) => x.done).length;
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-[#002F56]">
            {language === 'rw'
              ? 'Aho ugeze mu masomo uko ari 3'
              : language === 'fr'
                ? 'Progression des 3 modules obligatoires'
                : '3-Program Completion Progress'}
          </span>
          <span className="font-mono-num text-[#002F56]">{doneCount}/3</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {tracks.map((track) => (
            <div
              key={track.key}
              className={`rounded-xl border p-3 text-xs ${
                track.done
                  ? 'bg-[#F1F5F9] border-[#002F56]/40 text-[#002F56]'
                  : 'bg-[#F8FAFC] border-slate-200 text-[#475569]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {track.done ? <CheckCircle2 className="w-4 h-4 shrink-0 text-[#002F56]" /> : <Clock className="w-4 h-4 shrink-0 text-[#A16207]" />}
                <span>{localizeTrainingTrack(track.key, language)}</span>
              </div>
              <div className="mt-1 text-[11px]">
                {track.done
                  ? language === 'rw'
                    ? 'Yarangiye'
                    : language === 'fr'
                      ? 'Validé'
                      : 'Completed'
                  : language === 'rw'
                    ? 'Iteganyijwe / Irategereje'
                    : language === 'fr'
                      ? 'En attente de validation'
                      : 'Pending completion'}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 text-[#002F56]">
      {showTrainingBlock && (
        <section className="space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 eyebrow text-[#A16207]">
                <GraduationCap className="w-4 h-4 text-[#002F56]" />
                <span>{t.navTraining}</span>
              </span>
              <h2 className="text-3xl font-semibold text-[#002F56] mt-1">{t.trainingHeroTitle}</h2>
              <p className="text-sm text-[#475569] mt-2 max-w-3xl leading-relaxed">{t.trainingHeroSubtitle}</p>
            </div>
            {mode === 'combined' && onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('certificates')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-[#002F56] hover:border-[#002F56] whitespace-nowrap"
              >
                <Award className="w-4 h-4 text-[#002F56]" />
                <span>{t.navCertificates}</span>
              </button>
            )}
          </div>

          <div className="rounded-2xl bg-[#002F56] border border-[#002244] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-white">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#EDA100] shrink-0 mt-0.5" />
              <div className="text-sm">
                <div className="font-semibold text-white">
                  {language === 'rw'
                    ? `Kwiyandikisha mu Mahugurwa: ${formatMoney(feeRwf, 'RWF')}`
                    : language === 'fr'
                      ? `Frais d’Inscription Globale : ${formatMoney(feeRwf, 'RWF')}`
                      : `Complete Program Enrollment Fee: ${formatMoney(feeRwf, 'RWF')}`}
                </div>
                <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">{t.trainingFeeNotice}</p>
              </div>
            </div>
            <div className="font-mono-num text-lg font-bold text-[#FCD34D] shrink-0">
              {formatMoney(feeRwf, 'RWF')}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {activePrograms.map((prog, index) => {
              const isSelected = selectedProgram?.id === prog.id;
              return (
                <button
                  key={prog.id}
                  type="button"
                  onClick={() => setSelectedProgramKey(prog.key)}
                  className={`text-left rounded-2xl border p-5 transition-all flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#002F56] border-[#002F56] text-white shadow-md'
                      : 'bg-white border-slate-200 text-[#0F172A] hover:border-[#002F56]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className={`flex items-center justify-between text-xs font-semibold ${isSelected ? 'text-[#FCD34D]' : 'text-[#A16207]'}`}>
                      <span className="font-mono-num">0{index + 1} · {prog.durationText}</span>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-[#EDA100]" />}
                    </div>
                    <h3 className={`text-lg font-semibold ${isSelected ? 'text-white' : 'text-[#002F56]'}`}>
                      {getStrictText(prog.title, language, true)}
                    </h3>
                    <p className={`text-sm leading-relaxed line-clamp-2 ${isSelected ? 'text-slate-200' : 'text-[#475569]'}`}>
                      {getStrictText(prog.shortSummary, language)}
                    </p>
                  </div>
                  <div className={`mt-4 pt-3 border-t text-xs font-semibold ${isSelected ? 'border-white/15 text-[#FCD34D]' : 'border-slate-200 text-[#002F56]'}`}>
                    {language === 'rw' ? 'Soma Ibisobanuro Byose →' : language === 'fr' ? 'Voir le Programme →' : 'View Curriculum Details →'}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedProgram && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
                {selectedProgram.images?.[0] && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#F8FAFC] max-h-64 p-2">
                    <img
                      src={selectedProgram.images[0]}
                      alt={getStrictText(selectedProgram.title, language, true)}
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}

                <div>
                  <span className="eyebrow text-[#A16207]">{selectedProgram.durationText}</span>
                  <h3 className="text-2xl font-semibold text-[#002F56] mt-1">
                    {getStrictText(selectedProgram.title, language, true)}
                  </h3>
                  <p className="text-sm text-[#475569] mt-2 leading-relaxed">
                    {getStrictText(selectedProgram.description, language)}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 rounded-xl bg-[#F1F5F9] border border-slate-200 space-y-1.5">
                    <div className="font-semibold text-[#002F56] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#002F56]" />
                      <span>{language === 'rw' ? 'Akamaro & Inyungu' : language === 'fr' ? 'Avantages Clés' : 'Benefits'}</span>
                    </div>
                    <p className="text-xs text-[#475569] leading-relaxed">
                      {getStrictText(selectedProgram.benefits, language)}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F1F5F9] border border-slate-200 space-y-1.5">
                    <div className="font-semibold text-[#002F56] flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-[#A16207]" />
                      <span>{language === 'rw' ? 'Uko Amahugurwa Akorwa' : language === 'fr' ? 'Méthodologie' : 'Training Process'}</span>
                    </div>
                    <p className="text-xs text-[#475569] leading-relaxed">
                      {getStrictText(selectedProgram.trainingProcess, language)}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F1F5F9] border border-[#002F56]/25 text-xs space-y-1">
                  <div className="font-semibold text-[#A16207]">
                    {language === 'rw' ? 'Ibisabwa Uwiyandikisha' : language === 'fr' ? 'Conditions d’Admission' : 'Requirements'}
                  </div>
                  <p className="text-[#002F56]">{getStrictText(selectedProgram.requirements, language)}</p>
                  {getStrictText(selectedProgram.announcement, language, true) && (
                    <p className="text-[#002F56] font-medium pt-1">
                      {getStrictText(selectedProgram.announcement, language)}
                    </p>
                  )}
                </div>

                <div className="pt-2 space-y-3">
                  <h4 className="text-sm font-semibold text-[#002F56]">
                    {language === 'rw'
                      ? 'Gahunda z’Amahugurwa Ziteganyijwe'
                      : language === 'fr'
                        ? 'Prochaines Sessions de Formation'
                        : 'Upcoming Training Schedules & Notices'}
                  </h4>
                  <div className="space-y-2.5">
                    {trainingSchedules
                      .filter((s) => s.status !== 'cancelled')
                      .map((sched) => (
                        <div
                          key={sched.id}
                          className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <div className="font-semibold text-[#002F56]">
                              {getStrictText(sched.title, language, true)}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-[#475569]">
                              <span className="inline-flex items-center gap-1 font-mono-num">
                                <Calendar className="w-3.5 h-3.5 text-[#A16207]" />
                                {sched.startDate} → {sched.endDate}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-[#A16207]" />
                                {sched.location}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <UserCheck className="w-3.5 h-3.5 text-[#A16207]" />
                                {sched.trainerName}
                              </span>
                            </div>
                          </div>
                          <span className="font-semibold text-[#002F56] uppercase tracking-wide text-[11px]">
                            {sched.status}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
                <h3 className="text-xl font-semibold text-[#002F56]">{t.registerTrainingBtn}</h3>
                <p className="text-xs text-[#475569] leading-relaxed">{t.trainingFeeNotice}</p>

                {createdReg ? (
                  <div className="rounded-2xl bg-[#F1F5F9] border border-slate-200 p-5 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-[#002F56] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-medium text-[#475569]">
                          {language === 'rw' ? 'Nimero Yo Kwiyandikisha' : language === 'fr' ? 'Code d’Inscription' : 'Registration Code'}
                        </div>
                        <div className="text-2xl font-bold font-mono-num text-[#002F56]">
                          {createdReg.registrationCode}
                        </div>
                        <div className="text-xs text-[#002F56] mt-1">
                          {createdReg.fullName} · {formatMoney(createdReg.feeRwf, 'RWF')} ({localizePaymentMethod(createdReg.paymentMethod, language)})
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-[#475569]">
                      {language === 'rw'
                        ? 'Bika iyi nimero kugira ngo ukurikirane imyigire yawe mu masomo yose uko ari 3 muri porotayi y’impamyabumenyi.'
                        : language === 'fr'
                          ? 'Conservez ce code pour suivre votre progression sur les 3 modules dans le portail des certificats.'
                          : 'Keep this code to track your attendance, payment verification, and 3-track progress in the Certificate Portal.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setCreatedReg(null)}
                      className="text-xs font-semibold text-[#A16207] hover:text-[#00447B] hover:underline"
                    >
                      {language === 'rw' ? 'Andikisha Undi Munyeshuri' : 'Register Another Participant'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleRegisterSubmit} className="space-y-3">
                    {regError && (
                      <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                        {regError}
                      </div>
                    )}
                    <input
                      required
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={`${t.fullName} *`}
                      className={inputCls}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        required
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={`${t.phone} *`}
                        className={inputCls}
                      />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t.emailOptional}
                        className={inputCls}
                      />
                      <input
                        required
                        type="text"
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        placeholder={`${t.district} *`}
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={sector}
                        onChange={(e) => setSector(e.target.value)}
                        placeholder={t.sector}
                        className={inputCls}
                      />
                    </div>
                    <input
                      type="text"
                      value={nationalId}
                      onChange={(e) => setNationalId(e.target.value)}
                      placeholder={language === 'rw' ? 'Indangamuntu (Si ngombwa)' : 'National ID (Optional)'}
                      className={inputCls}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as any)}
                        className={inputCls}
                      >
                        <option value="mtn_momo">{t.payMtnMomo}</option>
                        <option value="airtel_money">{t.payAirtelMoney}</option>
                        <option value="cash">{localizePaymentMethod('cash', language)}</option>
                        <option value="bank_transfer">{t.payBankTransfer}</option>
                      </select>
                      <input
                        type="text"
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder={
                          language === 'rw'
                            ? 'Nimero ya MoMo / Inyemezabwishyu'
                            : 'Payment / MoMo Reference'
                        }
                        className={inputCls}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={regSubmitting}
                      className="w-full py-3 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50 transition-colors"
                    >
                      {regSubmitting ? '...' : t.registerTrainingBtn}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {showCertificateBlock && (
        <section className="space-y-8">
          <div>
            <span className="inline-flex items-center gap-1.5 eyebrow text-[#A16207]">
              <Award className="w-4 h-4 text-[#002F56]" />
              <span>{t.navCertificates}</span>
            </span>
            <h2 className="text-3xl font-semibold text-[#002F56] mt-1">{t.certificatePortalTitle}</h2>
            <p className="text-sm text-[#475569] mt-1.5 max-w-3xl">{t.certificatePortalSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center gap-2 text-lg font-semibold text-[#002F56]">
                <ClipboardCheck className="w-5 h-5 text-[#002F56]" />
                <span>
                  {language === 'rw'
                    ? 'Kurikirana Imyigire & Impamyabumenyi Yawe'
                    : language === 'fr'
                      ? 'Suivi Participant & Téléchargement Certificat'
                      : 'Participant Progress & Certificate Portal'}
                </span>
              </div>

              <form onSubmit={handleLookup} className="flex gap-2">
                <input
                  required
                  type="text"
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="TRN-2026-... or +250 78..."
                  className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-mono-num text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50"
                >
                  <Search className="w-4 h-4" />
                  <span>{lookupLoading ? '...' : t.trackBtn}</span>
                </button>
              </form>

              {lookupError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {lookupError}
                </div>
              )}

              {lookupResult && (
                <div className="space-y-4 pt-2 border-t border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <div className="font-semibold text-[#002F56]">{lookupResult.registration.fullName}</div>
                      <div className="text-xs font-mono-num text-[#475569]">
                        {lookupResult.registration.registrationCode} · {lookupResult.registration.district}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold font-mono-num ${
                        lookupResult.registration.paymentStatus === 'paid' ||
                        lookupResult.registration.paymentStatus === 'waived'
                          ? 'text-[#A16207]'
                          : 'text-[#002F56]'
                      }`}
                    >
                      {formatMoney(lookupResult.registration.feeRwf, 'RWF')} · {lookupResult.registration.paymentStatus}
                    </span>
                  </div>

                  {renderProgressChecklist(lookupResult.registration)}

                  {lookupResult.certificate ? (
                    <div className="rounded-2xl bg-[#F1F5F9] border border-[#002F56]/30 p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold text-[#002F56]">
                          <Award className="w-5 h-5 text-[#002F56]" />
                          <span>
                            {language === 'rw'
                              ? 'Impamyabumenyi Yawe Yabonetse'
                              : language === 'fr'
                                ? 'Votre Certificat Officiel'
                                : 'Official Certificate Ready'}
                          </span>
                        </div>
                        <span className="font-mono-num text-xs font-bold text-[#A16207]">
                          {lookupResult.certificate.certificateNumber}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => downloadCertificatePdf(lookupResult.certificate!, language)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EDA100] text-[#001631] text-xs font-semibold hover:bg-[#FCD34D]"
                        >
                          <Download className="w-4 h-4" />
                          <span>{t.downloadPdfCertBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-[#002F56] hover:border-[#002F56]"
                        >
                          <Printer className="w-4 h-4 text-[#A16207]" />
                          <span>{t.printCertBtn}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-[#F1F5F9] border border-slate-200 p-4 flex items-start gap-2.5 text-xs text-[#475569]">
                      <Lock className="w-4 h-4 text-[#A16207] shrink-0 mt-0.5" />
                      <span>
                        {language === 'rw'
                          ? 'Impamyabumenyi irafungwa kugeza igihe amasomo yose uko ari 3 (Isabune, Ibihumyo, n’Umutobe) azaba yemejwe n’umwarimu.'
                          : language === 'fr'
                            ? 'Le certificat reste verrouillé tant que les 3 modules (Savon, Champignons, Jus) ne sont pas tous validés.'
                            : 'Certificate issuance remains locked until all 3 mandatory programs (Soap Making, Mushroom Cultivation, and Juice Making) are completed and verified.'}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center gap-2 text-lg font-semibold text-[#002F56]">
                <ShieldCheck className="w-5 h-5 text-[#002F56]" />
                <span>{t.verifyCertificateBtn}</span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                {language === 'rw'
                  ? 'Shyiramo nimero y’impamyabumenyi (urugero: ISH-CERT-2026-...) kugira ngo ugenzure niba yatanzwe na ISHANGI COMPANY LTD.'
                  : language === 'fr'
                    ? 'Entrez un identifiant de certificat (ex : ISH-CERT-2026-...) pour vérifier son authenticité.'
                    : 'Enter any official certificate ID (e.g. ISH-CERT-2026-...) to verify authenticity and completed programs.'}
              </p>

              <form onSubmit={handleVerifyCert} className="flex gap-2">
                <input
                  required
                  type="text"
                  value={certVerifyCode}
                  onChange={(e) => setCertVerifyCode(e.target.value)}
                  placeholder="ISH-CERT-2026-..."
                  className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-mono-num text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                />
                <button
                  type="submit"
                  disabled={certVerifyLoading}
                  className="px-5 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50"
                >
                  {certVerifyLoading ? '...' : t.trackBtn}
                </button>
              </form>

              {certVerifyError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {certVerifyError}
                </div>
              )}

              {verifiedCert && (
                <div
                  className={`rounded-2xl border p-5 space-y-3 text-sm ${
                    verifiedCert.status === 'valid'
                      ? 'bg-[#F1F5F9] border-slate-200'
                      : 'bg-red-50 border-red-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num font-bold text-[#002F56]">
                      {verifiedCert.certificateNumber}
                    </span>
                    <span
                      className={`text-xs font-bold uppercase ${
                        verifiedCert.status === 'valid' ? 'text-[#A16207]' : 'text-red-700'
                      }`}
                    >
                      {verifiedCert.status === 'valid' ? 'VALID / AUTHENTIC' : 'REVOKED'}
                    </span>
                  </div>
                  <div className="text-base font-semibold text-[#002F56]">{verifiedCert.participantName}</div>
                  <div className="text-xs text-[#475569]">
                    {verifiedCert.completedPrograms
                      .map((p) => localizeTrainingTrack(p, language))
                      .join(' · ')}
                  </div>
                  <div className="text-xs text-[#475569] flex items-center justify-between pt-2 border-t border-slate-200">
                    <span>{verifiedCert.issuedBy}</span>
                    <span className="font-mono-num">{new Date(verifiedCert.issuedAt).toLocaleDateString()}</span>
                  </div>
                  {verifiedCert.status === 'valid' && (
                    <button
                      type="button"
                      onClick={() => downloadCertificatePdf(verifiedCert, language)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EDA100] text-[#001631] text-xs font-semibold hover:bg-[#FCD34D]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t.downloadPdfCertBtn}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
