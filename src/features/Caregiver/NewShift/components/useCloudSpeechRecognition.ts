import { useCallback, useRef, useState } from 'react';

import { speechRepository } from '@api/repositories/speech';

import {
  blobToBase64,
  canUseCloudSpeechCapture,
  CLOUD_SPEECH_AUDIO_CONSTRAINTS,
  CLOUD_SPEECH_CHUNK_MS,
  CLOUD_SPEECH_ENCODING,
  CLOUD_SPEECH_FLUSH_POLL_MS,
  CLOUD_SPEECH_MAX_QUEUED_CHUNKS,
  CLOUD_SPEECH_MIN_CHUNK_MS,
  CLOUD_SPEECH_SILENCE_MS,
  CLOUD_SPEECH_SPEECH_RMS,
  pickMediaRecorderMimeType
} from './cloudSpeechLanguage';
import {
  startCompleteMediaRecorderLoop,
  type MediaRecorderLike
} from './completeMediaRecorderLoop';
import {
  createSilenceFlushDetector,
  rmsFromTimeDomain,
  type SilenceFlushDetector
} from './silenceFlushDetector';
import { appendCloudTranscript } from './voiceTranscriptPunctuation';

type UseCloudSpeechRecognitionOptions = {
  languageCode: string;
  onRecognizeError?: () => void;
};

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

function attachSilenceDetector(stream: MediaStream): {
  audioContext: AudioContext;
  detector: SilenceFlushDetector;
} | null {
  const AudioContextCtor =
    window.AudioContext ??
    (window as WindowWithWebkitAudio).webkitAudioContext;
  if (!AudioContextCtor) return null;

  const audioContext = new AudioContextCtor();
  const source = audioContext.createMediaStreamSource(stream);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.3;
  source.connect(analyser);
  void audioContext.resume();

  const samples = new Uint8Array(analyser.fftSize);
  const detector = createSilenceFlushDetector({
    getRms: () => {
      analyser.getByteTimeDomainData(samples);
      return rmsFromTimeDomain(samples);
    },
    speechRms: CLOUD_SPEECH_SPEECH_RMS,
    silenceMs: CLOUD_SPEECH_SILENCE_MS,
    pollMs: CLOUD_SPEECH_FLUSH_POLL_MS
  });

  return { audioContext, detector };
}

export function useCloudSpeechRecognition({
  languageCode,
  onRecognizeError
}: UseCloudSpeechRecognitionOptions) {
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [recognizeFailed, setRecognizeFailed] = useState(false);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const loopStopRef = useRef<(() => void) | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const silenceDetectorRef = useRef<SilenceFlushDetector | null>(null);
  const listeningRef = useRef(false);
  const inFlightRef = useRef(false);
  const pendingBlobsRef = useRef<Blob[]>([]);
  const onRecognizeErrorRef = useRef(onRecognizeError);
  onRecognizeErrorRef.current = onRecognizeError;

  const cleanupStream = useCallback(() => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
    loopStopRef.current = null;
    silenceDetectorRef.current = null;
    if (audioContextRef.current) {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }
  }, []);

  const resetTranscript = useCallback(() => {
    setFinalTranscript('');
    setInterimTranscript('');
  }, []);

  const recognizeBlob = useCallback(
    async (blob: Blob) => {
      try {
        const audioBase64 = await blobToBase64(blob);
        const result = await speechRepository.recognize({
          audioBase64,
          encoding: CLOUD_SPEECH_ENCODING,
          languageCode
        });

        const transcript = result.transcript.trim();
        if (transcript) {
          setFinalTranscript((prev) => appendCloudTranscript(prev, transcript));
        }
      } catch {
        setRecognizeFailed(true);
        onRecognizeErrorRef.current?.();
      }
    },
    [languageCode]
  );

  const enqueueChunk = useCallback(
    (blob: Blob) => {
      if (blob.size < 2000) return;

      if (inFlightRef.current) {
        pendingBlobsRef.current.push(blob);
        if (pendingBlobsRef.current.length > CLOUD_SPEECH_MAX_QUEUED_CHUNKS) {
          pendingBlobsRef.current.shift();
        }
        return;
      }

      inFlightRef.current = true;
      const run = async (current: Blob) => {
        await recognizeBlob(current);
        const next = pendingBlobsRef.current.shift();
        if (next) {
          await run(next);
          return;
        }
        inFlightRef.current = false;
      };
      void run(blob);
    },
    [recognizeBlob]
  );

  const stopListening = useCallback(() => {
    listeningRef.current = false;
    if (loopStopRef.current) {
      loopStopRef.current();
      loopStopRef.current = null;
      return;
    }
    cleanupStream();
    setListening(false);
    setInterimTranscript('');
  }, [cleanupStream]);

  const startListening = useCallback(async () => {
    if (listeningRef.current) return;

    resetTranscript();
    setRecognizeFailed(false);
    inFlightRef.current = false;
    pendingBlobsRef.current = [];

    const mimeType = pickMediaRecorderMimeType();
    if (!mimeType || !canUseCloudSpeechCapture()) {
      throw new Error('Cloud speech capture is not supported in this browser');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: CLOUD_SPEECH_AUDIO_CONSTRAINTS
    });
    mediaStreamRef.current = stream;
    listeningRef.current = true;
    setListening(true);

    const silence = (() => {
      try {
        return attachSilenceDetector(stream);
      } catch {
        return null;
      }
    })();
    audioContextRef.current = silence?.audioContext ?? null;
    silenceDetectorRef.current = silence?.detector ?? null;

    const loop = startCompleteMediaRecorderLoop({
      createRecorder: () =>
        new MediaRecorder(stream, { mimeType }) as unknown as MediaRecorderLike,
      chunkMs: CLOUD_SPEECH_CHUNK_MS,
      minChunkMs: CLOUD_SPEECH_MIN_CHUNK_MS,
      flushPollMs: CLOUD_SPEECH_FLUSH_POLL_MS,
      shouldFlush: silence
        ? () => silenceDetectorRef.current?.shouldFlush() ?? false
        : undefined,
      onChunkStarted: () => silenceDetectorRef.current?.reset(),
      isActive: () => listeningRef.current,
      onChunk: enqueueChunk,
      onStopped: () => {
        cleanupStream();
        setListening(false);
        setInterimTranscript('');
      }
    });
    loopStopRef.current = loop.stop;
  }, [cleanupStream, enqueueChunk, resetTranscript]);

  const transcript = [finalTranscript, interimTranscript]
    .filter(Boolean)
    .join(' ')
    .trim();

  return {
    transcript,
    interimTranscript,
    finalTranscript,
    listening,
    recognizeFailed,
    resetTranscript,
    browserSupportsSpeechRecognition: canUseCloudSpeechCapture(),
    startListening,
    stopListening
  };
}
