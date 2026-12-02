interface PricingToggleProps {
  billingCycle: 'monthly' | 'annual';
  onChange: (cycle: 'monthly' | 'annual') => void;
  monthlyLabel: string;
  annualLabel: string;
}

export function PricingToggle({ billingCycle, onChange, monthlyLabel, annualLabel }: PricingToggleProps) {
  return (
    <div role="group" aria-label={`${monthlyLabel} / ${annualLabel}`} className="inline-grid grid-cols-2 rounded-lg border border-control bg-muted p-1">
      {(['monthly', 'annual'] as const).map((cycle) => (
        <button
          key={cycle}
          type="button"
          aria-pressed={billingCycle === cycle}
          onClick={() => onChange(cycle)}
          className="min-h-11 rounded-md px-4 text-sm font-semibold text-foreground transition-colors aria-pressed:bg-primary aria-pressed:text-primary-foreground motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {cycle === 'monthly' ? monthlyLabel : annualLabel}
        </button>
      ))}
    </div>
  );
}
