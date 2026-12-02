/**
 * TransactionHistoryModal Component
 * Displays detailed credit transaction history with filters
 */
import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowDownCircle, ArrowUpCircle, Calendar, ChevronDown, History } from 'lucide-react';
import { getCurrentLanguage, getTranslations } from '@/components/language-utils';
import { creditsTranslations } from './credits-translations';
import { useTransactions } from '@/hooks/useTransactions';
import { format } from 'date-fns';
import { enUS, pl } from 'date-fns/locale';

interface TransactionHistoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TransactionHistoryModal({ open, onOpenChange }: TransactionHistoryModalProps) {
  const t = getTranslations(creditsTranslations);
  const language = getCurrentLanguage();
  const [filter, setFilter] = useState<'all' | 'publish' | 'enhance' | 'bonus'>('all');
  const [limit, setLimit] = useState(50);
  
  const { data, isLoading, error } = useTransactions(limit);
  
  const filteredTransactions = data?.transactions.filter((tx) => {
    if (filter === 'all') return true;
    if (filter === 'publish') return tx.action_type === 'publish_listing';
    if (filter === 'enhance') return tx.action_type === 'enhance_image';
    if (filter === 'bonus') return tx.amount > 0;
    return true;
  });

  const actionLabels: Record<string, string> = {
    publish_listing: t.actionPublish,
    enhance_image: t.actionEnhance,
    refill: t.actionRefill,
    refund: t.actionRefund,
    plan_upgrade: t.actionUpgrade,
    subscription_renewal: t.actionRenewal,
  };
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-1rem)] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-lg border-border bg-card max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:translate-y-0 max-sm:rounded-b-none">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground flex items-center gap-2">
            <History className="h-5 w-5 text-clay" />
            {t.transactionHistory}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {filteredTransactions && t.showing.replace('{count}', String(filteredTransactions.length)).replace('{total}', String(data?.count || 0))}
          </DialogDescription>
        </DialogHeader>
        
        {/* Filters */}
        <div className="flex gap-2 flex-wrap">
          {(['all', 'publish', 'enhance', 'bonus'] as const).map((f) => (
            <Button
              key={f}
              variant={filter === f ? 'default' : 'outline'}
              size="sm"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className="min-h-11"
            >
              {t[`filter${f.charAt(0).toUpperCase() + f.slice(1)}` as keyof typeof t]}
            </Button>
          ))}
        </div>
        
        {/* Transaction list */}
        <div className="space-y-2">
          {isLoading && (
            <>
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </>
          )}
          
          {error && (
            <div className="text-center py-8 text-destructive">
              {t.errorLoading}
            </div>
          )}
          
          {!isLoading && filteredTransactions?.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              {t.noTransactions}
            </div>
          )}
          
          {filteredTransactions?.map((tx) => (
            <div
              key={tx.id}
              className="bg-input rounded-lg p-4 border border-border hover:border-control transition-colors"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-3">
                  {/* Icon */}
                  {tx.amount < 0 ? (
                    <ArrowDownCircle className="h-5 w-5 text-destructive" />
                  ) : (
                    <ArrowUpCircle className="h-5 w-5 text-green-400" />
                  )}
                  
                  {/* Action type */}
                  <div>
                    <p className="font-medium text-foreground">
                      {actionLabels[tx.action_type] || tx.action_type.replace(/_/g, ' ')}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {format(
                        new Date(tx.created_at),
                        language === 'pl' ? 'd MMM yyyy, HH:mm' : 'MMM d, yyyy, h:mm a',
                        { locale: language === 'pl' ? pl : enUS }
                      )}
                    </p>
                  </div>
                </div>
                
                {/* Amount */}
                <Badge
                  variant={tx.amount < 0 ? 'destructive' : 'default'}
                  className={tx.amount < 0 ? 'bg-error-surface text-destructive' : 'bg-confirmed-surface text-confirmed'}
                >
                  {tx.amount > 0 ? '+' : ''}{tx.amount}
                </Badge>
              </div>
              
              {/* Metadata */}
              {tx.metadata && Object.keys(tx.metadata).length > 0 && (
                <div className="mt-3 pt-3 border-t border-border space-y-1">
                  {tx.metadata.platform && (
                    <p className="text-xs text-muted-foreground">
                      <span className="text-muted-foreground">{t.metadataPlatform}:</span>{' '}
                      <span className="text-clay">{tx.metadata.platform}</span>
                    </p>
                  )}
                  {tx.metadata.draft_id && (
                    <p className="text-xs text-muted-foreground">
                      <span className="text-muted-foreground">{t.metadataDraft}:</span>{' '}
                      <span className="font-mono">{tx.metadata.draft_id}</span>
                    </p>
                  )}
                  {tx.metadata.prompt && (
                    <p className="text-xs text-muted-foreground">
                      <span className="text-muted-foreground">{t.metadataPrompt}:</span>{' '}
                      <span className="italic">{tx.metadata.prompt}</span>
                    </p>
                  )}
                  {tx.metadata.source && (
                    <p className="text-xs text-muted-foreground">
                      <span className="text-muted-foreground">{t.metadataSource}:</span>{' '}
                      <Badge variant="outline" className="text-xs">
                        {tx.metadata.source}
                      </Badge>
                    </p>
                  )}
                </div>
              )}
              
              {/* Balance change */}
              <div className="mt-3 pt-3 border-t border-border text-xs text-muted-foreground">
                {t.balanceLabel}: {tx.balance_before} → <span className="font-semibold">{tx.balance_after}</span>
              </div>
            </div>
          ))}
        </div>
        
        {/* Load more */}
        {data && data.count > limit && (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setLimit(limit + 50)}
          >
            <ChevronDown className="h-4 w-4 mr-2" />
            {t.loadMore}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
