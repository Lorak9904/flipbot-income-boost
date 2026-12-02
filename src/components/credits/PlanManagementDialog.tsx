/**
 * PlanManagementDialog Component
 * Plan comparison and upgrade/downgrade with Stripe integration
 */
import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { PlanBadge } from './PlanBadge';
import { HeroCTA, SecondaryAction } from '@/components/ui/button-presets';
import { getCurrentLanguage, getTranslations } from '@/components/language-utils';
import { creditsTranslations } from './credits-translations';
import { pricingTranslations } from '@/pages/pricing-translations';
import { useCredits } from '@/hooks/useCredits';
import { useToast } from '@/hooks/use-toast';
import { createBillingPortalSession, createCheckoutSession, createImageAddonCheckoutSession } from '@/lib/api/billing';
import { normalizePlan } from '@/lib/api/credits';
import { CurrencySelector } from '@/components/pricing/CurrencySelector';
import {
  type BillingCurrency,
  formatPlanPrice,
  getInitialBillingCurrency,
  persistBillingCurrency,
} from '@/lib/billing-pricing';
import { CheckoutDisclosure } from '@/components/billing/CheckoutDisclosure';

interface PlanManagementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface PlanDetails {
  id: 'start' | 'plus' | 'scale' | 'unlimited';
  name: string;
  monthlyPrice: string;
  annualPrice?: string;
  features: string[];
}

export function PlanManagementDialog({ open, onOpenChange }: PlanManagementDialogProps) {
  const t = getTranslations(creditsTranslations);
  const pricingT = getTranslations(pricingTranslations);
  const { data: credits } = useCredits();
  const { toast } = useToast();
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [billingCurrency, setBillingCurrency] = useState<BillingCurrency>(() =>
    getInitialBillingCurrency(getCurrentLanguage())
  );
  const [cycleInitialized, setCycleInitialized] = useState(false);
  const currentPlan = credits ? normalizePlan(credits.effective_plan ?? credits.plan) : null;
  const hasStripeSubscription = Boolean(
    credits?.subscription_status &&
    credits.subscription_status !== 'canceled' &&
    credits.subscription_status !== 'incomplete_expired'
  );
  const currentBillingCycle: 'monthly' | 'annual' | null = credits?.billing_interval === 'year'
    ? 'annual'
    : credits?.billing_interval === 'month'
      ? 'monthly'
      : null;
  const inferredCurrentBillingCycle: 'monthly' | 'annual' | null = currentBillingCycle
    ?? (currentPlan && currentPlan !== 'start' ? 'monthly' : null);
  
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    action: 'upgrade' | 'downgrade' | 'cancel';
    targetPlan?: 'start' | 'plus' | 'scale' | 'unlimited';
  }>({ open: false, action: 'upgrade' });
  
  const [processing, setProcessing] = useState(false);

  const getErrorMessage = (error: unknown): string => {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return t.tryAgain;
  };

  const handleCurrencyChange = (currency: BillingCurrency) => {
    setBillingCurrency(currency);
    persistBillingCurrency(currency);
  };
  
  const plans: PlanDetails[] = [
    {
      id: 'start',
      name: t.planStarter,
      monthlyPrice: t.free,
      features: [
        pricingT.starterFeature1,
        pricingT.starterFeature2,
        pricingT.starterFeature3,
        pricingT.starterFeature4,
        pricingT.starterFeature5,
      ],
    },
    {
      id: 'plus',
      name: t.planPro,
      monthlyPrice: formatPlanPrice('plus', billingCurrency, 'monthly'),
      annualPrice: formatPlanPrice('plus', billingCurrency, 'annual'),
      features: [
        pricingT.proFeature1,
        pricingT.proFeature2,
        pricingT.proFeature3,
        pricingT.proFeature4,
        pricingT.proFeature5,
        pricingT.proFeature6,
        pricingT.proFeature7,
        pricingT.proFeature8,
        pricingT.proFeature9,
      ],
    },
    {
      id: 'scale',
      name: t.planBusiness,
      monthlyPrice: formatPlanPrice('scale', billingCurrency, 'monthly'),
      annualPrice: formatPlanPrice('scale', billingCurrency, 'annual'),
      features: [
        pricingT.businessFeature1,
        pricingT.businessFeature2,
        pricingT.businessFeature3,
        pricingT.businessFeature4,
        pricingT.businessFeature5,
        pricingT.businessFeature6,
        pricingT.businessFeature7,
        pricingT.businessFeature8,
        pricingT.businessFeature9,
      ],
    },
    {
      id: 'unlimited',
      name: t.planUnlimited,
      monthlyPrice: formatPlanPrice('unlimited', billingCurrency, 'monthly'),
      annualPrice: formatPlanPrice('unlimited', billingCurrency, 'annual'),
      features: [
        pricingT.unlimitedFeature1,
        pricingT.unlimitedFeature2,
        pricingT.unlimitedFeature3,
        pricingT.unlimitedFeature4,
        pricingT.unlimitedFeature5,
        pricingT.unlimitedFeature6,
        pricingT.unlimitedFeature7,
        pricingT.unlimitedFeature8,
        pricingT.unlimitedFeature9,
      ],
    },
  ];

  const getDisplayedPrice = (plan: PlanDetails): string => {
    if (plan.id === 'start') {
      return plan.monthlyPrice;
    }
    return billingCycle === 'annual' && plan.annualPrice ? plan.annualPrice : plan.monthlyPrice;
  };

  useEffect(() => {
    if (!cycleInitialized && currentBillingCycle) {
      setBillingCycle(currentBillingCycle);
      setCycleInitialized(true);
    }
  }, [cycleInitialized, currentBillingCycle]);

  const openBillingPortal = async () => {
    setProcessing(true);
    try {
      const portalUrl = await createBillingPortalSession();
      window.location.href = portalUrl;
    } catch (error: unknown) {
      toast({
        title: t.errorUpgrade,
        description: getErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };
  
  const handlePlanAction = async (targetPlan: 'start' | 'plus' | 'scale' | 'unlimited') => {
    if (!credits || !currentPlan) return;

    if (hasStripeSubscription) {
      await openBillingPortal();
      return;
    }

    const samePlanCycleSwitch =
      targetPlan === currentPlan &&
      targetPlan !== 'start' &&
      inferredCurrentBillingCycle !== null &&
      inferredCurrentBillingCycle !== billingCycle;
    if (samePlanCycleSwitch) {
      setConfirmDialog({
        open: true,
        action: billingCycle === 'annual' ? 'upgrade' : 'downgrade',
        targetPlan,
      });
      return;
    }
    
    // Open confirmation dialog
    const action = getPlanChangeAction(currentPlan, targetPlan);
    if (!action) return;
    
    setConfirmDialog({ open: true, action, targetPlan });
  };
  
  const confirmPlanChange = async () => {
    setProcessing(true);
    setConfirmDialog({ ...confirmDialog, open: false });
    
    try {
      const targetPlanDetails = plans.find(p => p.id === confirmDialog.targetPlan);
      
      if (confirmDialog.action === 'upgrade' && targetPlanDetails?.id && targetPlanDetails.id !== 'start') {
        toast({
          title: t.redirectingToCheckout,
          description: `Upgrading to ${targetPlanDetails.name}...`,
        });
        
        const checkoutPlan = targetPlanDetails.id as 'plus' | 'scale' | 'unlimited';
        const checkoutUrl = await createCheckoutSession(checkoutPlan, billingCycle, billingCurrency);
        window.location.href = checkoutUrl;
        return;
      }
      
      await openBillingPortal();
    } catch (error: unknown) {
      toast({
        title: t.errorUpgrade,
        description: getErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const purchaseImageAddon = async (pack: 'image_50' | 'image_100') => {
    setProcessing(true);
    try {
      toast({
        title: t.redirectingToCheckout,
        description: t.buyAddonCredits || 'Redirecting to image add-on checkout...',
      });
      const checkoutUrl = await createImageAddonCheckoutSession(pack, billingCurrency);
      window.location.href = checkoutUrl;
    } catch (error: unknown) {
      toast({
        title: t.errorUpgrade,
        description: getErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };
  
  const getPlanChangeAction = (
    currentPlan: string,
    targetPlan: string
  ): 'upgrade' | 'downgrade' | null => {
    const planOrder = { start: 1, plus: 2, scale: 3, unlimited: 4 };
    const current = planOrder[currentPlan as keyof typeof planOrder];
    const target = planOrder[targetPlan as keyof typeof planOrder];
    if (!current || !target) return null;
    
    if (current === target) return null;
    return target > current ? 'upgrade' : 'downgrade';
  };
  
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[calc(100dvh-1rem)] w-[calc(100%-2rem)] max-w-5xl overflow-y-auto rounded-lg border-border bg-card max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:translate-y-0 max-sm:rounded-b-none">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-clay" />
              {t.planManagement}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {currentPlan && (
                <>
                  {t.currentPlan}: <PlanBadge plan={currentPlan} size="sm" />
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2 flex flex-wrap items-end justify-center gap-5">
            <div className="flex flex-col items-center gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t.billingLabel || 'Billing'}
              </p>
              <div className="inline-flex rounded-lg border border-control bg-background p-1">
                <Button
                  type="button"
                  size="sm"
                  variant={billingCycle === 'monthly' ? 'default' : 'ghost'}
                  className={billingCycle === 'monthly' ? 'bg-primary hover:bg-primary/90 text-primary-foreground' : 'text-foreground'}
                  onClick={() => setBillingCycle('monthly')}
                >
                  {t.billingMonthly || 'Monthly'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={billingCycle === 'annual' ? 'default' : 'ghost'}
                  className={billingCycle === 'annual' ? 'bg-primary hover:bg-primary/90 text-primary-foreground' : 'text-foreground'}
                  onClick={() => setBillingCycle('annual')}
                >
                  {t.billingAnnual || 'Annual'}
                </Button>
              </div>
            </div>
            <CurrencySelector
              currency={billingCurrency}
              onChange={handleCurrencyChange}
              label={t.currencyLabel || 'Currency'}
            />
          </div>

          {hasStripeSubscription && (
            <div className="mt-4 rounded-lg border border-border bg-background p-4">
              <p className="text-sm text-foreground">
                {t.portalManagedNotice || 'Your subscription is active. Plan and billing cycle changes are managed in Stripe Billing Portal.'}
              </p>
              <Button
                type="button"
                className="mt-3 bg-primary text-primary-foreground hover:bg-primary/90"
                disabled={processing}
                onClick={openBillingPortal}
              >
                {processing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t.openBillingPortal || 'Open Stripe Billing Portal'}
              </Button>
            </div>
          )}
          
          {/* Plans comparison table */}
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-6 mt-6">
            {plans.map((plan) => {
              const isCurrentPlan = currentPlan === plan.id;
              const isCurrentCycle =
                !hasStripeSubscription ||
                !inferredCurrentBillingCycle ||
                billingCycle === inferredCurrentBillingCycle;
              const isCurrent = isCurrentPlan && isCurrentCycle;
              const showMostPopular = plan.id === 'plus' && currentPlan === 'start';
              const action = currentPlan ? getPlanChangeAction(currentPlan, plan.id) : null;
              const displayedPrice = getDisplayedPrice(plan);
              const isPortalManaged = hasStripeSubscription;
              const samePlanCycleSwitch =
                !hasStripeSubscription &&
                isCurrentPlan &&
                plan.id !== 'start' &&
                inferredCurrentBillingCycle !== null &&
                billingCycle !== inferredCurrentBillingCycle;
              
              return (
                <div
                  key={plan.id}
                  className={`
                    relative rounded-xl p-6 border-2 transition-all
                    ${isCurrent 
                      ? 'border-clay bg-background'
                      : 'border-control bg-input hover:border-control'
                    }
                  `}
                >
                  {/* Featured badge for Plus */}
                  {showMostPopular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge className="bg-primary text-primary-foreground">
                        {t.mostPopular}
                      </Badge>
                    </div>
                  )}
                  
                  {/* Current plan badge */}
                  {isCurrent && (
                    <div className="absolute -top-3 right-4">
                      <Badge className="bg-primary text-primary-foreground">
                        {hasStripeSubscription && currentBillingCycle
                          ? `${t.currentlyActive} (${currentBillingCycle === 'annual' ? (t.billingAnnual || 'Annual') : (t.billingMonthly || 'Monthly')})`
                          : t.currentlyActive}
                      </Badge>
                    </div>
                  )}
                  
                  {/* Plan header */}
                  <div className="text-center mb-6">
                    <h3 className="text-2xl font-bold text-foreground mb-2">{plan.name}</h3>
                    <div className="text-3xl font-bold text-clay mb-1">{displayedPrice}</div>
                    {plan.id !== 'start' && (
                      <p className="text-xs text-muted-foreground">
                        {billingCycle === 'monthly' ? t.perMonth : (t.perYear || 'per year')}
                      </p>
                    )}
                  </div>
                  
                  {/* Features list */}
                  <ul className="space-y-3 mb-6 border-t border-control pt-6">
                    {plan.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-sm">
                        <Check className="h-4 w-4 text-clay mt-0.5 flex-shrink-0" />
                        <span className="text-foreground">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  
                  {/* Action button */}
                  <Button
                    className={`
                      w-full
                      ${isCurrent
                        ? 'bg-muted text-muted-foreground cursor-default'
                        : isPortalManaged
                          ? 'bg-muted text-foreground hover:bg-border'
                          : action === 'upgrade'
                          ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                          : 'bg-muted text-foreground hover:bg-border'
                      }
                    `}
                    disabled={isCurrent || processing}
                    onClick={() => handlePlanAction(plan.id)}
                  >
                    {processing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isCurrent 
                      ? t.currentlyActive
                      : isPortalManaged
                        ? (t.managedInStripe || 'Managed in Stripe')
                        : samePlanCycleSwitch
                          ? (billingCycle === 'annual' ? t.upgrade : t.downgrade)
                        : action === 'upgrade'
                        ? t.upgrade
                        : t.downgrade
                    }
                  </Button>
                </div>
              );
            })}
          </div>

          {currentPlan === 'unlimited' && (
            <div className="mt-6 p-4 bg-confirmed-surface border border-confirmed/25 rounded-lg">
              <p className="text-sm text-foreground mb-3">
                {t.buyAddonCredits || 'Buy add-on image credits'}
              </p>
              <CheckoutDisclosure variant="one-time" />
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  className="border-confirmed/35 text-confirmed hover:bg-confirmed-surface"
                  disabled={processing}
                  onClick={() => purchaseImageAddon('image_50')}
                >
                  {t.addonPack50 || 'Buy +50 credits'}
                </Button>
                <Button
                  variant="outline"
                  className="border-confirmed/35 text-confirmed hover:bg-confirmed-surface"
                  disabled={processing}
                  onClick={() => purchaseImageAddon('image_100')}
                >
                  {t.addonPack100 || 'Buy +100 credits'}
                </Button>
              </div>
            </div>
          )}
          
          {/* Additional info */}
          <div className="mt-6 p-4 bg-background border border-border rounded-lg">
            <p className="text-sm text-foreground">
              <strong>{t.securePaymentsTitle}</strong> — {t.securePaymentsDescription}
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              {t.needHelp}
            </p>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Confirmation dialog */}
      <AlertDialog open={confirmDialog.open} onOpenChange={(open) => setConfirmDialog({ ...confirmDialog, open })}>
        <AlertDialogContent className="max-h-[calc(100dvh-1rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-lg border-border bg-card max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:translate-y-0 max-sm:rounded-b-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">
              {confirmDialog.action === 'upgrade'
                ? t.confirmUpgrade.replace('{plan}', plans.find(p => p.id === confirmDialog.targetPlan)?.name || '')
                : t.confirmDowngrade.replace('{plan}', plans.find(p => p.id === confirmDialog.targetPlan)?.name || '')
              }
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              {confirmDialog.action === 'upgrade'
                ? t.confirmUpgradeMessage
                    .replace('{allowance}', plans.find(p => p.id === confirmDialog.targetPlan)?.features[0] || '')
                : t.confirmDowngradeMessage
              }
            </AlertDialogDescription>
            {confirmDialog.action === 'upgrade' && confirmDialog.targetPlan && (
              <CheckoutDisclosure
                variant="subscription"
                price={getDisplayedPrice(plans.find(p => p.id === confirmDialog.targetPlan) || plans[0])}
                period={billingCycle === 'monthly' ? t.perMonth : (t.perYear || 'per year')}
              />
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <SecondaryAction className="min-h-[44px] px-6 py-2 sm:w-auto">
                {t.cancel}
              </SecondaryAction>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <HeroCTA
                onClick={confirmPlanChange}
                className="min-h-[44px] px-6 py-2 sm:w-auto"
              >
                {t.confirm}
              </HeroCTA>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
