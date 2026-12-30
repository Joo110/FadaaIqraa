import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Dialog, DialogBody } from './Dialog';

function Nested({ onCloseForm, onClosePicker }: { onCloseForm: () => void; onClosePicker: () => void }) {
  return (
    <Dialog open onClose={onCloseForm} title="نموذج المحطة">
      <DialogBody>
        <input aria-label="الاسم" defaultValue="نص كتبه المستخدم" />
        <Dialog open onClose={onClosePicker} title="اختيار صورة من المكتبة">
          <DialogBody>
            <p>صور المكتبة</p>
          </DialogBody>
        </Dialog>
      </DialogBody>
    </Dialog>
  );
}

const cancel = () => new Event('cancel', { cancelable: true });

describe('a dialog opened over another dialog', () => {
  it('closes alone when Escape is pressed, and leaves the dialog under it open', () => {
    const onCloseForm = vi.fn();
    const onClosePicker = vi.fn();
    render(<Nested onCloseForm={onCloseForm} onClosePicker={onClosePicker} />);

    fireEvent(screen.getByRole('dialog', { name: 'اختيار صورة من المكتبة' }), cancel());

    expect(onClosePicker).toHaveBeenCalledTimes(1);
    expect(onCloseForm).not.toHaveBeenCalled();
    expect(screen.getByLabelText('الاسم')).toHaveValue('نص كتبه المستخدم');
  });

  it('closes alone when the space around it is clicked', () => {
    const onCloseForm = vi.fn();
    const onClosePicker = vi.fn();
    render(<Nested onCloseForm={onCloseForm} onClosePicker={onClosePicker} />);

    fireEvent.click(screen.getByRole('dialog', { name: 'اختيار صورة من المكتبة' }));

    expect(onClosePicker).toHaveBeenCalledTimes(1);
    expect(onCloseForm).not.toHaveBeenCalled();
  });

  it('still lets the dialog under it close by Escape once it is on top', () => {
    const onCloseForm = vi.fn();
    render(
      <Dialog open onClose={onCloseForm} title="نموذج المحطة">
        <DialogBody>
          <p>محتوى</p>
        </DialogBody>
      </Dialog>,
    );

    const event = cancel();
    fireEvent(screen.getByRole('dialog', { name: 'نموذج المحطة' }), event);

    expect(onCloseForm).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });
});
