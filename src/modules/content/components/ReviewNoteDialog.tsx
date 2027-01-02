import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Dialog, DialogBody, DialogFooter, TextAreaField } from '@/shared/ui';

/** The longest note the API keeps with an editorial step. */
const NOTE_LENGTH = 1000;

export interface ReviewNoteDialogProps {
  /** `approve` takes an optional note; `requestChanges` needs one, because it is what the author has to act on. */
  action: 'approve' | 'requestChanges';
  /** The title of the item the decision is about. */
  name: string;
  pending: boolean;
  onConfirm: (note: string | null) => void;
  onClose: () => void;
}

/** Asks a reviewer for the note that goes with a decision, and keeps it in the publishing history of the item. */
export function ReviewNoteDialog({ action, name, pending, onConfirm, onClose }: ReviewNoteDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);
  const required = action === 'requestChanges';
  const trimmed = note.trim();
  const missing = required && trimmed === '';

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);

    if (!missing && !pending) {
      onConfirm(trimmed || null);
    }
  };

  return (
    <Dialog open onClose={onClose} title={t(`content.review.${action}Title`)} description={name} size="sm">
      <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <DialogBody>
          <TextAreaField
            label={t('content.review.note')}
            hint={t(required ? 'content.review.noteRequiredHint' : 'content.review.noteOptionalHint')}
            rows={4}
            maxLength={NOTE_LENGTH}
            required={required}
            autoFocus
            value={note}
            error={touched && missing ? t('common:validation.required') : undefined}
            onChange={(event) => setNote(event.target.value)}
          />
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={pending}>
            {t(`content.actions.${action}`)}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
