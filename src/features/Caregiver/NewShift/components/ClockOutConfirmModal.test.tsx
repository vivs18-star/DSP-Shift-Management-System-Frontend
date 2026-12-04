// @vitest-environment jsdom
import { useMemo } from 'react';

import { yupResolver } from '@hookform/resolvers/yup';
import {
  createNewShiftSchema,
  type NewShiftFormSchemaType
} from '@schema/shiftSchema.i18n';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import ClockOutConfirmModal from './ClockOutConfirmModal';

const onConfirm = vi.fn();
const onNotesTooShort = vi.fn();

vi.mock('@/db/secureDataBase', () => ({
  secureDB: {
    get: vi.fn(),
    put: vi.fn(),
    getAll: vi.fn(),
    add: vi.fn(),
    bulkAddKeyValueData: vi.fn()
  }
}));

vi.mock('@redux/hooks', () => ({
  useAppSelector: (selector: (state: unknown) => unknown) =>
    selector({ user: { preferredLanguage: 'en' } }),
  useAppDispatch: () => vi.fn()
}));

vi.mock('@features/MedicationSupport/MedicationSupportShiftPanel', () => ({
  MedicationSupportShiftPanel: () => null
}));

vi.mock('react-speech-recognition', () => ({
  default: { startListening: vi.fn(), stopListening: vi.fn() },
  useSpeechRecognition: () => ({
    transcript: '',
    listening: false,
    resetTranscript: vi.fn(),
    browserSupportsSpeechRecognition: true
  })
}));

vi.mock('@lib/Common/SignatureCanvas', () => ({
  default: ({ error }: { error?: string }) => (
    <div aria-label="signature">{error}</div>
  )
}));

afterEach(cleanup);
beforeEach(() => {
  onConfirm.mockReset();
  onNotesTooShort.mockReset();
  // jsdom does not implement Element.scrollIntoView
  Element.prototype.scrollIntoView = vi.fn();
});

const VALID_SUMMARY =
  'The client completed all planned activities and had a positive day.';

function Harness({
  valid = false,
  mileageAllowed = false,
  remainingMiles = null,
  totalShiftSeconds = 9037,
  timeChangeRequest = {
    enabled: false,
    requestedEndedAt: null,
    timeChangeReason: ''
  }
}: {
  valid?: boolean;
  mileageAllowed?: boolean;
  remainingMiles?: number | null;
  totalShiftSeconds?: number;
  timeChangeRequest?: {
    enabled: boolean;
    requestedEndedAt: Date | null;
    timeChangeReason: string;
  };
}) {
  const { t } = useTranslation('common');
  const schema = useMemo(
    () => createNewShiftSchema(t, { isOngoingContext: true }),
    [t]
  );
  const methods = useForm<NewShiftFormSchemaType>({
    defaultValues: {
      draft: true,
      notes: valid ? VALID_SUMMARY : 'Short summary',
      clientPresent: false,
      clientPresentNote: '',
      medicationReviewed: false,
      medicationReviewedNote: '',
      followUp: false,
      followUpNote: '',
      safetyCheck: false,
      safetyCheckNote: '',
      attestation: valid,
      attestationName: 'Test DSP',
      signature: valid ? 'data:image/png;base64,signature' : '',
      mileageAmount: null,
      mileageDestinations: '',
      mileageSupportedNeed: ''
    },
    resolver: yupResolver(schema) as Resolver<NewShiftFormSchemaType>
  });

  return (
    <QueryClientProvider client={new QueryClient()}>
      <ClockOutConfirmModal
        isOpen
        mileageAllowed={mileageAllowed}
        remainingMiles={remainingMiles}
        clockInAt="2026-08-20T10:00:00.000Z"
        totalShiftSeconds={totalShiftSeconds}
        timeChangeRequest={timeChangeRequest}
        onTimeChangeRequestChange={vi.fn()}
        methods={methods}
        isSubmitting={false}
        onClose={vi.fn()}
        onConfirm={onConfirm}
        onNotesTooShort={onNotesTooShort}
        onSignatureChange={(signature) =>
          methods.setValue('signature', signature, { shouldValidate: true })
        }
      />
    </QueryClientProvider>
  );
}

describe('ClockOutConfirmModal', () => {
  it('shows clock-in time and total shift time near clock-out', () => {
    render(<Harness />);

    expect(screen.getByText(/^clock-in time$/i)).toBeTruthy();
    expect(screen.getByText(/^clock-out time$/i)).toBeTruthy();
    expect(screen.getByText(/^total shift time$/i)).toBeTruthy();
    expect(screen.getByText('02:30:37')).toBeTruthy();
  });

  it('renders summary, acknowledgement, and confirm action', () => {
    render(<Harness />);

    expect(screen.getByLabelText(/shift notes/i)).toBeTruthy();
    expect(screen.getByText(/^acknowledgment$/i)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /confirm clock-out/i })
    ).toBeTruthy();
  });

  it('locks the autofilled name field', () => {
    render(<Harness />);

    const name = screen.getByDisplayValue('Test DSP');
    expect(name.getAttribute('readonly')).not.toBeNull();
    expect(screen.getByText(/autofilled from your user profile/i)).toBeTruthy();
  });

  it('keeps the modal open and exposes validation errors on invalid confirm', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(
      screen.getByRole('button', { name: /confirm clock-out/i })
    );

    expect(screen.getByText(/shift summary must be at least 60/i)).toBeTruthy();
    expect(
      screen.getAllByText(/please check and sign acknowledgement/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('heading', { name: /confirm clock-out/i })
    ).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onNotesTooShort).toHaveBeenCalledTimes(1);
  });

  it('focuses an invalid field inside the modal instead of the page behind it', async () => {
    const user = userEvent.setup();
    const pageField = document.createElement('input');
    pageField.setAttribute('aria-invalid', 'true');
    document.body.prepend(pageField);
    render(<Harness />);

    await user.click(
      screen.getByRole('button', { name: /confirm clock-out/i })
    );

    await waitFor(() => {
      expect(document.activeElement).not.toBe(pageField);
      expect(
        document.activeElement?.closest('[data-clock-out-modal]')
      ).not.toBeNull();
    });
    pageField.remove();
  });

  it('scrolls the acknowledgement section into view when that field fails', async () => {
    const user = userEvent.setup();
    render(<Harness valid={false} />);

    // Make notes valid so acknowledgement is the first remaining error.
    const notes = screen.getByLabelText(/shift notes/i);
    await user.clear(notes);
    await user.type(notes, VALID_SUMMARY);

    const ack = document.getElementById('clock-out-acknowledgement');
    expect(ack).toBeTruthy();
    const scrollSpy = vi.fn();
    (ack as HTMLElement).scrollIntoView = scrollSpy;

    await user.click(
      screen.getByRole('button', { name: /confirm clock-out/i })
    );

    await waitFor(() => {
      expect(scrollSpy).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center'
      });
    });
    expect(
      screen.getAllByText(/please check and sign acknowledgement/i).length
    ).toBeGreaterThan(0);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onNotesTooShort).not.toHaveBeenCalled();
  });

  it('shows a live trimmed character counter for the shift summary', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const counter = screen.getByTestId('clock-out-shift-summary-count');
    expect(counter.textContent).toBe('13/60');

    const notes = document.getElementById('clock-out-shift-summary');
    expect(notes).toBeTruthy();
    await user.clear(notes as HTMLElement);
    expect(counter.textContent).toBe('0/60');

    await user.type(notes as HTMLElement, '   abc   ');
    expect(counter.textContent).toBe('3/60');
  });

  it('treats a whitespace-padded short summary as too short', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const notes = document.getElementById('clock-out-shift-summary');
    fireEvent.change(notes as HTMLElement, {
      target: { value: `${' '.repeat(10)}${'x'.repeat(55)}${' '.repeat(10)}` }
    });
    await user.click(
      screen.getByRole('button', { name: /confirm clock-out/i })
    );

    expect(screen.getByText(/shift summary must be at least 60/i)).toBeTruthy();
    expect(onNotesTooShort).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('submits once when fields are valid', async () => {
    const user = userEvent.setup();
    render(<Harness valid />);

    await user.click(
      screen.getByRole('button', { name: /confirm clock-out/i })
    );

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('ignores another confirm while the first confirmation is in flight', async () => {
    let resolveConfirm: (() => void) | undefined;
    onConfirm.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveConfirm = resolve;
        })
    );
    render(<Harness valid />);

    const confirmButton = screen.getByRole('button', {
      name: /confirm clock-out/i
    });
    fireEvent.click(confirmButton);
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    fireEvent.click(confirmButton);

    expect(onConfirm).toHaveBeenCalledTimes(1);
    resolveConfirm?.();
  });

  it('shows mileage fields when client allows mileage', () => {
    render(<Harness mileageAllowed remainingMiles={25} />);

    expect(screen.getByText(/^mileage$/i)).toBeTruthy();
    expect(screen.getByText(/remaining miles this month: 25\.0/i)).toBeTruthy();
  });

  it('requires mileage detail fields when mileage is entered', async () => {
    const user = userEvent.setup();
    render(<Harness mileageAllowed valid remainingMiles={25} />);

    const mileageInput = document.getElementById('clock-out-mileage-amount');
    expect(mileageInput).toBeTruthy();
    await user.type(mileageInput as HTMLElement, '12');
    await user.click(
      screen.getByRole('button', { name: /confirm clock-out/i })
    );

    expect(
      screen.getByText(/destination\(s\) are required when mileage is entered/i)
    ).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows time change validation errors when request is enabled but incomplete', async () => {
    const user = userEvent.setup();
    render(
      <Harness
        valid
        timeChangeRequest={{
          enabled: true,
          requestedEndedAt: new Date('2026-08-20T13:14:00.000Z'),
          timeChangeReason: ''
        }}
      />
    );

    await user.click(
      screen.getByRole('button', { name: /confirm clock-out/i })
    );

    expect(
      screen.getByText(/reason for time change is required/i)
    ).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows requested time error when time change is enabled without a time', async () => {
    const user = userEvent.setup();
    render(
      <Harness
        valid
        timeChangeRequest={{
          enabled: true,
          requestedEndedAt: null,
          timeChangeReason: 'Forgot to clock out'
        }}
      />
    );

    await user.click(
      screen.getByRole('button', { name: /confirm clock-out/i })
    );

    expect(
      screen.getByText(/requested clock-out time is required/i)
    ).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows an error when requested clock-out is before clock-in', async () => {
    const user = userEvent.setup();
    render(
      <Harness
        valid
        timeChangeRequest={{
          enabled: true,
          requestedEndedAt: new Date('2026-08-20T09:30:00.000Z'),
          timeChangeReason: 'Forgot to clock out'
        }}
      />
    );

    await user.click(
      screen.getByRole('button', { name: /confirm clock-out/i })
    );

    expect(
      screen.getByText(
        /requested clock-out time cannot be before clock-in time/i
      )
    ).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
