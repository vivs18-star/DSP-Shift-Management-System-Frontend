import clsx from 'clsx';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';
import type { ShiftEvidenceDTO } from '@api/types/shiftEvidence.dto';

type PeerDocumentationReadOnlyProps = {
  peerDspName: string;
  carePlanItems: ShiftCarePlanItemDTO[];
  evidence: ShiftEvidenceDTO[];
};

const statusBadge = (status: string) => {
  switch (status) {
    case 'COMPLETED':
      return 'bg-success/15 text-success';
    case 'SKIPPED':
      return 'bg-warning/15 text-warning';
    default:
      return 'bg-muted text-muted-foreground';
  }
};

const PeerDocumentationReadOnly = ({
  peerDspName,
  carePlanItems,
  evidence
}: PeerDocumentationReadOnlyProps) => {
  if (!carePlanItems.length && !evidence.length) return null;

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-4">
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center">
          <span className="text-xs font-medium text-primary">
            {peerDspName.charAt(0).toUpperCase()}
          </span>
        </div>
        <h4 className="text-sm font-medium text-foreground">
          {peerDspName}&apos;s Documentation
        </h4>
        <span className="text-xs text-muted-foreground ml-auto">Read-only</span>
      </div>

      {carePlanItems.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Care Supports Checklist
          </p>
          <div className="space-y-1">
            {carePlanItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2 text-sm py-1"
              >
                <span
                  className={clsx(
                    'px-1.5 py-0.5 rounded text-xs',
                    statusBadge(item.status)
                  )}
                >
                  {item.status}
                </span>
                <span className="text-foreground">{item.label}</span>
                {item.comment && (
                  <span className="text-muted-foreground text-xs ml-auto truncate max-w-[200px]">
                    &ldquo;{item.comment}&rdquo;
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {evidence.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Notes
          </p>
          <div className="space-y-1">
            {evidence.map((entry) => (
              <div key={entry.id} className="text-sm text-foreground py-1">
                <span className="text-xs text-muted-foreground mr-2">
                  [{entry.type}]
                </span>
                {entry.content || entry.transcriptText || '(attachment)'}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default PeerDocumentationReadOnly;
