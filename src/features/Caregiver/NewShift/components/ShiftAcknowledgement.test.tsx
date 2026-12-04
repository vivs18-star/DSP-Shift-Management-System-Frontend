// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import ShiftAcknowledgement from './ShiftAcknowledgement';

import type { NewShiftFormSchemaType } from '@schema/shiftSchema.i18n';

vi.mock('@lib/Common/SignatureCanvas', () => ({
  default: ({ error }: { error?: string }) => (
    <div aria-label="signature">{error}</div>
  )
}));

afterEach(cleanup);

function Harness() {
  const methods = useForm<NewShiftFormSchemaType>({
    defaultValues: {
      attestation: false,
      attestationName: 'Test DSP',
      signature: ''
    }
  });

  return (
    <ShiftAcknowledgement
      methods={methods}
      nameReadOnly
      onSignatureChange={vi.fn()}
      variant="modal"
      sectionId="clock-out-acknowledgement"
    />
  );
}

describe('ShiftAcknowledgement', () => {
  it('shows the autofilled name as read-only', () => {
    render(<Harness />);
    const name = screen.getByDisplayValue('Test DSP');
    expect(name.getAttribute('readonly')).not.toBeNull();
    expect(
      screen.getByText(/autofilled from your user profile/i)
    ).toBeTruthy();
  });

  it('renders the signature control', () => {
    render(<Harness />);
    expect(screen.getByLabelText('signature')).toBeTruthy();
  });
});

function AdoptedSignatureHarness() {
  const methods = useForm<NewShiftFormSchemaType>({
    defaultValues: {
      attestation: false,
      attestationName: 'Test DSP',
      signature: ''
    }
  });

  return (
    <ShiftAcknowledgement
      methods={methods}
      nameReadOnly
      adoptTypedNameSignature
      onSignatureChange={vi.fn()}
      variant="modal"
      sectionId="clock-out-acknowledgement"
    />
  );
}

describe('ShiftAcknowledgement adopted signature', () => {
  it('shows a locked autofilled signature preview from the name', () => {
    render(<AdoptedSignatureHarness />);
    expect(screen.getByText(/signature \(autofilled\)/i)).toBeTruthy();
    expect(screen.getByText('Test DSP')).toBeTruthy();
    expect(screen.queryByLabelText('signature')).toBeNull();
  });
});
