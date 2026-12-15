import { useEffect, useState } from 'react';
import { Building2, LogOut, ShieldCheck, ShoppingBag, User, X } from 'lucide-react';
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
    signInTab: string;
    registerTab: string;
    fullNameLabel: string;
    phoneLabel: string;
    accountTypeLabel: string;
    customerOpt: string;
    wholesaleOpt: string;
    emailLabel: string;
    passwordLabel: string;
    signInBtn: string;
    registerBtn: string;
    staffLink: string;
  }
> = {
  rw: {
    signInHeading: 'Injira muri Konti Yawe',
    registerHeading: 'Fungura Konti Nshya',
    signOut: 'Sohoka',
    statusWord: 'Imiterere',
    discountWord: 'Igabanyirizwa',
    openAdmin: 'Fungura Ibiro by’Ubuyobozi',
    orderHistory: 'Ikomandishi Zawe',
    noOrders: 'Nta komandishi iragaragara kuri iyi imeri.',
    signInTab: 'Kwinjira',
    registerTab: 'Kwiyandikisha',
    fullNameLabel: 'Amazina Yose *',
    phoneLabel: 'Telefoni',
    accountTypeLabel: 'Ubwoko bwa Konti',
    customerOpt: 'Umukiriya ku Giti Cye',
    wholesaleOpt: 'Umuranguzi / Farumasi',
    emailLabel: 'Imeri *',
    passwordLabel: 'Ijambo ry’Ibanga (nibura inyuguti 8) *',
    signInBtn: 'Injira',
    registerBtn: 'Fungura Konti',
    staffLink: 'Kwinjira kw’Abakozi n’Abaganga →',
  },
  en: {
    signInHeading: 'Sign In to Your Account',
    registerHeading: 'Create Patient Account',
    signOut: 'Sign Out',
    statusWord: 'Status',
    discountWord: 'Discount',
    openAdmin: 'Open Admin Portal',
    orderHistory: 'Your Order History',
    noOrders: 'No orders linked to this email yet.',
    signInTab: 'Login',
    registerTab: 'Register',
    fullNameLabel: 'Full Name *',
    phoneLabel: 'Phone',
    accountTypeLabel: 'Account Type',
    customerOpt: 'Patient / Retail Customer',
    wholesaleOpt: 'Wholesale / Pharmacy Partner',
    emailLabel: 'Email *',
    passwordLabel: 'Password (min 8 chars) *',
    signInBtn: 'Sign In',
    registerBtn: 'Register',
    staffLink: 'Staff & Doctor Admin Portal Login →',
  },
  fr: {
    signInHeading: 'Connexion à Votre Compte',
    registerHeading: 'Créer un Compte Patient',
    signOut: 'Déconnexion',
    statusWord: 'Statut',
    discountWord: 'Remise',
    openAdmin: 'Ouvrir le Portail Admin',
    orderHistory: 'Historique de Vos Commandes',
    noOrders: 'Aucune commande associée à ce courriel.',
    signInTab: 'Connexion',
    registerTab: 'Inscription',
    fullNameLabel: 'Nom Complet *',
    phoneLabel: 'Téléphone',
    accountTypeLabel: 'Type de Compte',
    customerOpt: 'Patient / Client Particulier',
    wholesaleOpt: 'Partenaire Grossiste / Pharmacie',
    emailLabel: 'Courriel *',
    passwordLabel: 'Mot de Passe (min. 8 car.) *',
    signInBtn: 'Se Connecter',
    registerBtn: 'S’inscrire',
    staffLink: 'Accès Portail Administration & Médecins →',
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
    if (!open || !currentUser || !getAuthToken()) return;
    api
      .getCustomerOrders()
      .then((res) => {
        setOrders(res.orders || []);
        setWholesaleStatus(res.wholesaleStatus || null);
      })
      .catch(() => {});
  }, [open, currentUser]);

  if (!open) return null;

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
    'w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#001631]/65 backdrop-blur-xs p-4">
      <div className="bg-white text-[#002F56] rounded-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#F1F5F9] border border-slate-200 flex items-center justify-center text-[#A16207]">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[#002F56]">
                {currentUser
                  ? currentUser.name
                  : mode === 'login'
                    ? copy.signInHeading
                    : copy.registerHeading}
              </h3>
              {currentUser && (
                <p className="text-[11px] text-[#A16207] font-medium">{t.patientPortalTitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-[#F1F5F9] text-[#475569] hover:text-[#002F56]"
            aria-label={t.closeLabel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {currentUser ? (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-[#F1F5F9] border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-[#002F56]">{currentUser.email}</div>
                <div className="text-xs text-[#A16207] font-medium mt-0.5">
                  {localizeAdminRole(currentUser.role, language)}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{copy.signOut}</span>
              </button>
            </div>

            {wholesaleStatus && (
              <div className="p-4 rounded-2xl bg-[#F1F5F9] border border-[#002F56]/25 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-[#002F56]">
                  <Building2 className="w-4 h-4 text-[#A16207]" />
                  <span>{wholesaleStatus.businessName}</span>
                </div>
                <div className="text-[#475569]">
                  {copy.statusWord}:{' '}
                  <strong className="text-[#002F56]">{localizePartnerStatus(wholesaleStatus.status, language)}</strong>
                  {wholesaleStatus.customDiscountPercent > 0 &&
                    ` · ${copy.discountWord}: ${wholesaleStatus.customDiscountPercent}%`}
                </div>
              </div>
            )}

            {isStaffRole && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdminPortal();
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{copy.openAdmin}</span>
              </button>
            )}

            <div>
              <h4 className="text-sm font-semibold text-[#002F56] mb-2 flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-[#A16207]" />
                <span>{copy.orderHistory}</span>
              </h4>
              {orders.length === 0 ? (
                <p className="text-xs text-[#475569] py-3">{copy.noOrders}</p>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 bg-[#F8FAFC] rounded-2xl">
                  {orders.map((ord) => (
                    <div key={ord.id} className="p-3.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-mono-num font-bold text-[#002F56]">{ord.referenceNumber}</div>
                        <div className="text-[#475569]">
                          {ord.createdAt.slice(0, 10)} · {localizeOrderStatus(ord.status, language)}
                        </div>
                      </div>
                      <div className="font-mono-num font-semibold text-[#A16207]">
                        {ord.totalAmountRwf > 0
                          ? formatMoney(ord.totalAmountRwf, currency)
                          : TRANSLATIONS[language].quoteOrderNote}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#F1F5F9] p-1.5">
              <img
                src="/assets/aistudio/Ishangi_Company_Rwanda_Corporate_Banner_21aa1439.png"
                alt="Dr. Tugirimana Victor — CEO of ISHANGI COMPANY LTD RWANDA"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/10] object-contain rounded-lg bg-white"
              />
            </div>

            <div className="flex rounded-xl bg-[#F1F5F9] border border-slate-200 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`flex-1 py-2 rounded-lg transition-colors ${
                  mode === 'login' ? 'bg-[#002F56] text-white' : 'text-[#475569] hover:text-[#002F56]'
                }`}
              >
                {copy.signInTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`flex-1 py-2 rounded-lg transition-colors ${
                  mode === 'register' ? 'bg-[#002F56] text-white' : 'text-[#475569] hover:text-[#002F56]'
                }`}
              >
                {copy.registerTab}
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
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
                    <label className="block text-xs font-medium text-[#475569] mb-1">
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
                    <label className="block text-xs font-medium text-[#475569] mb-1">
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
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">{copy.emailLabel}</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">{copy.passwordLabel}</label>
              <input
                required
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputCls}
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-sm font-semibold hover:bg-[#FCD34D] disabled:opacity-50 transition-colors"
            >
              {busy ? '...' : mode === 'login' ? copy.signInBtn : copy.registerBtn}
            </button>

            <div className="pt-3 border-t border-slate-200 text-center">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdminPortal();
                }}
                className="text-xs font-semibold text-[#A16207] hover:text-[#00447B] hover:underline"
              >
                {copy.staffLink}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
