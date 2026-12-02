/**
 * PlanBadge Component
 * Visual indicator for user's subscription tier
 */
import { getTranslations } from '@/components/language-utils';
import { creditsTranslations } from './credits-translations';
import { normalizePlan, PlanSlug } from '@/lib/api/credits';

interface PlanBadgeProps {
  plan: PlanSlug | string | null | undefined;
  size?: 'sm' | 'md' | 'lg';
}

export function PlanBadge({ plan, size = 'md' }: PlanBadgeProps) {
  const t = getTranslations(creditsTranslations);
  const normalizedPlan = normalizePlan(plan ?? undefined);
  
  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-sm px-3 py-1',
    lg: 'text-base px-4 py-1.5',
  };
  
  const planConfig = {
    start: {
      label: t.planStarter,
      bgClass: 'bg-muted border-border',
      textClass: 'text-foreground',
    },
    plus: {
      label: t.planPro,
      bgClass: 'bg-clay/10 border-clay/20',
      textClass: 'text-clay',
    },
    scale: {
      label: t.planBusiness,
      bgClass: 'bg-muted border-border',
      textClass: 'text-foreground',
    },
    unlimited: {
      label: t.planUnlimited,
      bgClass: 'bg-emerald-50 border-emerald-200',
      textClass: 'text-emerald-800',
    },
  };

  const config = planConfig[normalizedPlan] || planConfig.start;
  
  return (
    <span
      className={`
        inline-flex items-center rounded-full border font-semibold
        ${sizeClasses[size]} ${config.bgClass} ${config.textClass}
      `}
    >
      {config.label}
    </span>
  );
}
