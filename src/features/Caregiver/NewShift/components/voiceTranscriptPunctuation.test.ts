import { describe, expect, it } from 'vitest';

import {
  appendCloudTranscript,
  appendFinalSpeechChunk,
  composeVoiceFieldValue,
  ensureTerminalPunctuation
} from './voiceTranscriptPunctuation';

describe('ensureTerminalPunctuation', () => {
  it('adds a period when the utterance has no end mark', () => {
    expect(ensureTerminalPunctuation('I want to test how it does')).toBe(
      'I want to test how it does.'
    );
  });

  it('keeps existing end punctuation', () => {
    expect(ensureTerminalPunctuation('How are you?')).toBe('How are you?');
    expect(ensureTerminalPunctuation('All good!')).toBe('All good!');
  });
});

describe('appendCloudTranscript', () => {
  it('joins Google chunks with a space and keeps punctuation', () => {
    expect(appendCloudTranscript('Hello, world.', 'How are you?')).toBe(
      'Hello, world. How are you?'
    );
  });

  it('adds a period to a silence-separated clip that Google left unpunctuated', () => {
    expect(appendCloudTranscript('', 'First phrase')).toBe('First phrase.');
    expect(appendCloudTranscript('First phrase.', 'Second phrase')).toBe(
      'First phrase. Second phrase.'
    );
  });
});

describe('appendFinalSpeechChunk', () => {
  it('capitalizes the first spoken words', () => {
    expect(appendFinalSpeechChunk('', 'hello there')).toBe('Hello there');
    expect(appendFinalSpeechChunk('   ', 'hello')).toBe('Hello');
  });

  it('keeps one spoken sentence together across short recognizer pauses', () => {
    expect(
      appendFinalSpeechChunk(
        'This is me',
        'saying one full sentence because I want to test how it does',
        200
      )
    ).toBe(
      'This is me saying one full sentence because I want to test how it does'
    );
  });

  it('inserts a comma after a medium pause and a period after a long pause', () => {
    expect(
      appendFinalSpeechChunk('I guess it works', 'where is the punctuation', 700)
    ).toBe('I guess it works, where is the punctuation');
    expect(
      appendFinalSpeechChunk(
        'I want to test how it does',
        'okay I guess it works',
        1200
      )
    ).toBe('I want to test how it does. Okay I guess it works');
  });

  it('keeps existing punctuation when joining the next phrase', () => {
    expect(
      appendFinalSpeechChunk('Client took medication.', 'felt better after')
    ).toBe('Client took medication. Felt better after');
    expect(appendFinalSpeechChunk('All good!', 'Next note')).toBe(
      'All good! Next note'
    );
  });

  it('does not add a period when the new chunk already starts with punctuation', () => {
    expect(
      appendFinalSpeechChunk('Client took medication', '. Felt better')
    ).toBe('Client took medication. Felt better');
  });
});

describe('composeVoiceFieldValue', () => {
  it('joins listen-start text, punctuated finals, and interim speech', () => {
    expect(
      composeVoiceFieldValue(
        'Prefill',
        'First sentence. Second sentence',
        'interim words'
      )
    ).toBe('Prefill First sentence. Second sentence interim words');
  });

  it('shows interim alone when nothing else is present', () => {
    expect(composeVoiceFieldValue('', '', 'hearing now')).toBe('hearing now');
  });
});
