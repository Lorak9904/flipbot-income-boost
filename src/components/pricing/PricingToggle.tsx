import { useId } from 'react';

interface PricingToggleProps {
  billingCycle: 'monthly' | 'annual';
  onChange: (cycle: 'monthly' | 'annual') => void;
  monthlyLabel: string;
  annualLabel: string;
  savingsLabel?: string;
}

export function PricingToggle({ billingCycle, onChange, monthlyLabel, annualLabel, savingsLabel }: PricingToggleProps) {
  const savingsId = useId();
  return (
    <div role="group" aria-label={`${monthlyLabel} / ${annualLabel}`} className="inline-flex rounded-lg border border-control bg-muted p-1">
      {(['monthly', 'annual'] as const).map((cycle) => (
        <button
          key={cycle}
          type="button"
          aria-pressed={billingCycle === cycle}
          aria-label={cycle === 'annual' ? annualLabel : monthlyLabel}
          aria-describedby={cycle === 'annual' && savingsLabel ? savingsId : undefined}
          onClick={() => onChange(cycle)}
          className="min-h-11 rounded-md px-4 text-sm font-semibold text-foreground transition-colors aria-pressed:bg-primary aria-pressed:text-primary-foreground motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {cycle === 'monthly' ? monthlyLabel : annualLabel}
          {cycle === 'annual' && savingsLabel && (
            <span id={savingsId} className="ml-2 inline-block rounded-full bg-card px-2 py-0.5 text-xs text-confirmed">{savingsLabel}</span>
          )}
        </button>
      ))}
    </div>
  );
}
