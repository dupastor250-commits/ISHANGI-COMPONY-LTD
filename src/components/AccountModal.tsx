import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Building2, LogOut, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import type { Currency, Language, Order, PublicAdminUser, WholesalePartner } from '../types.ts';
import { api, getAuthToken, setAuthToken } from '../lib/api.ts';
import {
  formatMoney,
  localizeAdminRole,
  localizeError,
  localizeOrderStatus,
  localizePartnerStatus,
  TRANSLATIONS,
} from '../i18n.ts';
import { BrandMark } from './BrandMark.tsx';

interface AccountModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  language: Language;
  currency: Currency;
  currentUser: PublicAdminUser | null;
  onUserChange: (user: PublicAdminUser | null) => void;
  onOpenAdminPortal: () => void;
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
    orderHistory: string;
    noOrders: string;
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
    orderHistory: 'Ikomandishi Zawe',
    noOrders: 'Nta komandishi iragaragara kuri iyi imeri.',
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
    orderHistory: 'Your Order History',
    noOrders: 'No orders linked to this email yet.',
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
    orderHistory: 'Historique de Vos Commandes',
    noOrders: 'Aucune commande associée à ce courriel.',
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
}: AccountModalProps) {
  const t = TRANSLATIONS[language];
  const copy = COPY[language];
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState<'Customer' | 'Wholesale Customer'>('Customer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [orders, setOrders] = useState<Order[]>([]);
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
        setWholesaleStatus(res.wholesaleStatus || null);
      })
      .catch(() => {});
  }, [open, currentUser]);

  const isStaffRole =
    currentUser && currentUser.role !== 'Customer' && currentUser.role !== 'Wholesale Customer';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.registerAccount({ name, email, phone, password, role: accountType });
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
    setWholesaleStatus(null);
  };

  const inputCls =
    'w-full rounded-sm border border-[#94a3b8]/70 bg-white px-3.5 py-2.5 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56] focus:ring-1 focus:ring-[#002F56] transition-colors';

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
            className="relative w-full max-w-5xl rounded-md bg-[#e1f3e6] border border-slate-200/80 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2 min-h-[540px] max-h-[92vh]"
          >
            {/* Close button */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.08, rotate: 90 }}
              whileTap={{ scale: 0.92 }}
              transition={{ duration: 0.18 }}
              onClick={onClose}
              aria-label={t.closeLabel}
              className="absolute top-3.5 right-3.5 z-20 grid size-9 place-items-center rounded-full bg-white/90 border border-slate-200 text-[#002F56] shadow-sm hover:bg-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </motion.button>

            {/* LEFT PANEL: XUMO-STYLE CLEAN FORM (ISHANGI COLORS PRESERVED) */}
            <div className="bg-[#f4faf6] px-6 py-7 sm:px-10 sm:py-9 flex flex-col justify-center overflow-y-auto max-h-[92vh]">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08, duration: 0.32 }}
                className="flex items-center gap-2.5 mb-6"
              >
                <BrandMark size={32} />
                <span className="font-display text-xl font-bold tracking-tight text-[#002F56]">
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
                    className="space-y-5"
                  >
                    <div>
                      <h3 className="text-2xl font-bold text-[#002F56] leading-tight">
                        {currentUser.name}
                      </h3>
                      <p className="text-xs font-semibold text-[#a16207] mt-1">
                        {t.patientPortalTitle}
                      </p>
                    </div>

                    <div className="p-4 rounded-sm bg-white border border-slate-200 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#002F56] truncate">
                          {currentUser.email}
                        </div>
                        <div className="text-xs text-[#a16207] font-medium mt-0.5">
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
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-3.5 rounded-sm bg-white border border-[#002F56]/25 text-xs space-y-1"
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-[#002F56]">
                          <Building2 className="w-4 h-4 text-[#a16207]" />
                          <span>{wholesaleStatus.businessName}</span>
                        </div>
                        <div className="text-[#475569]">
                          {copy.statusWord}:{' '}
                          <strong className="text-[#002F56]">
                            {localizePartnerStatus(wholesaleStatus.status, language)}
                          </strong>
                          {wholesaleStatus.customDiscountPercent > 0 &&
                            ` · ${copy.discountWord}: ${wholesaleStatus.customDiscountPercent}%`}
                        </div>
                      </motion.div>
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

                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#002F56] flex items-center gap-1.5">
                        <ShoppingBag className="w-3.5 h-3.5 text-[#a16207]" />
                        <span>{copy.orderHistory}</span>
                      </h4>
                      {orders.length === 0 ? (
                        <p className="text-xs text-[#475569] py-2">{copy.noOrders}</p>
                      ) : (
                        <div className="divide-y divide-slate-200 border border-slate-200 bg-white rounded-sm max-h-48 overflow-y-auto">
                          {orders.map((ord, idx) => (
                            <motion.div
                              key={ord.id}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: idx * 0.04 }}
                              className="p-3 flex items-center justify-between text-xs"
                            >
                              <div>
                                <div className="font-mono-num font-bold text-[#002F56]">
                                  {ord.referenceNumber}
                                </div>
                                <div className="text-[#475569]">
                                  {ord.createdAt.slice(0, 10)} ·{' '}
                                  {localizeOrderStatus(ord.status, language)}
                                </div>
                              </div>
                              <div className="font-mono-num font-semibold text-[#a16207]">
                                {ord.totalAmountRwf > 0
                                  ? formatMoney(ord.totalAmountRwf, currency)
                                  : TRANSLATIONS[language].quoteOrderNote}
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      )}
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
            <div className="hidden md:block relative overflow-hidden bg-[#002F56]">
              <motion.img
                src="/assets/generated/ishangi-auth-lifestyle.jpg"
                alt="ISHANGI family healthcare and media"
                initial={{ scale: 1.04, opacity: 0.85 }}
                animate={{
                  scale: [1.0, 1.06, 1.0],
                  opacity: 1,
                }}
                transition={{
                  opacity: { duration: 0.55, ease: 'easeOut' },
                  scale: { duration: 18, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="w-full h-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#002F56]/35 via-transparent to-transparent" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
