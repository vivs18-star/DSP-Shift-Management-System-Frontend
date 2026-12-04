// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import LegacyShiftChecklist from './LegacyShiftChecklist';

import type { NewShiftFormSchemaType } from '@schema/shiftSchema.i18n';

vi.mock('@/db/secureDataBase', () => ({
  secureDB: {
    encrypt: vi.fn(),
    decrypt: vi.fn(),
    get: vi.fn(),
    put: vi.fn(),
    getAll: vi.fn(),
    setMeta: vi.fn(),
    getMeta: vi.fn()
  }
}));

vi.mock('@redux/hooks', () => ({
  useAppSelector: () => 'en'
}));

vi.mock('./useCloudSpeechAvailable', () => ({
  useCloudSpeechAvailable: () => ({ cloudSpeechAvailable: false })
}));

vi.mock('./useCloudSpeechRecognition', () => ({
  useCloudSpeechRecognition: () => ({
    browserSupportsSpeechRecognition: false,
    transcript: '',
    interimTranscript: '',
    finalTranscript: '',
    listening: false,
    recognizeFailed: false,
    startListening: vi.fn(),
    stopListening: vi.fn(),
    resetTranscript: vi.fn()
  })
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

afterEach(cleanup);

function Harness({ noteMode = 'voice' }: { noteMode?: 'text' | 'voice' }) {
  const methods = useForm<NewShiftFormSchemaType>({
    defaultValues: {
      clientPresent: false,
      clientPresentNote: '',
      medicationReviewed: false,
      medicationReviewedNote: '',
      followUp: false,
      followUpNote: '',
      safetyCheck: false,
      safetyCheckNote: ''
    }
  });

  return (
    <LegacyShiftChecklist
      methods={methods}
      noteMode={noteMode}
      idPrefix="clock-out"
      variant="modal"
    />
  );
}

describe('LegacyShiftChecklist', () => {
  it('shows an editable note after a checkbox is selected', () => {
    render(<Harness />);
    fireEvent.click(screen.getByLabelText(/client present/i));
    expect(screen.getByPlaceholderText(/add note/i)).toBeTruthy();
  });

  it('uses a voice-enabled note with mic and reset controls', () => {
    render(<Harness />);
    fireEvent.click(screen.getByLabelText(/client present/i));
    expect(screen.getByRole('button', { name: /start voice/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /reset|clear/i })).toBeTruthy();
  });
});
