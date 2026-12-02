import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type EnhancementPreviewProps = {
  original: string;
  enhanced: string;
  language: string;
  onKeepOriginal: () => void;
  onUseEnhanced: () => void;
  onCloseAutoFocus: (event: Event) => void;
};

export function EnhancementPreview({ original, enhanced, language, onKeepOriginal, onUseEnhanced, onCloseAutoFocus }: EnhancementPreviewProps) {
  const copy = language === 'pl'
    ? { title: 'Porównaj zdjęcia', description: 'Sprawdź efekt na zdjęciu przed dodaniem ulepszonej wersji do ogłoszenia.', original: 'Oryginał', enhanced: 'Ulepszone', keep: 'Zachowaj tylko oryginał', use: 'Dodaj ulepszone zdjęcie' }
    : { title: 'Compare photos', description: 'Check the result before adding the enhanced version to your listing.', original: 'Original', enhanced: 'Enhanced', keep: 'Keep original only', use: 'Add enhanced photo' };

  return (
    <Dialog open onOpenChange={open => { if (!open) onKeepOriginal(); }}>
      <DialogContent className="max-h-[calc(100dvh-1rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-lg bg-card max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:translate-y-0 max-sm:rounded-b-none" onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {[[original, copy.original], [enhanced, copy.enhanced]].map(([src, label]) => (
            <figure key={label} className="space-y-2">
              <img src={src} alt={label} className="aspect-[4/3] w-full rounded-md bg-preview object-contain" />
              <figcaption className="text-sm font-medium">{label}</figcaption>
            </figure>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onKeepOriginal}>{copy.keep}</Button>
          <Button type="button" onClick={onUseEnhanced}>{copy.use}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
