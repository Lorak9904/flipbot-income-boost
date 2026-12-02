import { useState, useEffect, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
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
import { Lock, AlertTriangle, MapPin } from 'lucide-react';
import { SEOHead } from '@/components/SEOHead';
import { getCurrentLanguage, getLocalizedPathForCurrentLanguage, getTranslations } from '@/components/language-utils';
import { settingsTranslations } from './settings-translations';
import { CreditsBalanceCard } from '@/components/credits/CreditsBalanceCard';
import { TransactionHistoryModal } from '@/components/credits/TransactionHistoryModal';
import { PlanManagementDialog } from '@/components/credits/PlanManagementDialog';
import { FirstListingGuideCard } from '@/components/onboarding/FirstListingGuideCard';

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

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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
    <div className="min-h-screen bg-background text-foreground">
      <SEOHead
        title={t.pageTitle}
        description={t.pageDescription}
        language={getCurrentLanguage()}
        robots="noindex, nofollow"
      />

      <section className="py-8 sm:py-12">
        <div className="container mx-auto max-w-3xl px-4">
          <h1 className="mb-3 text-[30px] font-bold leading-tight md:text-[38px]">
            {t.pageTitle}
          </h1>
          <p className="max-w-xl text-muted-foreground">
            {t.pageDescription}
          </p>
        </div>
      </section>

      <section className="pb-16">
        <div className="container mx-auto max-w-3xl px-4">
          <form onSubmit={handleSave} noValidate>
            {/* Profile */}
            <div className="mb-5 rounded-lg border border-border bg-card p-5 sm:p-6">
              <h2 className="mb-6 text-xl font-semibold">{t.profileTitle}</h2>
              <div className="space-y-6 md:grid md:grid-cols-2 md:gap-6 md:space-y-0">
                <div className="space-y-2">
                  <Label htmlFor="name">{t.displayNameLabel}</Label>
                  <Input id="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="bg-input" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">{t.emailLabel}</Label>
                  <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-input" />
                </div>
              </div>
              <FacebookLoginButton mode="link" />
            </div>

            {/* Default Address */}
            <div className="mb-5 rounded-lg border border-border bg-card p-5 sm:p-6">
              <h2 className="mb-4 text-xl font-semibold flex items-center gap-2">
                <MapPin className="h-5 w-5 text-clay" />
                {t.addressTitle}
              </h2>
              <p className="text-muted-foreground text-sm mb-6">{t.addressDescription}</p>
              <div className="space-y-6 md:grid md:grid-cols-2 md:gap-6 md:space-y-0">
                <div className="space-y-2">
                  <Label htmlFor="addressCity">{t.addressCityLabel}</Label>
                  <Input
                    id="addressCity"
                    value={addressCity}
                    onChange={(e) => setAddressCity(e.target.value)}
                    placeholder={t.addressCityPlaceholder}
                    className="bg-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addressPostalCode">{t.addressPostalCodeLabel}</Label>
                  <Input
                    id="addressPostalCode"
                    value={addressPostalCode}
                    onChange={(e) => setAddressPostalCode(e.target.value)}
                    placeholder={t.addressPostalCodePlaceholder}
                    className="bg-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addressCountry">{t.addressCountryLabel}</Label>
                  <Input
                    id="addressCountry"
                    value={addressCountry}
                    onChange={(e) => setAddressCountry(e.target.value)}
                    placeholder={t.addressCountryPlaceholder}
                    className="bg-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addressStreet">{t.addressStreetLabel}</Label>
                  <Input
                    id="addressStreet"
                    value={addressStreet}
                    onChange={(e) => setAddressStreet(e.target.value)}
                    placeholder={t.addressStreetPlaceholder}
                    className="bg-input"
                  />
                </div>
              </div>
            </div>

            {/* Notifications */}
            <div className="mb-5 rounded-lg border border-border bg-card p-5 sm:p-6">
              <h2 className="mb-6 text-xl font-semibold">{t.notificationsTitle}</h2>
              <div className="flex items-center justify-between">
                <Label htmlFor="newsletterOptIn" className="text-foreground">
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
            </div>

            <div className="mb-6 flex justify-end">
              <Button type="submit" className="min-h-11" disabled={saving || loadingProfile}>
                {saving ? t.savingButton : t.saveButton}
              </Button>
            </div>
          </form>

          {/* Password Change */}
          <div className="mb-5 rounded-lg border border-border bg-card p-5 sm:p-6">
            <h2 className="mb-6 text-xl font-semibold flex items-center gap-2">
              <Lock className="h-5 w-5 text-clay" />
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
                  className="bg-input"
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
                  className="bg-input"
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
                  className="bg-input"
                />
              </div>
              <Button className="min-h-11"
                type="submit"
                disabled={changingPassword || !currentPassword || !newPassword || !confirmPassword}
              >
                {changingPassword ? t.changingPasswordButton : t.changePasswordButton}
              </Button>
            </form>
          </div>

          {/* Marketplace Connections - Simplified (Task 3) */}
          <div className="mb-5 rounded-lg border border-border bg-card p-5 sm:p-6">
            <h2 className="mb-4 text-xl font-semibold">{t.marketplacesTitle}</h2>
            <p className="text-muted-foreground text-sm mb-4">
              {t.marketplacesDescription}
            </p>
            <Button type="button" variant="outline" className="min-h-11"
              onClick={() => navigate(getLocalizedPathForCurrentLanguage('/connect-accounts'))}
            >
              {t.manageMarketplaces}
            </Button>
          </div>

          <div className="mb-5">
            <FirstListingGuideCard source="settings" />
          </div>

          {/* Subscription & Credits - NEW SECTION */}
          <div className="mb-5"
          >
            <CreditsBalanceCard
              onManagePlan={() => setShowPlanManagement(true)}
              onViewHistory={() => setShowTransactionHistory(true)}
            />
          </div>

          {/* Danger Zone */}
          <div className="rounded-lg border border-destructive/25 bg-error-surface p-5 sm:p-6">
            <h2 className="mb-6 text-xl font-semibold flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              {t.dangerZoneTitle}
            </h2>
            <div className="space-y-4">
              <p className="text-muted-foreground text-sm">
                {t.dangerZoneDescription}
              </p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="destructive" className="min-h-11">
                    {t.deleteAccountButton}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="max-h-[calc(100dvh-1rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-lg border-destructive/25 bg-card max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:translate-y-0 max-sm:rounded-b-none">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-destructive flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5" />
                      {t.deleteDialogTitle}
                    </AlertDialogTitle>
                    <AlertDialogDescription asChild>
                      <div className="text-sm text-muted-foreground">
                        <p>{t.deleteDialogDescription}</p>
                        <ul className="list-disc list-inside mt-2 space-y-1">
                          <li>{t.deleteDialogListItem1}</li>
                          <li>{t.deleteDialogListItem2}</li>
                          <li>{t.deleteDialogListItem3}</li>
                          <li>{t.deleteDialogListItem4}</li>
                        </ul>
                      </div>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="border-control bg-input text-foreground hover:bg-muted">
                      {t.deleteDialogCancel}
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteAccount}
                      disabled={deletingAccount}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      {deletingAccount ? t.deletingDialogConfirm : t.deleteDialogConfirm}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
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
