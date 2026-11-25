import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';

function Harness({ onClose = vi.fn() }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Aç</button>
      <Modal
        isOpen={open}
        title="Hesabı Sil"
        onClose={() => {
          onClose();
          setOpen(false);
        }}
      >
        <input aria-label="Onay" />
        <button>Sil</button>
      </Modal>
    </>
  );
}

describe('Modal', () => {
  it('is a labelled modal dialog that takes focus and returns it on close', async () => {
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Aç' });
    await userEvent.click(opener);

    const dialog = screen.getByRole('dialog', { name: 'Hesabı Sil' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'Kapat' })).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
  });

  it('keeps Tab focus inside the dialog', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Aç' }));

    await userEvent.tab(); // Kapat -> Onay
    await userEvent.tab(); // Onay -> Sil
    await userEvent.tab(); // Sil -> wraps to Kapat
    expect(screen.getByRole('button', { name: 'Kapat' })).toHaveFocus();

    await userEvent.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Sil' })).toHaveFocus();
  });

  it('closes on a backdrop click but not on a click inside', async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Aç' }));

    await userEvent.click(screen.getByRole('textbox', { name: 'Onay' }));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('dialog').parentElement!);
    expect(onClose).toHaveBeenCalledOnce();
  });
});
