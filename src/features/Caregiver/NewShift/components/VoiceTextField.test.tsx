// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import SpeechRecognition from 'react-speech-recognition';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import VoiceTextField from './VoiceTextField';

const resetTranscript = vi.fn();

const speechState = {
  transcript: '',
  interimTranscript: '',
  finalTranscript: '',
  listening: false
};

vi.mock('react-speech-recognition', () => ({
  default: {
    startListening: vi.fn(() => {
      speechState.listening = true;
      return Promise.resolve();
    }),
    stopListening: vi.fn(() => {
      speechState.listening = false;
      return Promise.resolve();
    })
  },
  useSpeechRecognition: () => ({
    transcript: speechState.transcript,
    interimTranscript: speechState.interimTranscript,
    finalTranscript: speechState.finalTranscript,
    listening: speechState.listening,
    resetTranscript,
    browserSupportsSpeechRecognition: true
  })
}));

vi.mock('@redux/hooks', () => ({
  useAppSelector: () => ({ preferredLanguage: 'en' })
}));

vi.mock('./useCloudSpeechAvailable', () => ({
  useCloudSpeechAvailable: () => ({
    cloudSpeechAvailable: false,
    isLoadingCloudSpeechStatus: false
  })
}));

vi.mock('./useCloudSpeechRecognition', () => ({
  useCloudSpeechRecognition: () => ({
    transcript: '',
    interimTranscript: '',
    finalTranscript: '',
    listening: false,
    recognizeFailed: false,
    resetTranscript: vi.fn(),
    browserSupportsSpeechRecognition: false,
    startListening: vi.fn(),
    stopListening: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  speechState.transcript = '';
  speechState.interimTranscript = '';
  speechState.finalTranscript = '';
  speechState.listening = false;
});

function getResetButton(container?: HTMLElement) {
  const scope = container ?? document.body;
  return scope.querySelector<HTMLButtonElement>(
    'button[aria-label*="Clear dictated text" i]'
  );
}

describe('VoiceTextField responsive controls', () => {
  it('starts listening when the mic is clicked with continuous browser speech', () => {
    render(<VoiceTextField id="continuous-mic" value="" onChange={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /start voice/i }));

    expect(SpeechRecognition.startListening).toHaveBeenCalledWith(
      expect.objectContaining({
        continuous: true,
        interimResults: true,
        language: 'en-US'
      })
    );
  });

  it('shows a Listening label above the mic while the field owns the microphone', () => {
    render(<VoiceTextField id="listen-chip" value="" onChange={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /start voice/i }));

    const label = screen.getByTestId('voice-listening-label');
    expect(label.textContent).toMatch(/listening/i);
    expect(screen.getByTestId('voice-controls').contains(label)).toBe(true);
  });

  it('renders single-line controls beside rather than over the input', () => {
    render(
      <VoiceTextField
        id="single-line"
        multiline={false}
        value=""
        onChange={vi.fn()}
      />
    );

    const input = screen.getByRole('textbox');
    const row = input.parentElement;
    const controls = screen.getByTestId('voice-controls');

    expect(row?.className).toContain('gap-2');
    expect(controls.className).toContain('shrink-0');
    expect(controls.className).not.toContain('absolute');
  });

  it('places notepad mic and add controls inside an auto-growing textarea', () => {
    render(
      <VoiceTextField
        id="notepad-line"
        label="NOTEPAD"
        multiline
        autoGrow
        rows={2}
        placeholder="Add a note about this shift…"
        value="long spoken note that should wrap"
        onChange={vi.fn()}
        endAdornment={
          <button type="button" title="Add note" aria-label="Add note">
            +
          </button>
        }
      />
    );

    const field = screen.getByPlaceholderText(/add a note/i);
    expect(field.tagName).toBe('TEXTAREA');
    expect(field.className).toMatch(/resize-none/);

    const title = screen.getByText('NOTEPAD');
    const history = screen.getByTestId('voice-history-controls');
    expect(title.closest('div')?.contains(history)).toBe(true);

    const inlineEnd = screen.getByTestId('voice-inline-end-controls');
    const addNote = screen.getByRole('button', { name: /add note/i });
    const mic = screen.getByTestId('voice-controls');
    expect(inlineEnd.contains(mic)).toBe(true);
    expect(inlineEnd.contains(addNote)).toBe(true);
    expect(inlineEnd.className).toContain('absolute');
  });

  it('places multiline controls on the label row, not inside the textarea', () => {
    render(
      <VoiceTextField
        id="multiline"
        label="Shift Notes"
        value=""
        onChange={vi.fn()}
      />
    );

    const label = screen.getByText('Shift Notes');
    const historyControls = screen.getByTestId('voice-history-controls');
    const micControls = screen.getByTestId('voice-controls');
    const headerRow = label.closest('div');

    expect(headerRow?.contains(historyControls)).toBe(true);
    expect(headerRow?.contains(micControls)).toBe(false);
    expect(micControls.className).toContain('absolute');
    expect(screen.getByRole('textbox').className).toContain('pr-12');
  });

  it('disables reset only while the field is empty', () => {
    const { rerender } = render(
      <VoiceTextField id="reset-state" value="" onChange={vi.fn()} />
    );

    expect(getResetButton()).toHaveProperty('disabled', true);

    rerender(
      <VoiceTextField
        id="reset-state"
        value="Documented text"
        onChange={vi.fn()}
      />
    );

    expect(getResetButton()).toHaveProperty('disabled', false);
  });

  it('clears the current value and pending transcript when the owner resets', () => {
    const onChange = vi.fn();
    const view = render(
      <VoiceTextField
        id="reset-action"
        value="Documented text"
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /start voice/i }));
    speechState.transcript = 'pending words';
    view.rerender(
      <VoiceTextField
        id="reset-action"
        value="Documented text"
        onChange={onChange}
      />
    );
    resetTranscript.mockClear();

    fireEvent.click(getResetButton()!);

    expect(resetTranscript).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('disables both mic and reset controls when the field is disabled', () => {
    render(
      <VoiceTextField
        id="disabled-field"
        value="Documented text"
        onChange={vi.fn()}
        isDisabled
      />
    );

    const micControls = screen.getByTestId('voice-controls');
    const historyControls = screen.getByTestId('voice-history-controls');
    const micButton = micControls.querySelector(
      'button[aria-label*="voice" i]'
    );
    const resetButton = getResetButton(historyControls);
    const undoButton = historyControls.querySelector(
      'button[aria-label*="Undo text" i]'
    );
    const redoButton = historyControls.querySelector(
      'button[aria-label*="Redo text" i]'
    );

    expect(micButton).toHaveProperty('disabled', true);
    expect(resetButton).toHaveProperty('disabled', true);
    expect(undoButton).toHaveProperty('disabled', true);
    expect(redoButton).toHaveProperty('disabled', true);
  });

  it('undoes and redoes committed text changes from the toolbar', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <VoiceTextField id="history-field" value="Original" onChange={onChange} />
    );

    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Updated notes' } });
    expect(onChange).toHaveBeenLastCalledWith('Updated notes');

    rerender(
      <VoiceTextField
        id="history-field"
        value="Updated notes"
        onChange={onChange}
      />
    );
    fireEvent.blur(input);

    fireEvent.click(screen.getByRole('button', { name: /undo text/i }));
    expect(onChange).toHaveBeenLastCalledWith('Original');

    rerender(
      <VoiceTextField id="history-field" value="Original" onChange={onChange} />
    );

    fireEvent.click(screen.getByRole('button', { name: /redo text/i }));
    expect(onChange).toHaveBeenLastCalledWith('Updated notes');
  });

  it('undoes an external AI summary replace applied via the value prop', () => {
    const onChange = vi.fn();
    const fieldRef = {
      current: null as null | {
        checkpointBeforeExternalChange: () => void;
      }
    };
    const assignRef = (handle: typeof fieldRef.current) => {
      fieldRef.current = handle;
    };
    const { rerender } = render(
      <VoiceTextField
        ref={assignRef}
        id="ai-summary-field"
        value="Handwritten notes"
        onChange={onChange}
      />
    );

    fieldRef.current?.checkpointBeforeExternalChange();
    rerender(
      <VoiceTextField
        ref={assignRef}
        id="ai-summary-field"
        value="Brief timeline from this shift: No checklist notes were entered yet."
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /undo text/i }));
    expect(onChange).toHaveBeenLastCalledWith('Handwritten notes');
  });
});

describe('VoiceTextField microphone ownership', () => {
  it('enables reset from a pending transcript only on the owning field', () => {
    const view = render(
      <>
        <VoiceTextField id="field-a" value="" onChange={vi.fn()} />
        <VoiceTextField id="field-b" value="" onChange={vi.fn()} />
      </>
    );

    const fieldAControls = screen.getAllByTestId('voice-controls')[0];
    fireEvent.click(
      fieldAControls.querySelector('button[aria-label*="Start voice" i]')!
    );

    speechState.listening = true;
    speechState.transcript = 'pending words';
    view.rerender(
      <>
        <VoiceTextField id="field-a" value="" onChange={vi.fn()} />
        <VoiceTextField id="field-b" value="" onChange={vi.fn()} />
      </>
    );

    const [fieldAReset, fieldBReset] = screen
      .getAllByTestId('voice-history-controls')
      .map((controls) =>
        controls.querySelector<HTMLButtonElement>(
          'button[aria-label*="Clear dictated text" i]'
        )
      );

    expect(fieldAReset).toHaveProperty('disabled', false);
    expect(fieldBReset).toHaveProperty('disabled', true);
  });

  it('does not reset the shared transcript when clearing an inactive populated field', () => {
    const onChangeB = vi.fn();
    const view = render(
      <>
        <VoiceTextField id="field-a" value="" onChange={vi.fn()} />
        <VoiceTextField
          id="field-b"
          value="Documented text"
          onChange={onChangeB}
        />
      </>
    );

    const fieldAControls = screen.getAllByTestId('voice-controls')[0];
    fireEvent.click(
      fieldAControls.querySelector('button[aria-label*="Start voice" i]')!
    );

    speechState.listening = true;
    speechState.transcript = 'pending words';
    view.rerender(
      <>
        <VoiceTextField id="field-a" value="" onChange={vi.fn()} />
        <VoiceTextField
          id="field-b"
          value="Documented text"
          onChange={onChangeB}
        />
      </>
    );
    resetTranscript.mockClear();

    const fieldBHistory = screen.getAllByTestId('voice-history-controls')[1];
    fireEvent.click(
      fieldBHistory.querySelector(
        'button[aria-label*="Clear dictated text" i]'
      )!
    );

    expect(resetTranscript).not.toHaveBeenCalled();
    expect(onChangeB).toHaveBeenCalledWith('');
  });
});
