interface PricingToggleProps {
  billingCycle: 'monthly' | 'annual';
  onChange: (cycle: 'monthly' | 'annual') => void;
  monthlyLabel: string;
  annualLabel: string;
  savingsLabel: string;
}

export const PricingToggle = ({ 
  billingCycle, 
  onChange, 
  monthlyLabel, 
  annualLabel, 
  savingsLabel 
}: PricingToggleProps) => {
  return (
    <div className="flex w-48 max-w-full flex-col items-start gap-2">
      <div
        className="relative w-full rounded-lg border border-control bg-muted p-1"
        role="group"
        aria-label={`${monthlyLabel} / ${annualLabel}`}
      >
        <div
          className={`absolute left-1 top-1 h-11 w-[calc(50%-4px)] rounded-md bg-primary transition-transform duration-200 motion-reduce:transition-none ${
            billingCycle === 'annual' ? 'translate-x-full' : 'translate-x-0'
          }`}
          aria-hidden="true"
        />
        
        <div className="relative z-10 grid grid-cols-2 gap-2">
          <button
            onClick={() => onChange('monthly')}
            type="button"
            aria-pressed={billingCycle === 'monthly'}
            className="flex min-h-11 items-center justify-center rounded-md text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <span className={billingCycle === 'monthly' ? 'text-primary-foreground' : 'text-foreground'}>
              {monthlyLabel}
            </span>
          </button>
          <button
            onClick={() => onChange('annual')}
            type="button"
            aria-pressed={billingCycle === 'annual'}
            className="flex min-h-11 items-center justify-center rounded-md text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <span className={billingCycle === 'annual' ? 'text-primary-foreground' : 'text-foreground'}>
              {annualLabel}
            </span>
          </button>
        </div>
      </div>
      <span className="text-xs font-medium text-emerald-800">
        {savingsLabel}
      </span>
    </div>
  );
};
