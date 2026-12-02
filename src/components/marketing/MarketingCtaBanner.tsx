import { ReactNode } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HeroCTA, SecondaryAction } from '@/components/ui/button-presets';

interface CtaAction {
  text: string;
  href: string;
  onClick?: () => void;
}

interface MarketingCtaBannerProps {
  title: string;
  description?: string;
  primaryAction: CtaAction;
  secondaryAction?: CtaAction;
  eyebrow?: string;
  proofPoints?: string[];
  footer?: ReactNode;
  maxWidthClassName?: string;
  className?: string;
}

export const MarketingCtaBanner = ({
  title,
  description,
  primaryAction,
  secondaryAction,
  eyebrow,
  proofPoints,
  footer,
  maxWidthClassName = 'max-w-3xl',
  className = '',
}: MarketingCtaBannerProps) => {
  return (
    <div
      className={`mx-auto w-full ${maxWidthClassName} rounded-xl border border-border bg-card p-5 text-foreground sm:p-6 ${className}`}
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div>
          {eyebrow && (
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-clay/20 bg-clay/10 px-3 py-1 text-xs font-semibold text-clay">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {eyebrow}
            </span>
          )}

          <h2 className="text-3xl font-extrabold leading-tight text-foreground md:text-4xl">
            {title}
          </h2>

          {description && (
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground md:text-lg">
              {description}
            </p>
          )}

          {proofPoints && proofPoints.length > 0 && (
            <div className="mt-5 flex flex-wrap justify-center gap-2 md:justify-start">
              {proofPoints.map((point) => (
                <span
                  key={point}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1.5 text-sm text-foreground"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-clay" aria-hidden="true" />
                  {point}
                </span>
              ))}
            </div>
          )}

          {footer && <div className="mt-5 text-sm leading-6 text-muted-foreground">{footer}</div>}
        </div>

        <div className="flex w-full flex-col items-stretch gap-3 lg:w-[12rem]">
          <HeroCTA asChild className="w-full justify-center">
            <Link to={primaryAction.href} onClick={primaryAction.onClick}>
              {primaryAction.text}
            </Link>
          </HeroCTA>

          {secondaryAction && (
            <SecondaryAction asChild className="w-full justify-center">
              <Link to={secondaryAction.href} onClick={secondaryAction.onClick}>
                {secondaryAction.text}
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </SecondaryAction>
          )}
        </div>
      </div>
    </div>
  );
};
