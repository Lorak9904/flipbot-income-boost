import { useState } from 'react';
import AddItemForm from '@/components/AddItemForm';
import { DraftBatchIntake } from '@/components/listing-editor/DraftBatchIntake';
import { hasIntakeWork, readIntakeSession, saveIntakeSession, startIntakeFromItem, type IntakeRow } from '@/lib/draft-intake';
import { clearListingEditorDraft, type AddItemFormSnapshot } from '@/lib/listing-editor-draft';
import type { GeneratedItemDataWithVinted } from '@/types/item';

interface ListingIntakeProps {
  userId: string | number;
  language: string;
  initialSnapshot?: AddItemFormSnapshot;
  shouldPersistDraft?: boolean;
  onComplete: (data: GeneratedItemDataWithVinted) => void;
}

export function ListingIntake({ userId, language, initialSnapshot, shouldPersistDraft, onComplete }: ListingIntakeProps) {
  const [batch, setBatch] = useState<{ rows: IntakeRow[]; focusId?: string } | null>(() => {
    const rows = readIntakeSession(userId);
    return hasIntakeWork(rows) ? { rows } : null;
  });
  const [freshStart, setFreshStart] = useState(!!batch);

  if (batch) {
    return <DraftBatchIntake
      userId={userId}
      language={language}
      initialRows={batch.rows}
      initialFocusId={batch.focusId}
      onStartOver={() => {
        saveIntakeSession(userId, []);
        setBatch(null);
      }}
    />;
  }

  return <AddItemForm
    onComplete={onComplete}
    language={language}
    initialSnapshot={freshStart ? undefined : initialSnapshot}
    shouldPersistDraft={shouldPersistDraft}
    onAddAnother={(snapshot, imported) => {
      const rows = startIntakeFromItem(snapshot, imported);
      // Keep the single-item recovery copy until the new draft group is stored.
      if (saveIntakeSession(userId, rows)) clearListingEditorDraft(userId);
      setFreshStart(true);
      setBatch({ rows, focusId: imported?.[0].id ?? rows[1].id });
    }}
  />;
}
