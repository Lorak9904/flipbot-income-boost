import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';
import { getCurrentLanguage } from '@/components/language-utils';
import { useIsMobile } from '@/hooks/use-mobile';

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const isMobile = useIsMobile();

  return (
    <Sonner
      theme="light"
      position={isMobile ? 'top-center' : 'top-right'}
      duration={6_000}
      visibleToasts={2}
      gap={10}
      closeButton
      richColors
      pauseWhenPageIsHidden
      offset={isMobile ? 12 : 20}
      style={{ top: isMobile ? 76 : 80 }}
      containerAriaLabel={getCurrentLanguage() === 'pl' ? 'Powiadomienia' : 'Notifications'}
      icons={{
        success: <CircleCheck className="h-5 w-5" aria-hidden="true" />,
        info: <Info className="h-5 w-5" aria-hidden="true" />,
        warning: <TriangleAlert className="h-5 w-5" aria-hidden="true" />,
        error: <CircleAlert className="h-5 w-5" aria-hidden="true" />,
        loading: <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />,
      }}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            'group toast w-[min(400px,calc(100vw-20px))] max-w-full rounded-lg border border-border bg-card px-4 py-3 text-foreground shadow-lg',
          title: 'break-words text-sm font-semibold leading-5 text-foreground',
          description: 'break-words text-sm leading-5 text-muted-foreground',
          content: 'min-w-0 gap-0.5',
          icon: 'mt-0.5',
          closeButton:
            'border-control bg-card text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
          actionButton:
            'min-h-9 rounded-md border border-control bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted',
          cancelButton:
            'min-h-9 rounded-md bg-muted px-3 text-sm font-medium text-foreground hover:bg-card',
          success: 'border-emerald-200 [&_[data-icon]]:text-emerald-800',
          info: 'border-border [&_[data-icon]]:text-clay',
          warning: 'border-amber-200 [&_[data-icon]]:text-amber-900',
          error: 'border-destructive/25 [&_[data-icon]]:text-destructive',
          loading: 'border-border [&_[data-icon]]:text-clay',
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
