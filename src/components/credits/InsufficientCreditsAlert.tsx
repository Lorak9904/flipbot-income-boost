/**
 * InsufficientCreditsAlert Component
 * Displays when user attempts an action without sufficient credits
 */
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { HeroCTA, SecondaryAction } from '@/components/ui/button-presets';
import { CreditCard, Calendar, ArrowRight } from 'lucide-react';
import { getLocalizedPathForCurrentLanguage, getTranslations } from '@/components/language-utils';
import { creditsTranslations } from './credits-translations';
import { useNavigate } from 'react-router-dom';

interface InsufficientCreditsAlertProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  required: number;
  available: number;
  periodEnd?: string;
  onUpgrade?: () => void;
}

export function InsufficientCreditsAlert({
  open,
  onOpenChange,
  required,
  available,
  periodEnd,
  onUpgrade,
}: InsufficientCreditsAlertProps) {
  const t = getTranslations(creditsTranslations);
  const navigate = useNavigate();
  
  const daysUntilReset = periodEnd 
    ? Math.ceil((new Date(periodEnd).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;
  
  const handleViewPlans = () => {
    onOpenChange(false);
    if (onUpgrade) {
      onUpgrade();
    } else {
    navigate(getLocalizedPathForCurrentLanguage('/pricing'));
    }
  };
  
  const handleGoToSettings = () => {
    onOpenChange(false);
    navigate(getLocalizedPathForCurrentLanguage('/settings'));
  };
  
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="bg-neutral-900 border-red-500/30 max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center justify-center mb-4">
            <div className="relative">
              <div className="absolute inset-0 bg-red-500/20 blur-xl animate-pulse" />
              <div className="relative bg-red-500/10 p-4 rounded-full border-2 border-red-500/30">
                <CreditCard className="h-12 w-12 text-red-400" />
              </div>
            </div>
          </div>
          
          <AlertDialogTitle className="text-center text-2xl font-bold text-white">
            {t.insufficientTitle}
          </AlertDialogTitle>
          
          <AlertDialogDescription className="text-center space-y-4 pt-4">
            {/* Error message */}
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
              <p className="text-neutral-200 text-base font-medium">
                {t.insufficientMessage
                  .replace('{required}', String(required))
                  .replace('{available}', String(available))
                }
              </p>
            </div>
            
            {/* Reset info */}
            {daysUntilReset !== null && (
              <div className="flex items-center justify-center gap-2 text-sm text-neutral-400">
                <Calendar className="h-4 w-4" />
                <span>
                  {t.resetsIn.replace('{days}', String(daysUntilReset))}
                </span>
              </div>
            )}
            
            {/* Call to action */}
            <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-lg p-4">
              <p className="text-sm text-neutral-300">
                {t.needMoreCredits}
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        
        <AlertDialogFooter className="flex-col sm:flex-col gap-2">
          <HeroCTA
            onClick={handleViewPlans}
            className="w-full min-h-[44px] px-6 py-2"
          >
            {t.viewPlans}
            <ArrowRight className="ml-2 h-4 w-4" />
          </HeroCTA>
          
          <SecondaryAction
            onClick={handleGoToSettings}
            className="w-full min-h-[44px] px-6 py-2"
          >
            {t.goToSettings}
          </SecondaryAction>
          
          <AlertDialogCancel asChild>
            <SecondaryAction className="w-full min-h-[44px] px-6 py-2 mt-2">
              {t.cancel}
            </SecondaryAction>
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Hook to extract insufficient credits error from API response
 */
interface InsufficientCreditsApiError {
  error?: string;
  required?: number;
  available?: number;
  response?: {
    status?: number;
    data?: {
      error?: string;
      required?: number;
      available?: number;
    };
  };
}

export function useInsufficientCreditsError(error: InsufficientCreditsApiError | null | undefined): {
  required: number;
  available: number;
} | null {
  if (
    error?.response?.status === 402 &&
    error.response.data?.error === 'insufficient_credits' &&
    typeof error.response.data.required === 'number' &&
    typeof error.response.data.available === 'number'
  ) {
    return {
      required: error.response.data.required,
      available: error.response.data.available,
    };
  }
  
  if (error?.error === 'insufficient_credits' && typeof error.required === 'number' && typeof error.available === 'number') {
    return {
      required: error.required,
      available: error.available,
    };
  }
  
  return null;
}
