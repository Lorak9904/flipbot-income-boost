import { useState, useEffect, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { SaveButton, ManageButton, DeleteButton, ChangePasswordButton } from '@/components/ui/button-presets';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/contexts/AuthContext';
import FacebookLoginButton from '@/components/FacebookLoginButton';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, Save, Store, Trash2, AlertTriangle, MapPin } from 'lucide-react';
import { SEOHead } from '@/components/SEOHead';
import { getCurrentLanguage, getLocalizedPathForCurrentLanguage, getTranslations } from '@/components/language-utils';
import { settingsTranslations } from './settings-translations';
import { CreditsBalanceCard } from '@/components/credits/CreditsBalanceCard';
import { TransactionHistoryModal } from '@/components/credits/TransactionHistoryModal';
import { PlanManagementDialog } from '@/components/credits/PlanManagementDialog';
import { AnimatedGradientBackground } from '@/components/AnimatedGradientBackground';
import { FirstListingGuideCard } from '@/components/onboarding/FirstListingGuideCard';

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 1) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.15 * i, duration: 0.6, ease: 'easeOut' },
  }),
};

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const SettingsPage = () => {
  const { user, logout, updateUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const t = getTranslations(settingsTranslations);

  const [displayName, setDisplayName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newsletter, setNewsletter] = useState(false);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [showTransactionHistory, setShowTransactionHistory] = useState(false);
  const [showPlanManagement, setShowPlanManagement] = useState(false);
  
  // Address fields
  const [addressCity, setAddressCity] = useState('');
  const [addressPostalCode, setAddressPostalCode] = useState('');
  const [addressCountry, setAddressCountry] = useState('');
  const [addressStreet, setAddressStreet] = useState('');
  const [loadingProfile, setLoadingProfile] = useState(true);

  // Load user profile with address on mount
  useEffect(() => {
    const loadProfile = async () => {
      try {
        const token = localStorage.getItem('flipit_token');
        if (!token) return;

        const response = await fetch('/api/user/profile/', {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          setDisplayName(data.name || '');
          setEmail(data.email || '');
          setAddressCity(data.address_city || '');
          setAddressPostalCode(data.address_postal_code || '');
          setAddressCountry(data.address_country || '');
          setAddressStreet(data.address_street || '');
          setNewsletter(Boolean(data.newsletter_opt_in));
        }
      } catch (e) {
        console.error('Failed to load profile:', e);
      } finally {
        setLoadingProfile(false);
      }
    };

    loadProfile();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('flipit_token');
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await fetch('/api/user/profile/', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: displayName,
          email: email,
          address_city: addressCity,
          address_postal_code: addressPostalCode,
          address_country: addressCountry,
          address_street: addressStreet,
          newsletter_opt_in: newsletter,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || 'Failed to update profile');
      }

      const updatedProfile = await response.json();
      updateUser({
        name: updatedProfile.name,
        email: updatedProfile.email,
        language: updatedProfile.language,
      });

      toast({ 
        title: t.toastSettingsSavedTitle, 
        description: t.toastSettingsSavedDescription 
      });
    } catch (e: unknown) {
      toast({ 
        title: t.toastErrorTitle, 
        description: getErrorMessage(e, 'Failed to save settings'),
        variant: 'destructive' 
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!currentPassword || !newPassword || !confirmPassword) {
      toast({
        title: t.toastMissingFieldsTitle,
        description: t.toastMissingFieldsDescription,
        variant: 'destructive',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: t.toastPasswordsNoMatchTitle,
        description: t.toastPasswordsNoMatchDescription,
        variant: 'destructive',
      });
      return;
    }

    if (newPassword.length < 8) {
      toast({
        title: t.toastPasswordTooShortTitle,
        description: t.toastPasswordTooShortDescription,
        variant: 'destructive',
      });
      return;
    }

    setChangingPassword(true);
    try {
      const token = localStorage.getItem('flipit_token');
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await fetch('/api/user/change-password/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || 'Failed to change password');
      }

      toast({
        title: t.toastPasswordChangedTitle,
        description: t.toastPasswordChangedDescription,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (e: unknown) {
      toast({
        title: t.toastErrorTitle,
        description: getErrorMessage(e, 'Failed to change password'),
        variant: 'destructive',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      const token = localStorage.getItem('flipit_token');
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await fetch('/api/user/delete-account/', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to delete account');
      }

      toast({
        title: t.toastAccountDeletedTitle,
        description: t.toastAccountDeletedDescription,
      });

      // Logout and redirect
      logout();
      navigate(getLocalizedPathForCurrentLanguage('/'));
    } catch (e: unknown) {
      toast({
        title: t.toastErrorTitle,
        description: getErrorMessage(e, 'Failed to delete account'),
        variant: 'destructive',
      });
      setDeletingAccount(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden text-white">
      <SEOHead
        title={t.pageTitle}
        description={t.pageDescription}
        language={getCurrentLanguage()}
        robots="noindex, nofollow"
      />
      <AnimatedGradientBackground />

      <section className="relative py-28 text-center">
        <div className="container mx-auto px-4">
          <motion.h1 initial="hidden" animate="visible" variants={fadeUp} className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-4">
            {t.pageTitle.split(' ')[0]} <span className="text-cyan-400">{t.pageTitle.split(' ')[1]}</span>
          </motion.h1>
          <motion.p custom={2} initial="hidden" animate="visible" variants={fadeUp} className="mx-auto mt-4 max-w-xl text-neutral-300">
            {t.pageDescription}
          </motion.p>
        </div>
      </section>

      <section className="relative pb-32">
        <div className="container mx-auto max-w-3xl px-4">
          {/* Profile */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mb-12 rounded-2xl bg-neutral-900/50 p-8 backdrop-blur-sm ring-1 ring-cyan-400/20">
            <h2 className="mb-6 text-xl font-semibold">{t.profileTitle}</h2>
            <div className="space-y-6 md:grid md:grid-cols-2 md:gap-6 md:space-y-0">
              <div className="space-y-2">
                <Label htmlFor="name">{t.displayNameLabel}</Label>
                <Input id="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="bg-neutral-800" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t.emailLabel}</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-neutral-800" />
              </div>
            </div>
          </motion.div>

          {/* Default Address */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mb-12 rounded-2xl bg-neutral-900/50 p-8 backdrop-blur-sm ring-1 ring-cyan-400/20">
            <h2 className="mb-4 text-xl font-semibold flex items-center gap-2">
              <MapPin className="h-5 w-5 text-cyan-400" />
              {t.addressTitle}
            </h2>
            <p className="text-neutral-300 text-sm mb-6">{t.addressDescription}</p>
            <div className="space-y-6 md:grid md:grid-cols-2 md:gap-6 md:space-y-0">
              <div className="space-y-2">
                <Label htmlFor="addressCity">{t.addressCityLabel}</Label>
                <Input 
                  id="addressCity" 
                  value={addressCity} 
                  onChange={(e) => setAddressCity(e.target.value)} 
                  placeholder={t.addressCityPlaceholder}
                  className="bg-neutral-800" 
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="addressPostalCode">{t.addressPostalCodeLabel}</Label>
                <Input 
                  id="addressPostalCode" 
                  value={addressPostalCode} 
                  onChange={(e) => setAddressPostalCode(e.target.value)} 
                  placeholder={t.addressPostalCodePlaceholder}
                  className="bg-neutral-800" 
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="addressCountry">{t.addressCountryLabel}</Label>
                <Input 
                  id="addressCountry" 
                  value={addressCountry} 
                  onChange={(e) => setAddressCountry(e.target.value)} 
                  placeholder={t.addressCountryPlaceholder}
                  className="bg-neutral-800" 
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="addressStreet">{t.addressStreetLabel}</Label>
                <Input 
                  id="addressStreet" 
                  value={addressStreet} 
                  onChange={(e) => setAddressStreet(e.target.value)} 
                  placeholder={t.addressStreetPlaceholder}
                  className="bg-neutral-800" 
                />
              </div>
            </div>
          </motion.div>

          <FacebookLoginButton mode="link" />
          {/* Password Change */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mb-12 rounded-2xl bg-neutral-900/50 p-8 backdrop-blur-sm ring-1 ring-cyan-400/20">
            <h2 className="mb-6 text-xl font-semibold flex items-center gap-2">
              <Lock className="h-5 w-5 text-cyan-400" />
              {t.passwordTitle}
            </h2>
            <form className="space-y-6" onSubmit={handlePasswordChange} noValidate>
              <div className="space-y-2">
                <Label htmlFor="currentPassword">{t.currentPasswordLabel}</Label>
                <Input 
                  id="currentPassword" 
                  name="current-password"
                  type="password" 
                  autoComplete="current-password"
                  required
                  placeholder={t.currentPasswordPlaceholder} 
                  value={currentPassword} 
                  onChange={(e) => setCurrentPassword(e.target.value)} 
                  className="bg-neutral-800" 
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="newPassword">{t.newPasswordLabel}</Label>
                <Input 
                  id="newPassword" 
                  name="new-password"
                  type="password" 
                  autoComplete="new-password"
                  minLength={8}
                  required
                  placeholder={t.newPasswordPlaceholder} 
                  value={newPassword} 
                  onChange={(e) => setNewPassword(e.target.value)} 
                  className="bg-neutral-800" 
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">{t.confirmPasswordLabel}</Label>
                <Input 
                  id="confirmPassword" 
                  name="confirm-password"
                  type="password" 
                  autoComplete="new-password"
                  minLength={8}
                  required
                  placeholder={t.confirmPasswordPlaceholder} 
                  value={confirmPassword} 
                  onChange={(e) => setConfirmPassword(e.target.value)} 
                  className="bg-neutral-800" 
                />
              </div>
              <ChangePasswordButton 
                type="submit"
                disabled={changingPassword || !currentPassword || !newPassword || !confirmPassword}
              >
                {changingPassword ? t.changingPasswordButton : t.changePasswordButton}
              </ChangePasswordButton>
            </form>
          </motion.div>

          {/* Marketplace Connections - Simplified (Task 3) */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mb-12 rounded-2xl bg-neutral-900/50 p-8 backdrop-blur-sm ring-1 ring-cyan-400/20">
            <h2 className="mb-4 text-xl font-semibold">{t.marketplacesTitle}</h2>
            <p className="text-neutral-300 text-sm mb-4">
              {t.marketplacesDescription}
            </p>
            <ManageButton
              onClick={() => navigate(getLocalizedPathForCurrentLanguage('/connect-accounts'))}
            >
              {t.manageMarketplaces}
            </ManageButton>
          </motion.div>

          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mb-12">
            <FirstListingGuideCard source="settings" />
          </motion.div>

          {/* Subscription & Credits - NEW SECTION */}
          <motion.div 
            initial="hidden" 
            whileInView="visible" 
            viewport={{ once: true }} 
            variants={fadeUp} 
            className="mb-12"
          >
            <CreditsBalanceCard
              onManagePlan={() => setShowPlanManagement(true)}
              onViewHistory={() => setShowTransactionHistory(true)}
            />
          </motion.div>

          {/* Notifications */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mb-16 rounded-2xl bg-neutral-900/50 p-8 backdrop-blur-sm ring-1 ring-cyan-400/20">
            <h2 className="mb-6 text-xl font-semibold">{t.notificationsTitle}</h2>
            <div className="flex items-center justify-between">
              <Label htmlFor="newsletterOptIn" className="text-neutral-200">
                {t.productUpdates}
              </Label>
              <Switch
                id="newsletterOptIn"
                aria-label={t.productUpdates}
                checked={newsletter}
                disabled={loadingProfile || saving}
                onCheckedChange={setNewsletter}
              />
            </div>
          </motion.div>

          <div className="text-center mb-12">
            <SaveButton onClick={handleSave} disabled={saving}>
              {saving ? t.savingButton : t.saveButton}
            </SaveButton>
          </div>

          {/* Danger Zone */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="rounded-2xl bg-red-950/20 p-8 backdrop-blur-sm ring-1 ring-red-500/30">
            <h2 className="mb-6 text-xl font-semibold flex items-center gap-2 text-red-400">
              <AlertTriangle className="h-5 w-5" />
              {t.dangerZoneTitle}
            </h2>
            <div className="space-y-4">
              <p className="text-neutral-300 text-sm">
                {t.dangerZoneDescription}
              </p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <DeleteButton>
                    {t.deleteAccountButton}
                  </DeleteButton>
                </AlertDialogTrigger>
                <AlertDialogContent className="bg-neutral-900 border-red-500/30">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-red-400 flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5" />
                      {t.deleteDialogTitle}
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-neutral-300">
                      {t.deleteDialogDescription}
                      <ul className="list-disc list-inside mt-2 space-y-1">
                        <li>{t.deleteDialogListItem1}</li>
                        <li>{t.deleteDialogListItem2}</li>
                        <li>{t.deleteDialogListItem3}</li>
                        <li>{t.deleteDialogListItem4}</li>
                      </ul>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="bg-neutral-800 hover:bg-neutral-700">
                      {t.deleteDialogCancel}
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteAccount}
                      disabled={deletingAccount}
                      className="bg-red-600 hover:bg-red-700"
                    >
                      {deletingAccount ? t.deletingDialogConfirm : t.deleteDialogConfirm}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </motion.div>
        </div>
      </section>
      
      {/* Modals */}
      <TransactionHistoryModal
        open={showTransactionHistory}
        onOpenChange={setShowTransactionHistory}
      />
      <PlanManagementDialog
        open={showPlanManagement}
        onOpenChange={setShowPlanManagement}
      />
    </div>
  );
};

export default SettingsPage;
