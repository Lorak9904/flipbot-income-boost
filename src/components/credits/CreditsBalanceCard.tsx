/**
 * CreditsBalanceCard Component
 * Main visual display for user's credit balance and subscription info
 */
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ManageButton } from '@/components/ui/button-presets';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, CreditCard, RefreshCw } from 'lucide-react';
import { PlanBadge } from './PlanBadge';
import { getTranslations } from '@/components/language-utils';
import { creditsTranslations } from './credits-translations';
import { useCredits } from '@/hooks/useCredits';
import { normalizePlan } from '@/lib/api/credits';
import { format } from 'date-fns';

interface CreditsBalanceCardProps {
  onManagePlan?: () => void;
  onViewHistory?: () => void;
}

export function CreditsBalanceCard({ onManagePlan, onViewHistory }: CreditsBalanceCardProps) {
  const t = getTranslations(creditsTranslations);
  const { data: credits, isLoading, error } = useCredits();
  
  if (isLoading) {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-32 mt-2" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }
  
  if (error) {
    return (
      <Card className="bg-card border-destructive/30">
        <CardContent className="pt-6">
          <p className="text-destructive text-sm">{t.errorLoading}</p>
        </CardContent>
      </Card>
    );
  }
  
  if (!credits) return null;
  
  const activePlan = normalizePlan(credits.effective_plan ?? credits.plan);
  const includedImageRemaining = credits.image_included_remaining ?? credits.image_remaining;
  const includedImageLimit = credits.image_included_limit ?? credits.image_limit;
  const includedImageUsed = credits.image_included_credits_used ?? credits.image_credits_used;
  const addonImageRemaining = credits.image_addon_remaining ?? 0;
  const showAddonBalance = activePlan === 'unlimited' || addonImageRemaining > 0;
  
  // Format subscription dates
  const formatDate = (timestamp: number | null | undefined) => {
    if (!timestamp) return null;
    return format(new Date(timestamp * 1000), 'MMM d, yyyy');
  };
  
  const startedAt = formatDate(credits.current_period_start);
  const nextChargeAt = formatDate(credits.current_period_end);
  const billingInterval = credits.billing_interval
    ? credits.billing_interval === 'month'
      ? (t.billingMonthly || 'Monthly')
      : credits.billing_interval === 'year'
        ? (t.billingAnnual || 'Annual')
        : credits.billing_interval
    : null;
  
  // Check if user has an active paid subscription
  const hasPaidSubscription = activePlan !== 'start' && 
    credits.subscription_status && 
    credits.subscription_status !== 'canceled' &&
    credits.subscription_status !== 'incomplete_expired';

  return (
    <Card className="bg-card border-border shadow-none">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-xl font-bold text-foreground flex items-center gap-2">
              {t.subscriptionTitle || 'Subscription & Credits'}
            </CardTitle>
            <CardDescription className="text-muted-foreground mt-1">
              {t.currentPlan}: <PlanBadge plan={activePlan} size="sm" />
            </CardDescription>
          </div>
          <ManageButton
            onClick={onManagePlan}
            className="min-h-[44px] px-5"
          >
            {t.changePlan || 'Change Plan'}
          </ManageButton>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* Subscription Details (only for paid plans) */}
        {hasPaidSubscription && (
          <div className="p-4 rounded-lg bg-background border border-border space-y-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-clay" />
              {t.subscriptionDetails || 'Subscription Details'}
            </h3>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              {billingInterval && (
                <div>
                  <p className="text-muted-foreground">{t.billingLabel || 'Billing'}</p>
                  <p className="text-foreground font-medium">{billingInterval}</p>
                </div>
              )}
              
              {startedAt && (
                <div>
                  <p className="text-muted-foreground">{t.startedLabel || 'Started'}</p>
                  <p className="text-foreground font-medium flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {startedAt}
                  </p>
                </div>
              )}
              
              {nextChargeAt && (
                <div>
                  <p className="text-muted-foreground">
                    {credits.cancel_at_period_end
                      ? (t.activeUntilLabel || 'Active until')
                      : (t.nextBillingLabel || 'Next billing')}
                  </p>
                  <p className="text-foreground font-medium">{nextChargeAt}</p>
                </div>
              )}

              {credits.cancel_at_period_end && (
                <div className="col-span-2 pt-2 border-t border-control">
                  <p className="text-attention text-xs">
                    ⚠️ {t.cancelScheduled || 'Subscription will cancel at period end'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* Publishing Credits */}
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{t.listingsRemaining || 'Listings Remaining'}</p>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-clay">
              {credits.publish_remaining === null ? '∞' : credits.publish_remaining}
            </span>
            <span className="text-lg text-muted-foreground">/ {credits.publish_limit ?? '∞'}</span>
          </div>
          <p className="text-xs text-muted-foreground">{t.usedLabel || 'Used'}: {credits.publish_credits_used}</p>
        </div>
        
        {/* Included Image Credits */}
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{t.includedImageEnhancements || t.imageEnhancements || 'AI Photo Enhancements'}</p>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-clay">
              {includedImageRemaining === null ? '∞' : includedImageRemaining}
            </span>
            <span className="text-lg text-muted-foreground">/ {includedImageLimit ?? '∞'}</span>
          </div>
          <p className="text-xs text-muted-foreground">{t.usedLabel || 'Used'}: {includedImageUsed}</p>
        </div>

        {showAddonBalance && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{t.addonImageCredits || 'Add-on AI Photo Credits'}</p>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-confirmed">{addonImageRemaining}</span>
            </div>
          </div>
        )}
        
        {/* View history button */}
        <ManageButton
          icon={RefreshCw}
          size="sm"
          className="w-full h-10 min-h-0 px-4 py-0 text-sm"
          onClick={onViewHistory}
        >
          {t.viewHistory}
        </ManageButton>
      </CardContent>
    </Card>
  );
}
