import { useQuery, type QueryEnvelope } from '@api/index';
import { visitRepository } from '@api/repositories';
import { isValidVisitUuid } from '@/helper';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';
import type { ShiftEvidenceDTO } from '@api/types/shiftEvidence.dto';

export type PeerDocumentationResponse = {
  peerDspName: string;
  peerVisitId: string;
  carePlanItems: ShiftCarePlanItemDTO[];
  evidence: ShiftEvidenceDTO[];
} | null;

export const usePeerDocumentation = (currentVisitId: string | null) =>
  useQuery<PeerDocumentationResponse>({
    queryKey: ['peer-documentation', currentVisitId],
    queryFn: async (): Promise<QueryEnvelope<PeerDocumentationResponse>> => {
      if (!currentVisitId) return { data: null };

      const sessionRes = await visitRepository.get<{
        data: {
          id: string;
          visits: Array<{
            id: string;
            dspId: string;
            status: string;
            dsp?: { id: string; firstName: string; lastName: string };
          }>;
        } | null;
      }>(`/visit/care-session/for-visit/${currentVisitId}`);

      const session = sessionRes.data.data;
      if (!session) return { data: null };

      const peerVisit = session.visits.find(
        (v) => v.id !== currentVisitId && v.status === 'RUNNING'
      );

      if (!peerVisit) return { data: null };

      const peerDspName = peerVisit.dsp
        ? `${peerVisit.dsp.firstName || ''} ${peerVisit.dsp.lastName || ''}`.trim()
        : 'Peer DSP';

      const [carePlanRes, evidenceRes] = await Promise.all([
        visitRepository
          .get<{ data: { items: ShiftCarePlanItemDTO[] } }>(
            `/visit/${peerVisit.id}/snapshot`
          )
          .then((r) => r.data)
          .catch(() => ({ data: { items: [] as ShiftCarePlanItemDTO[] } })),
        visitRepository
          .get<{ data: ShiftEvidenceDTO[] }>(
            `/shift-evidence?shiftId=${peerVisit.id}`
          )
          .then((r) => r.data)
          .catch(() => ({ data: [] as ShiftEvidenceDTO[] }))
      ]);

      const items: ShiftCarePlanItemDTO[] =
        (carePlanRes.data as { items?: ShiftCarePlanItemDTO[] }).items ?? [];
      const evidence: ShiftEvidenceDTO[] = Array.isArray(evidenceRes.data)
        ? evidenceRes.data
        : [];

      return {
        data: {
          peerDspName,
          peerVisitId: peerVisit.id,
          carePlanItems: items,
          evidence
        }
      };
    },
    enabled: Boolean(currentVisitId && isValidVisitUuid(currentVisitId)),
    refetchInterval: 30_000
  });
