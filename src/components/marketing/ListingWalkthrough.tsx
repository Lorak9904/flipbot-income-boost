import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { getCurrentLanguage } from '@/components/language-utils';

interface ListingWalkthroughProps {
  title: string;
  description: string;
  stepsTitle: string;
  steps: { title: string; description: string }[];
  action: { label: string; href: string };
  numbered?: boolean;
}

export function ListingWalkthrough({ title, description, stepsTitle, steps, action, numbered }: ListingWalkthroughProps) {
  const polish = getCurrentLanguage() === 'pl';
  const bag = polish ? 'Brązowa skórzana torebka na ramię' : 'Brown leather shoulder bag';
  const List = numbered ? 'ol' : 'ul';

  return (
    <div className="container max-sm:px-[18px] max-w-5xl py-8 sm:py-12">
      <header className="mb-7 max-w-2xl space-y-3">
        <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        <p className="leading-relaxed text-muted-foreground">{description}</p>
      </header>

      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-semibold">{stepsTitle}</h2>
          <List className="mt-2 divide-y divide-border">
            {steps.map((step, index) => (
              <li key={step.title} className="space-y-1 py-4">
                <h3 className="font-semibold">{numbered && `${index + 1}. `}{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
              </li>
            ))}
          </List>
          <Button asChild className="mt-3 min-h-11">
            <Link to={action.href}>{action.label}</Link>
          </Button>
        </section>

        <aside className="space-y-4 rounded-xl bg-header p-5 text-inverse sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{polish ? 'Podgląd ogłoszenia' : 'Listing preview'}</h2>
            <span className="rounded-full border border-white/20 px-2.5 py-0.5 text-xs">{polish ? 'Szkic' : 'Draft'}</span>
          </div>
          <img
            src="/homepage/womens-brown-leather-bag-480.webp"
            srcSet="/homepage/womens-brown-leather-bag-480.webp 480w, /homepage/womens-brown-leather-bag-800.webp 800w"
            sizes="(min-width: 1024px) 25rem, (min-width: 768px) 42vw, calc(100vw - 5rem)"
            alt={bag}
            className="aspect-[3/2] w-full rounded-md object-cover"
          />
          <div className="space-y-1">
            <h3 className="font-semibold">{bag}</h3>
            <p className="text-sm">145 zł</p>
            <p className="text-sm leading-relaxed text-inverse/85">{polish
              ? 'Brązowa skórzana torebka z regulowanym paskiem, zamkiem i metalowymi detalami w kolorze złota.'
              : 'Brown leather bag with an adjustable shoulder strap, zip closure and gold-tone hardware.'}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
