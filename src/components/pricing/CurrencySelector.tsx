import type { BillingCurrency } from '@/lib/billing-pricing';
import { billingCurrencies } from '@/lib/billing-pricing';

interface CurrencySelectorProps {
  currency: BillingCurrency;
  onChange: (currency: BillingCurrency) => void;
  label: string;
}

export const CurrencySelector = ({ currency, onChange, label }: CurrencySelectorProps) => {
  return (
    <div className="flex flex-col items-start gap-2">
      <span className="text-xs font-medium text-muted-foreground">
        {label}
      </span>
      <div className="inline-grid grid-cols-3 rounded-lg border border-control bg-muted p-1">
        {billingCurrencies.map((option) => {
          const active = option === currency;
          return (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              aria-pressed={active}
              className={`min-h-11 min-w-16 rounded-md px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-foreground hover:bg-card'
              }`}
            >
              {option.toUpperCase()}
            </button>
          );
        })}
      </div>
    </div>
  );
};
