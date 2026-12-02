import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getLocalizedPathForCurrentLanguage } from '@/components/language-utils';

interface PlatformConnectionNoticeProps {
  title: string;
  description: string;
  ctaLabel: string;
}

export function PlatformConnectionNotice({
  title,
  description,
  ctaLabel,
}: PlatformConnectionNoticeProps) {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams({ returnTo: `${pathname}${search}` });

  return (
    <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100">
            <AlertCircle className="h-4 w-4 text-amber-900" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-amber-900">{title}</p>
            <p className="mt-1 text-sm leading-6 text-amber-900">{description}</p>
          </div>
        </div>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="min-h-11 shrink-0 self-start"
        >
          <Link to={`${getLocalizedPathForCurrentLanguage('/connect-accounts')}?${params}`}>
            {ctaLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
