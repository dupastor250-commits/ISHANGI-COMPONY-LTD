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
    registerHeading: 'Create Customer Account',
    signOut: 'Sign Out',
    statusWord: 'Status',
    discountWord: 'Discount',
    openAdmin: 'Open Admin Portal',
    orderHistory: 'Your Order History',
    noOrders: 'No orders linked to this email yet.',
    signInTab: 'Sign In',
    registerTab: 'Create Account',
    fullNameLabel: 'Full Name *',
    phoneLabel: 'Phone',
    accountTypeLabel: 'Account Type',
    customerOpt: 'Retail Customer',
    wholesaleOpt: 'Wholesale / Pharmacy Partner',
    emailLabel: 'Email *',
    passwordLabel: 'Password (min 8 chars) *',
    signInBtn: 'Sign In',
    registerBtn: 'Register',
    staffLink: 'Staff & Doctor Admin Portal Login →',
  },
  fr: {
    signInHeading: 'Connexion à Votre Compte',
    registerHeading: 'Créer un Compte Client',
    signOut: 'Déconnexion',
    statusWord: 'Statut',
    discountWord: 'Remise',
    openAdmin: 'Ouvrir le Portail Admin',
    orderHistory: 'Historique de Vos Commandes',
    noOrders: 'Aucune commande associée à ce courriel.',
    signInTab: 'Connexion',
    registerTab: 'Créer un Compte',
    fullNameLabel: 'Nom Complet *',
    phoneLabel: 'Téléphone',
    accountTypeLabel: 'Type de Compte',
    customerOpt: 'Client Particulier',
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
  onClose,
  language,
  currency,
  currentUser,
  onUserChange,
  onOpenAdminPortal,
}: AccountModalProps) {
  const t = TRANSLATIONS[language];
  const copy = COPY[language];
  const [mode, setMode] = useState<'login' | 'register'>('login');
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl border border-[#DCE6DF] max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E6EDE8] pb-3">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-[#14532D]" />
            <h3 className="text-lg font-semibold text-[#112419]">
              {currentUser
                ? currentUser.name
                : mode === 'login'
                ? copy.signInHeading
                : copy.registerHeading}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#F3F6F4]"
            aria-label={t.closeLabel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {currentUser ? (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-[#F6F9F7] border border-[#DCE6DF] flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-[#112419]">{currentUser.email}</div>
                <div className="text-xs text-[#0284C7] font-medium mt-0.5">
                  {localizeAdminRole(currentUser.role, language)}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD8CE] bg-white text-xs font-semibold text-[#991B1B]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{copy.signOut}</span>
              </button>
            </div>

            {wholesaleStatus && (
              <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-[#1D4ED8]">
                  <Building2 className="w-4 h-4" />
                  <span>{wholesaleStatus.businessName}</span>
                </div>
                <div className="text-[#1E3A8A]">
                  {copy.statusWord}:{' '}
                  <strong>{localizePartnerStatus(wholesaleStatus.status, language)}</strong>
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
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22]"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{copy.openAdmin}</span>
              </button>
            )}

            <div>
              <h4 className="text-sm font-semibold text-[#112419] mb-2 flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-[#14532D]" />
                <span>{copy.orderHistory}</span>
              </h4>
              {orders.length === 0 ? (
                <p className="text-xs text-[#4C6255] py-3">{copy.noOrders}</p>
              ) : (
                <div className="divide-y divide-[#E6EDE8] border border-[#DCE6DF] rounded-lg">
                  {orders.map((ord) => (
                    <div key={ord.id} className="p-3 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-mono-num font-bold text-[#14532D]">{ord.referenceNumber}</div>
                        <div className="text-[#4C6255]">
                          {ord.createdAt.slice(0, 10)} · {localizeOrderStatus(ord.status, language)}
                        </div>
                      </div>
                      <div className="font-mono-num font-semibold text-[#112419]">
                        {formatMoney(ord.totalAmountRwf, currency)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex rounded-lg bg-[#F3F6F4] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`flex-1 py-2 rounded-md transition-colors ${
                  mode === 'login' ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#4C6255]'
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
                className={`flex-1 py-2 rounded-md transition-colors ${
                  mode === 'register' ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#4C6255]'
                }`}
              >
                {copy.registerTab}
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#4C6255] mb-1">
                    {copy.fullNameLabel}
                  </label>
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">
                      {copy.phoneLabel}
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+250 78..."
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">
                      {copy.accountTypeLabel}
                    </label>
                    <select
                      value={accountType}
                      onChange={(e) => setAccountType(e.target.value as any)}
                      className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
                    >
                      <option value="Customer">{copy.customerOpt}</option>
                      <option value="Wholesale Customer">{copy.wholesaleOpt}</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-[#4C6255] mb-1">{copy.emailLabel}</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4C6255] mb-1">{copy.passwordLabel}</label>
              <input
                required
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] disabled:opacity-50"
            >
              {busy ? '...' : mode === 'login' ? copy.signInBtn : copy.registerBtn}
            </button>

            <div className="pt-3 border-t border-[#E6EDE8] text-center">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdminPortal();
                }}
                className="text-xs font-semibold text-[#0284C7] hover:underline"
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
