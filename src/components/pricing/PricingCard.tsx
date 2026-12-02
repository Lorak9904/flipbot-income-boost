import { CheckCircle } from 'lucide-react';
import { HeroCTA, SecondaryAction } from '@/components/ui/button-presets';
import { Link } from 'react-router-dom';

interface PricingCardProps {
  name: string;
  description: string;
  price: string;
  annualPrice?: string;
  savings?: string;
  billingCycle: 'monthly' | 'annual';
  features: string[];
  featured?: boolean;
  badge?: string;
  perMonthLabel?: string;
  perYearLabel?: string;
  billingLabelOverride?: string;
  ctaText: string;
  ctaLink?: string;
  ctaOnClick?: () => void;
  index: number;
}

export const PricingCard = ({
  name,
  description,
  price,
  annualPrice,
  savings,
  billingCycle,
  features,
  featured = false,
  badge,
  perMonthLabel = 'per month',
  perYearLabel = 'per year',
  billingLabelOverride,
  ctaText,
  ctaLink,
  ctaOnClick,
  index,
}: PricingCardProps) => {
  const displayPrice = billingCycle === 'annual' && annualPrice ? annualPrice : price;
  const isFree = price === 'Free' || price === 'Darmowy';
  
  return (
    <article
      className={`relative flex flex-col rounded-lg border bg-card p-5 ${
        featured
          ? 'border-clay'
          : 'border-border'
      }`}
      data-pricing-card-index={index}
    >
      {badge && (
        <div className="absolute -top-3 left-5 rounded border border-clay/20 bg-background px-2.5 py-1 text-xs font-semibold text-clay">
          {badge}
        </div>
      )}
      
      <div className="flex-grow">
        <h2 className="mb-2 text-xl font-bold">{name}</h2>
        <p className="mb-5 min-h-10 text-sm leading-5 text-muted-foreground">{description}</p>
        
        <div className="mb-6">
          {isFree ? (
            <div className="text-3xl font-bold tracking-tight tabular-nums text-foreground">
              {price}
            </div>
          ) : (
            <>
              <div data-testid="paid-plan-price" className="text-3xl font-bold tracking-tight tabular-nums text-foreground">
                {displayPrice}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {billingLabelOverride || (billingCycle === 'monthly' ? perMonthLabel : perYearLabel)}
              </p>
              {billingCycle === 'annual' && savings && <p className="mt-1 text-sm font-medium text-confirmed">{savings}</p>}
            </>
          )}
        </div>
        
        <div className="my-5 border-t border-border"></div>
        
        <ul className="mb-7 space-y-3">
          {features.map((feature, idx) => (
            <li key={idx} className="flex items-start gap-3">
              <CheckCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-clay" aria-hidden="true" />
              <span className="text-sm leading-5 text-foreground">{feature}</span>
            </li>
          ))}
        </ul>
      </div>
      
      {featured ? (
        <HeroCTA asChild className="w-full">
          {ctaOnClick ? (
            <button type="button" onClick={ctaOnClick}>{ctaText}</button>
          ) : (
            <Link to={ctaLink || '#'}>{ctaText}</Link>
          )}
        </HeroCTA>
      ) : (
        <SecondaryAction asChild className="w-full">
          {ctaOnClick ? (
            <button type="button" onClick={ctaOnClick}>{ctaText}</button>
          ) : (
            <Link to={ctaLink || '#'}>{ctaText}</Link>
          )}
        </SecondaryAction>
      )}
    </article>
  );
};
