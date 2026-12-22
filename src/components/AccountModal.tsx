import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Building2,
  Calendar,
  GraduationCap,
  LogOut,
  MessageSquare,
  PackageSearch,
  Pill,
  Radio,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  X,
} from 'lucide-react';
import type {
  Appointment,
  Currency,
  Inquiry,
  Language,
  Order,
  PublicAdminUser,
  WholesalePartner,
} from '../types.ts';
import { api, getAuthToken, setAuthToken } from '../lib/api.ts';
import {
  formatMoney,
  localizeAdminRole,
  localizeAppointmentStatus,
  localizeError,
  localizeInquiryStatus,
  localizeOrderStatus,
  localizePartnerStatus,
  TRANSLATIONS,
} from '../i18n.ts';
import { BrandMark } from './BrandMark.tsx';
import authLifestyleImg from '../assets/images/ishangi_auth_lifestyle_1797866749898.jpg';

export type CustomerNavTarget =
  | 'catalog'
  | 'doctors'
  | 'track'
  | 'training'
  | 'certificates'
  | 'wholesale'
  | 'contact'
  | 'group';

interface AccountModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  language: Language;
  currency: Currency;
  currentUser: PublicAdminUser | null;
  onUserChange: (user: PublicAdminUser | null) => void;
  onOpenAdminPortal: () => void;
  onNavigate?: (target: CustomerNavTarget) => void;
}

const COPY: Record<
  Language,
  {
    signInHeading: string;
    registerHeading: string;
    signOut: string;
    statusWord: string;
    discountWord: string;
    openAdmin: string;
    actionsTitle: string;
    actionPharmacy: string;
    actionPharmacySub: string;
    actionDoctors: string;
    actionDoctorsSub: string;
    actionTrack: string;
    actionTrackSub: string;
    actionTraining: string;
    actionTrainingSub: string;
    actionCerts: string;
    actionCertsSub: string;
    actionContact: string;
    actionContactSub: string;
    actionWholesale: string;
    actionWholesaleSub: string;
    actionGroup: string;
    actionGroupSub: string;
    tabOrders: string;
    tabAppointments: string;
    tabInquiries: string;
    noOrders: string;
    noAppointments: string;
    noInquiries: string;
    goPharmacy: string;
    goDoctors: string;
    goContact: string;
    replyLabel: string;
    fullNameLabel: string;
    phoneLabel: string;
    accountTypeLabel: string;
    customerOpt: string;
    wholesaleOpt: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    legalNoteLogin: string;
    legalNoteRegister: string;
    signInBtn: string;
    registerBtn: string;
    orWord: string;
    switchToRegister: string;
    switchToLogin: string;
    staffLink: string;
    staffNote: string;
  }
> = {
  rw: {
    signInHeading: 'Injira cyangwa fungura konti ya ISHANGI',
    registerHeading: 'Fungura konti nshya ya ISHANGI',
    signOut: 'Sohoka',
    statusWord: 'Imiterere',
    discountWord: 'Igabanyirizwa',
    openAdmin: 'Fungura Ibiro by’Ubuyobozi',
    actionsTitle: 'Ibyo Ushobora Gukora',
    actionPharmacy: 'Farumasi',
    actionPharmacySub: 'Reba kandi ugure imiti',
    actionDoctors: 'Gahunda na Muganga',
    actionDoctorsSub: 'Saba kubonana na muganga',
    actionTrack: 'Kurikirana',
    actionTrackSub: 'Reba aho komandishi igeze',
    actionTraining: 'Amahugurwa',
    actionTrainingSub: 'Iyandikishe mu mahugurwa',
    actionCerts: 'Impamyabumenyi',
    actionCertsSub: 'Genzura / bana icyemezo',
    actionContact: 'Ubufasha',
    actionContactSub: 'Ohereza ubutumwa bw’ikibazo',
    actionWholesale: 'Kurangura',
    actionWholesaleSub: 'Ibicuruzwa by’abaranguzi',
    actionGroup: 'ISHANGI GROUP',
    actionGroupSub: 'TV, Radio, Siporo & Impano',
    tabOrders: 'Ikomandishi',
    tabAppointments: 'Gahunda',
    tabInquiries: 'Ubutumwa',
    noOrders: 'Nta komandishi iragaragara kuri iyi imeri.',
    noAppointments: 'Nta gahunda ya muganga urafata kuri iyi imeri.',
    noInquiries: 'Nta butumwa urahereza kuri iyi imeri.',
    goPharmacy: 'Jya muri Farumasi',
    goDoctors: 'Fata gahunda na Muganga',
    goContact: 'Twandikire',
    replyLabel: 'Igisubizo',
    fullNameLabel: 'Amazina Yose *',
    phoneLabel: 'Telefoni',
    accountTypeLabel: 'Ubwoko bwa Konti',
    customerOpt: 'Umukiriya ku Giti Cye',
    wholesaleOpt: 'Umuranguzi / Farumasi',
    emailLabel: 'Aderesi ya imeri*',
    emailPlaceholder: 'Andika imeri yawe',
    passwordLabel: 'Ijambo ry’ibanga*',
    passwordPlaceholder: 'Andika ijambo ry’ibanga',
    legalNoteLogin:
      'Mu gukomeza, wemera amategeko y’ibanga n’amabwiriza y’imikoreshereze ya ISHANGI COMPANY LTD.',
    legalNoteRegister:
      'Amakuru yawe arindwa neza kandi akoreshwa mu kugufasha ku komandishi no ku nama z’abaganga.',
    signInBtn: 'Komeza na ISHANGI',
    registerBtn: 'Fungura Konti',
    orWord: 'CYANGWA',
    switchToRegister: 'Fungura Konti Nshya',
    switchToLogin: 'Injira muri Konti Isanzwe',
    staffLink: 'Kwinjira kw’Abakozi n’Abaganga',
    staffNote: 'Ufite konti y’umukozi, muganga cyangwa ubuyobozi?',
  },
  en: {
    signInHeading: 'Sign in or create a new ISHANGI account',
    registerHeading: 'Create your new ISHANGI account',
    signOut: 'Sign Out',
    statusWord: 'Status',
    discountWord: 'Discount',
    openAdmin: 'Open Admin Portal',
    actionsTitle: 'What You Can Do',
    actionPharmacy: 'Pharmacy',
    actionPharmacySub: 'Browse & order medicines',
    actionDoctors: 'Doctors',
    actionDoctorsSub: 'Book a consultation',
    actionTrack: 'Track Order',
    actionTrackSub: 'Check order & visit status',
    actionTraining: 'Training',
    actionTrainingSub: 'Join practical courses',
    actionCerts: 'Certificates',
    actionCertsSub: 'Verify your certificate',
    actionContact: 'Support',
    actionContactSub: 'Send a message or question',
    actionWholesale: 'Wholesale',
    actionWholesaleSub: 'Bulk supply & discounts',
    actionGroup: 'ISHANGI GROUP',
    actionGroupSub: 'TV, Radio, Sports & Talent',
    tabOrders: 'Orders',
    tabAppointments: 'Appointments',
    tabInquiries: 'Messages',
    noOrders: 'No orders linked to this email yet.',
    noAppointments: 'No doctor appointments booked with this email yet.',
    noInquiries: 'No support messages sent from this email yet.',
    goPharmacy: 'Browse Pharmacy',
    goDoctors: 'Book a Doctor',
    goContact: 'Contact Support',
    replyLabel: 'Reply',
    fullNameLabel: 'Full name*',
    phoneLabel: 'Phone number',
    accountTypeLabel: 'Account type',
    customerOpt: 'Patient / Retail Customer',
    wholesaleOpt: 'Wholesale / Pharmacy Partner',
    emailLabel: 'Email address*',
    emailPlaceholder: 'Enter your email address',
    passwordLabel: 'Password*',
    passwordPlaceholder: 'Enter your password (min 8 chars)',
    legalNoteLogin:
      'By continuing, you agree to the ISHANGI COMPANY LTD Privacy Policy and Terms of Service.',
    legalNoteRegister:
      'Your account keeps your orders, prescriptions, and consultation updates securely in one place.',
    signInBtn: 'Continue with ISHANGI',
    registerBtn: 'Create Account',
    orWord: 'OR',
    switchToRegister: 'Create a New Account',
    switchToLogin: 'Sign In to Existing Account',
    staffLink: 'Continue to Staff Portal',
    staffNote: 'Authorized pharmacist, doctor, or administrator?',
  },
  fr: {
    signInHeading: 'Connectez-vous ou créez un compte ISHANGI',
    registerHeading: 'Créer un nouveau compte ISHANGI',
    signOut: 'Déconnexion',
    statusWord: 'Statut',
    discountWord: 'Remise',
    openAdmin: 'Ouvrir le Portail Admin',
    actionsTitle: 'Ce Que Vous Pouvez Faire',
    actionPharmacy: 'Pharmacie',
    actionPharmacySub: 'Voir & commander des produits',
    actionDoctors: 'Médecins',
    actionDoctorsSub: 'Prendre rendez-vous',
    actionTrack: 'Suivi',
    actionTrackSub: 'Suivre commande & visite',
    actionTraining: 'Formations',
    actionTrainingSub: 'S’inscrire aux ateliers',
    actionCerts: 'Certificats',
    actionCertsSub: 'Vérifier un certificat',
    actionContact: 'Assistance',
    actionContactSub: 'Envoyer un message',
    actionWholesale: 'Vente en Gros',
    actionWholesaleSub: 'Tarifs partenaires',
    actionGroup: 'ISHANGI GROUP',
    actionGroupSub: 'TV, Radio, Sports & Talents',
    tabOrders: 'Commandes',
    tabAppointments: 'Rendez-vous',
    tabInquiries: 'Messages',
    noOrders: 'Aucune commande associée à ce courriel.',
    noAppointments: 'Aucun rendez-vous médical trouvé pour ce courriel.',
    noInquiries: 'Aucun message envoyé avec ce courriel.',
    goPharmacy: 'Aller à la Pharmacie',
    goDoctors: 'Prendre Rendez-vous',
    goContact: 'Nous Contacter',
    replyLabel: 'Réponse',
    fullNameLabel: 'Nom complet*',
    phoneLabel: 'Téléphone',
    accountTypeLabel: 'Type de compte',
    customerOpt: 'Patient / Client Particulier',
    wholesaleOpt: 'Partenaire Grossiste / Pharmacie',
    emailLabel: 'Adresse e-mail*',
    emailPlaceholder: 'Entrez votre adresse e-mail',
    passwordLabel: 'Mot de passe*',
    passwordPlaceholder: 'Entrez votre mot de passe',
    legalNoteLogin:
      'En continuant, vous acceptez la politique de confidentialité et les conditions d’utilisation d’ISHANGI COMPANY LTD.',
    legalNoteRegister:
      'Vos données sont protégées pour suivre vos commandes et consultations médicales.',
    signInBtn: 'Continuer avec ISHANGI',
    registerBtn: 'Créer le Compte',
    orWord: 'OU',
    switchToRegister: 'Créer un Nouveau Compte',
    switchToLogin: 'Se Connecter à un Compte Existant',
    staffLink: 'Accès Portail Personnel',
    staffNote: 'Médecin, pharmacien ou administrateur autorisé ?',
  },
};

export function AccountModal({
  open,
  initialMode = 'login',
  onClose,
  language,
  currency,
  currentUser,
  onUserChange,
  onOpenAdminPortal,
  onNavigate,
}: AccountModalProps) {
  const t = TRANSLATIONS[language];
  const copy = COPY[language];
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [activityTab, setActivityTab] = useState<'orders' | 'appointments' | 'inquiries'>('orders');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState<'Customer' | 'Wholesale Customer'>('Customer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [orders, setOrders] = useState<Order[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [wholesaleStatus, setWholesaleStatus] = useState<WholesalePartner | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !currentUser || !getAuthToken()) return;
    api
      .getCustomerOrders()
      .then((res) => {
        setOrders(res.orders || []);
        setAppointments(res.appointments || []);
        setInquiries(res.inquiries || []);
        setWholesaleStatus(res.wholesaleStatus || null);
      })
      .catch(() => {});
  }, [open, currentUser]);

  const isStaffRole =
    currentUser && currentUser.role !== 'Customer' && currentUser.role !== 'Wholesale Customer';

  const handleAction = (target: CustomerNavTarget) => {
    onClose();
    if (onNavigate) onNavigate(target);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.registerAccount({ name, email, phone, password, role: accountType });
      if ('otpRequired' in res && res.otpRequired) {
        setError(
          language === 'rw'
            ? 'Konti za Admin zisaba OTP kuri imeri. Injira kuri /admin/login.'
            : language === 'fr'
              ? 'Les comptes admin requièrent un code OTP par email. Connectez-vous sur /admin/login.'
              : 'Administrator accounts require Email OTP verification. Please sign in at /admin/login.'
        );
        return;
      }
      if (!res.token || !res.user) {
        setError('Unable to complete sign-in. Please try again.');
        return;
      }
      setAuthToken(res.token);
      onUserChange(res.user);
      setPassword('');
    } catch (err: any) {
      setError(localizeError(err?.message, language));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    onUserChange(null);
    setOrders([]);
    setAppointments([]);
    setInquiries([]);
    setWholesaleStatus(null);
    setActivityTab('orders');
  };

  const inputCls =
    'w-full rounded-sm border border-[#94a3b8]/70 bg-white px-3.5 py-2.5 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56] focus:ring-1 focus:ring-[#002F56] transition-colors';

  const customerActions: Array<{
    key: CustomerNavTarget;
    title: string;
    sub: string;
    icon: any;
    accent?: 'gold' | 'blue';
  }> = [
    { key: 'catalog', title: copy.actionPharmacy, sub: copy.actionPharmacySub, icon: Pill, accent: 'gold' },
    { key: 'doctors', title: copy.actionDoctors, sub: copy.actionDoctorsSub, icon: Stethoscope },
    { key: 'track', title: copy.actionTrack, sub: copy.actionTrackSub, icon: PackageSearch },
    { key: 'training', title: copy.actionTraining, sub: copy.actionTrainingSub, icon: GraduationCap },
    { key: 'certificates', title: copy.actionCerts, sub: copy.actionCertsSub, icon: Award },
    { key: 'contact', title: copy.actionContact, sub: copy.actionContactSub, icon: MessageSquare },
    { key: 'wholesale', title: copy.actionWholesale, sub: copy.actionWholesaleSub, icon: Building2 },
    { key: 'group', title: copy.actionGroup, sub: copy.actionGroupSub, icon: Radio, accent: 'blue' },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="account-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#001631]/65 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            key="account-modal-shell"
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-5xl rounded-md bg-[#e1f3e6] border border-slate-200/80 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[560px] max-h-[92vh]"
          >
            {/* Close button */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.08, rotate: 90 }}
              whileTap={{ scale: 0.92 }}
              transition={{ duration: 0.18 }}
              onClick={onClose}
              aria-label={t.closeLabel}
              className="absolute top-3.5 right-3.5 z-20 grid size-9 place-items-center rounded-full bg-white/95 border border-slate-200 text-[#002F56] shadow-sm hover:bg-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </motion.button>

            {/* LEFT PANEL */}
            <div
              className={`bg-[#f4faf6] px-5 py-6 sm:px-8 sm:py-7 flex flex-col overflow-y-auto max-h-[92vh] ${
                currentUser ? 'md:col-span-7 justify-start' : 'md:col-span-6 justify-center'
              }`}
            >
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08, duration: 0.32 }}
                className="flex items-center gap-2.5 mb-5"
              >
                <BrandMark size={30} />
                <span className="font-display text-lg font-bold tracking-tight text-[#002F56]">
                  ISHANGI
                </span>
              </motion.div>

              <AnimatePresence mode="wait">
                {currentUser ? (
                  <motion.div
                    key="signed-in-view"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-4"
                  >
                    {/* Profile Card */}
                    <div className="p-3.5 rounded-sm bg-white border border-slate-200 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold text-[#002F56] leading-tight truncate">
                          {currentUser.name}
                        </h3>
                        <div className="text-xs text-[#475569] truncate mt-0.5">
                          {currentUser.email}
                        </div>
                        <div className="text-[11px] text-[#a16207] font-semibold mt-0.5">
                          {localizeAdminRole(currentUser.role, language)}
                        </div>
                      </div>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={handleLogout}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{copy.signOut}</span>
                      </motion.button>
                    </div>

                    {wholesaleStatus && (
                      <div className="p-3 rounded-sm bg-white border border-[#002F56]/25 text-xs flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold text-[#002F56] min-w-0">
                          <Building2 className="w-4 h-4 text-[#a16207] shrink-0" />
                          <span className="truncate">{wholesaleStatus.businessName}</span>
                        </div>
                        <div className="text-[#475569] shrink-0">
                          <strong className="text-[#002F56]">
                            {localizePartnerStatus(wholesaleStatus.status, language)}
                          </strong>
                          {wholesaleStatus.customDiscountPercent > 0 &&
                            ` · -${wholesaleStatus.customDiscountPercent}%`}
                        </div>
                      </div>
                    )}

                    {isStaffRole && (
                      <motion.button
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => {
                          onClose();
                          onOpenAdminPortal();
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-sm bg-[#002F56] text-white text-sm font-semibold hover:bg-[#00447B] transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#fcd34d]" />
                        <span>{copy.openAdmin}</span>
                      </motion.button>
                    )}

                    {/* CUSTOMER QUICK ACTIONS */}
                    <div className="space-y-2">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#002F56]">
                        {copy.actionsTitle}
                      </h4>
                      <div className="grid grid-cols-2 gap-2">
                        {customerActions.map((act, idx) => {
                          const Icon = act.icon;
                          const isGold = act.accent === 'gold';
                          const isBlue = act.accent === 'blue';
                          return (
                            <motion.button
                              key={act.key}
                              type="button"
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: idx * 0.03 }}
                              whileHover={{ y: -1 }}
                              whileTap={{ scale: 0.98 }}
                              onClick={() => handleAction(act.key)}
                              className={`group text-left p-2.5 rounded-sm border transition-all cursor-pointer flex items-start gap-2.5 ${
                                isGold
                                  ? 'bg-[#eda100]/15 border-[#eda100]/60 hover:bg-[#eda100]/25'
                                  : isBlue
                                    ? 'bg-[#0038a8]/8 border-[#0038a8]/30 hover:bg-[#0038a8]/15'
                                    : 'bg-white border-slate-200 hover:border-[#002F56]/40 hover:bg-[#e1f3e6]/40'
                              }`}
                            >
                              <div
                                className={`grid size-8 rounded-sm place-items-center shrink-0 ${
                                  isGold
                                    ? 'bg-[#eda100] text-[#001631]'
                                    : isBlue
                                      ? 'bg-[#0038a8] text-white'
                                      : 'bg-[#002F56] text-[#fcd34d]'
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold text-[#002F56] flex items-center justify-between gap-1">
                                  <span className="truncate">{act.title}</span>
                                  <ArrowRight className="w-3 h-3 shrink-0 opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                                </div>
                                <div className="text-[10.5px] text-[#475569] leading-tight mt-0.5 line-clamp-1">
                                  {act.sub}
                                </div>
                              </div>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* PERSONAL ACTIVITY TABS: ORDERS / APPOINTMENTS / MESSAGES */}
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-sm bg-slate-200/70 border border-slate-200">
                        {(
                          [
                            { id: 'orders', label: copy.tabOrders, count: orders.length, icon: ShoppingBag },
                            { id: 'appointments', label: copy.tabAppointments, count: appointments.length, icon: Calendar },
                            { id: 'inquiries', label: copy.tabInquiries, count: inquiries.length, icon: MessageSquare },
                          ] as const
                        ).map((tab) => {
                          const TabIcon = tab.icon;
                          const active = activityTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setActivityTab(tab.id)}
                              className={`py-1.5 px-2 rounded-sm text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#002F56] text-white shadow-xs'
                                  : 'text-[#002F56] hover:bg-white/70'
                              }`}
                            >
                              <TabIcon className="w-3 h-3 shrink-0" />
                              <span className="truncate">{tab.label}</span>
                              <span
                                className={`text-[10px] px-1 rounded-full font-mono-num ${
                                  active ? 'bg-[#eda100] text-[#001631]' : 'bg-white text-[#002F56]'
                                }`}
                              >
                                {tab.count}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {activityTab === 'orders' &&
                        (orders.length === 0 ? (
                          <div className="p-3 rounded-sm bg-white border border-slate-200 flex items-center justify-between gap-3">
                            <span className="text-xs text-[#475569]">{copy.noOrders}</span>
                            <button
                              type="button"
                              onClick={() => handleAction('catalog')}
                              className="shrink-0 px-2.5 py-1.5 rounded-sm bg-[#eda100] text-[#001631] text-[11px] font-bold hover:brightness-105 cursor-pointer"
                            >
                              {copy.goPharmacy}
                            </button>
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-200 border border-slate-200 bg-white rounded-sm max-h-40 overflow-y-auto">
                            {orders.map((ord) => (
                              <div key={ord.id} className="p-2.5 flex items-center justify-between text-xs gap-2">
                                <div className="min-w-0">
                                  <div className="font-mono-num font-bold text-[#002F56]">
                                    {ord.referenceNumber}
                                  </div>
                                  <div className="text-[11px] text-[#475569]">
                                    {ord.createdAt.slice(0, 10)} · {localizeOrderStatus(ord.status, language)}
                                  </div>
                                </div>
                                <div className="font-mono-num font-semibold text-[#a16207] shrink-0">
                                  {ord.totalAmountRwf > 0
                                    ? formatMoney(ord.totalAmountRwf, currency)
                                    : TRANSLATIONS[language].quoteOrderNote}
                                </div>
                              </div>
                            ))}
                          </div>
                        ))}

                      {activityTab === 'appointments' &&
                        (appointments.length === 0 ? (
                          <div className="p-3 rounded-sm bg-white border border-slate-200 flex items-center justify-between gap-3">
                            <span className="text-xs text-[#475569]">{copy.noAppointments}</span>
                            <button
                              type="button"
                              onClick={() => handleAction('doctors')}
                              className="shrink-0 px-2.5 py-1.5 rounded-sm bg-[#002F56] text-white text-[11px] font-bold hover:bg-[#00447B] cursor-pointer"
                            >
                              {copy.goDoctors}
                            </button>
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-200 border border-slate-200 bg-white rounded-sm max-h-40 overflow-y-auto">
                            {appointments.map((apt) => (
                              <div key={apt.id} className="p-2.5 flex items-center justify-between text-xs gap-2">
                                <div className="min-w-0">
                                  <div className="font-bold text-[#002F56] truncate">
                                    {apt.doctorName} · <span className="font-mono-num">{apt.referenceNumber}</span>
                                  </div>
                                  <div className="text-[11px] text-[#475569]">
                                    {apt.preferredDate} {apt.preferredTime} · {localizeAppointmentStatus(apt.status, language)}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ))}

                      {activityTab === 'inquiries' &&
                        (inquiries.length === 0 ? (
                          <div className="p-3 rounded-sm bg-white border border-slate-200 flex items-center justify-between gap-3">
                            <span className="text-xs text-[#475569]">{copy.noInquiries}</span>
                            <button
                              type="button"
                              onClick={() => handleAction('contact')}
                              className="shrink-0 px-2.5 py-1.5 rounded-sm bg-[#002F56] text-white text-[11px] font-bold hover:bg-[#00447B] cursor-pointer"
                            >
                              {copy.goContact}
                            </button>
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-200 border border-slate-200 bg-white rounded-sm max-h-40 overflow-y-auto">
                            {inquiries.map((inq) => (
                              <div key={inq.id} className="p-2.5 text-xs space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#002F56] truncate">
                                    {inq.subject || inq.message}
                                  </span>
                                  <span className="text-[10.5px] font-semibold text-[#a16207] shrink-0">
                                    {localizeInquiryStatus(inq.status, language)}
                                  </span>
                                </div>
                                {inq.adminReply && (
                                  <div className="text-[11px] text-[#002F56] bg-[#e1f3e6]/70 px-2 py-1 rounded-sm">
                                    <strong>{copy.replyLabel}:</strong> {inq.adminReply}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        ))}
                    </div>
                  </motion.div>
                ) : (
                  <motion.form
                    key={mode}
                    initial={{ opacity: 0, x: mode === 'login' ? -14 : 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: mode === 'login' ? 14 : -14 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    onSubmit={handleSubmit}
                    className="space-y-4"
                  >
                    <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#002F56] leading-snug">
                      {mode === 'login' ? copy.signInHeading : copy.registerHeading}
                    </h2>

                    <AnimatePresence>
                      {error && (
                        <motion.div
                          initial={{ opacity: 0, y: -6, height: 0 }}
                          animate={{ opacity: 1, y: 0, height: 'auto' }}
                          exit={{ opacity: 0, y: -6, height: 0 }}
                          className="p-3 rounded-sm bg-red-50 border border-red-200 text-xs text-red-700 overflow-hidden"
                        >
                          {error}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {mode === 'register' && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.05 }}
                        className="space-y-3"
                      >
                        <div>
                          <label className="block text-xs font-semibold text-[#002F56] mb-1">
                            {copy.fullNameLabel}
                          </label>
                          <input
                            required
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#002F56] mb-1">
                              {copy.phoneLabel}
                            </label>
                            <input
                              type="tel"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="+250 78..."
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#002F56] mb-1">
                              {copy.accountTypeLabel}
                            </label>
                            <select
                              value={accountType}
                              onChange={(e) => setAccountType(e.target.value as any)}
                              className={inputCls}
                            >
                              <option value="Customer">{copy.customerOpt}</option>
                              <option value="Wholesale Customer">{copy.wholesaleOpt}</option>
                            </select>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 }}
                    >
                      <label className="block text-xs font-semibold text-[#002F56] mb-1">
                        {copy.emailLabel}
                      </label>
                      <input
                        required
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={copy.emailPlaceholder}
                        className={inputCls}
                      />
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.12 }}
                    >
                      <label className="block text-xs font-semibold text-[#002F56] mb-1">
                        {copy.passwordLabel}
                      </label>
                      <input
                        required
                        type="password"
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={copy.passwordPlaceholder}
                        className={inputCls}
                      />
                    </motion.div>

                    <p className="text-[11px] leading-relaxed text-[#475569]">
                      {mode === 'login' ? copy.legalNoteLogin : copy.legalNoteRegister}
                    </p>

                    <motion.button
                      type="submit"
                      disabled={busy}
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.985 }}
                      className="w-full py-2.5 px-4 rounded-sm bg-[#002F56] text-white text-sm font-semibold hover:bg-[#00447B] disabled:opacity-50 transition-colors shadow-sm cursor-pointer"
                    >
                      {busy ? '...' : mode === 'login' ? copy.signInBtn : copy.registerBtn}
                    </motion.button>

                    {/* XUMO-STYLE OR DIVIDER */}
                    <div className="flex items-center gap-3 py-1">
                      <span className="h-px flex-1 bg-slate-300" />
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748b]">
                        {copy.orWord}
                      </span>
                      <span className="h-px flex-1 bg-slate-300" />
                    </div>

                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => {
                        setMode(mode === 'login' ? 'register' : 'login');
                        setError('');
                      }}
                      className="w-full py-2.5 px-4 rounded-sm bg-[#eda100] text-[#001631] text-sm font-semibold hover:bg-[#fcd34d] transition-colors shadow-sm cursor-pointer"
                    >
                      {mode === 'login' ? copy.switchToRegister : copy.switchToLogin}
                    </motion.button>

                    <div className="pt-1 text-center text-[11px] text-[#475569]">
                      <span>{copy.staffNote} </span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAdminPortal();
                        }}
                        className="font-semibold text-[#002F56] hover:text-[#a16207] underline underline-offset-2 cursor-pointer"
                      >
                        {copy.staffLink}
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>

            {/* RIGHT PANEL: FULL-BLEED ANIMATED LIFESTYLE PHOTO */}
            <div
              className={`hidden md:block relative overflow-hidden bg-[#002F56] min-h-[420px] ${
                currentUser ? 'md:col-span-5' : 'md:col-span-6'
              }`}
            >
              <motion.img
                src={authLifestyleImg}
                alt="ISHANGI family healthcare and media"
                initial={{ scale: 1.04, opacity: 0.92 }}
                animate={{
                  scale: [1.0, 1.06, 1.0],
                  opacity: 1,
                }}
                transition={{
                  opacity: { duration: 0.45, ease: 'easeOut' },
                  scale: { duration: 18, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="w-full h-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#002F56]/40 via-transparent to-transparent" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
