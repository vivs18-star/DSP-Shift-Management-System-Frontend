import { useCallback, useState } from 'react';

import Button from '@lib/Common/Button';
import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { getLimitedBezierPath } from '../../utils/edgePath';

interface DeletableEdgeData {
  onDeleteRequest?: (edgeId: string) => void;
  [key: string]: unknown;
}

/**
 * Custom ReactFlow edge that shows a delete (×) button on hover or tap.
 * The button triggers the parent's confirmation modal via `data.onDeleteRequest`.
 */
const DeletableEdge = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  selected = false,
  data,
  label
}: EdgeProps) => {
  const { t } = useTranslation('workflows');
  const [hovered, setHovered] = useState(false);
  const [tapped, setTapped] = useState(false);

  const [edgePath, labelX, labelY] = getLimitedBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition
  });

  const edgeData = data as DeletableEdgeData | undefined;
  const branchLabel = String(label ?? edgeData?.label ?? '')
    .trim()
    .toUpperCase();
  const showBranchLabel = branchLabel === 'TRUE' || branchLabel === 'FALSE';
  const showDelete = hovered || tapped || selected;
  const removeConnectionLabel = t('builder.edges.removeConnection');

  const requestDelete = useCallback(
    (e: React.SyntheticEvent) => {
      e.stopPropagation();
      e.preventDefault();
      edgeData?.onDeleteRequest?.(id);
    },
    [edgeData, id]
  );

  const handleEdgeTap = useCallback(
    (e: React.SyntheticEvent) => {
      e.stopPropagation();
      setTapped(true);
      requestDelete(e);
    },
    [requestDelete]
  );

  return (
    <>
      <BaseEdge
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={24}
        className={clsx(
          'react-flow__edge-path workflow-edge-path',
          showDelete && 'workflow-edge-path--hover'
        )}
        style={{
          ...style,
          stroke: showDelete ? 'var(--destructive)' : undefined,
          strokeWidth: showDelete ? 2.5 : style?.strokeWidth
        }}
      />

      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={28}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={handleEdgeTap}
        onPointerDown={(e) => e.stopPropagation()}
        style={{ cursor: 'pointer', touchAction: 'manipulation' }}
        className="react-flow__edge-interaction"
      />

      <EdgeLabelRenderer>
        {showBranchLabel && (
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY - 20}px)`,
              pointerEvents: 'none',
              zIndex: 9
            }}
            className={clsx(
              'nodrag nopan rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide shadow-sm',
              branchLabel === 'TRUE'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
            )}
          >
            {branchLabel}
          </div>
        )}
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
            opacity: showDelete ? 1 : 0,
            transition: 'opacity 0.2s ease, transform 0.15s ease',
            zIndex: 10
          }}
          className="nodrag nopan workflow-edge-delete-label"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          <Button
            variant="none"
            onClick={requestDelete}
            onPointerDown={(e) => e.stopPropagation()}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full! bg-red-500 text-base! font-bold leading-none text-white shadow-lg hover:bg-red-600 hover:scale-110 transition-all duration-150 touch-manipulation"
            tooltip={removeConnectionLabel}
            aria-label={removeConnectionLabel}
          >
            ×
          </Button>
        </div>
      </EdgeLabelRenderer>
    </>
  );
};

export default DeletableEdge;
