import { speechRepository } from '@api/repositories/speech';
import { useQuery } from '@tanstack/react-query';

const SPEECH_STATUS_QUERY_KEY = ['speech-status'] as const;

export function useCloudSpeechAvailable() {
  const online = typeof navigator !== 'undefined' && navigator.onLine;

  const { data, isLoading } = useQuery({
    queryKey: SPEECH_STATUS_QUERY_KEY,
    queryFn: () => speechRepository.getStatus(),
    staleTime: 5 * 60 * 1000,
    enabled: online,
    retry: 1
  });

  return {
    cloudSpeechAvailable: Boolean(data?.available),
    isLoadingCloudSpeechStatus: online && isLoading
  };
}
