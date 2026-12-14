import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException, apiFetch } from '../api/apiFetch';
import { ReportDialog } from './ReportDialog';

vi.mock('../api/apiFetch', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/apiFetch')>()),
  apiFetch: vi.fn(),
}));

const open = (onReported = vi.fn()) =>
  render(
    <ReportDialog
      isOpen
      onClose={vi.fn()}
      kinds="WORD_RACE_GAME"
      targetId="game-1"
      subject="kartanesi"
      context={{ nickname: 'kartanesi' }}
      onReported={onReported}
    />
  );

describe('ReportDialog', () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it('sends the reason, trimmed description and context for the target', async () => {
    vi.mocked(apiFetch).mockResolvedValue({ report: { id: 'r1' } });
    const onReported = vi.fn();
    open(onReported);

    const submit = screen.getByRole('button', { name: 'Bildir' });
    expect(submit).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: 'Hile yapıyor' }));
    await userEvent.type(screen.getByRole('textbox'), '  bot kullanıyor  ');
    await userEvent.click(submit);

    expect(apiFetch).toHaveBeenCalledWith('/reports', {
      method: 'POST',
      body: {
        targetType: 'WORD_RACE_GAME',
        targetId: 'game-1',
        reason: 'CHEATING',
        description: 'bot kullanıyor',
        context: { nickname: 'kartanesi' },
      },
    });
    expect(await screen.findByText(/Bildirimin alındı/)).toBeInTheDocument();
    expect(onReported).toHaveBeenCalledOnce();
  });

  it('asks for a description when the reason is "other"', async () => {
    open();
    await userEvent.click(screen.getByRole('radio', { name: 'Başka bir sebep' }));
    expect(screen.getByRole('button', { name: 'Bildir' })).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox'), 'Sohbette rahatsız etti');
    expect(screen.getByRole('button', { name: 'Bildir' })).toBeEnabled();
  });

  it('words backend refusals in Turkish', async () => {
    vi.mocked(apiFetch).mockRejectedValueOnce(
      new ApiException(409, 'REPORT_ALREADY_EXISTS', 'Already reported.')
    );
    open();
    await userEvent.click(screen.getByRole('radio', { name: 'Spam ya da anlamsız içerik' }));
    await userEvent.click(screen.getByRole('button', { name: 'Bildir' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Bunu zaten bildirdin.');
  });

  it('asks what is reported first when there is a choice, with its own reasons', async () => {
    vi.mocked(apiFetch).mockResolvedValue({ report: { id: 'r1' } });
    const onReported = vi.fn();
    render(
      <ReportDialog
        isOpen
        onClose={vi.fn()}
        kinds={[
          { targetType: 'WORD_RACE_NICKNAME', label: 'Takma adı uygunsuz' },
          { targetType: 'WORD_RACE_GAME', label: 'Oyunda hile' },
        ]}
        targetId="game-1"
        onReported={onReported}
      />
    );
    expect(screen.queryByText('Neden bildiriyorsun?')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Oyunda hile' }));
    expect(screen.queryByRole('radio', { name: /gerçek adını/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Hile yapıyor' }));

    // Another kind has other reasons, so the one picked before is dropped.
    await userEvent.click(screen.getByRole('radio', { name: 'Takma adı uygunsuz' }));
    expect(screen.queryByRole('radio', { name: 'Hile yapıyor' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bildir' })).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: /gerçek adını/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Bildir' }));

    expect(apiFetch).toHaveBeenCalledWith('/reports', {
      method: 'POST',
      body: { targetType: 'WORD_RACE_NICKNAME', targetId: 'game-1', reason: 'REAL_NAME' },
    });
    expect(onReported).toHaveBeenCalledWith('WORD_RACE_NICKNAME');
  });
});
