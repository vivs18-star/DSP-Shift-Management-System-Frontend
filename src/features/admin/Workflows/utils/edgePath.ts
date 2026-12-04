import { Position, getBezierPath } from '@xyflow/react';

const MAX_EDGE_LENGTH = 1000;

export interface LimitedBezierPathParams {
  sourceX: number;
  sourceY: number;
  sourcePosition?: Position;
  targetX: number;
  targetY: number;
  targetPosition?: Position;
  curvature?: number;
}

/**
 * Returns a path where edge length is capped at MAX_EDGE_LENGTH.
 * - For normal distances: uses bezier curve
 * - For long distances: caps visual length at MAX_EDGE_LENGTH while keeping connection
 */
export function getLimitedBezierPath({
  sourceX,
  sourceY,
  sourcePosition = Position.Bottom,
  targetX,
  targetY,
  targetPosition = Position.Top,
  curvature = 0.25
}: LimitedBezierPathParams): [
  path: string,
  labelX: number,
  labelY: number,
  offsetX: number,
  offsetY: number
] {
  const dx = targetX - sourceX;
  const dy = targetY - sourceY;
  const distance = Math.sqrt(dx * dx + dy * dy);

  // For long edges: cap visual length at MAX_EDGE_LENGTH
  // The edge connects source to a point MAX_EDGE_LENGTH away in the same direction
  // Uses straight line for clean, consistent look
  if (distance > MAX_EDGE_LENGTH) {
    // Calculate direction vector (normalized)
    const dirX = dx / distance;
    const dirY = dy / distance;

    // Clamp target to MAX_EDGE_LENGTH from source
    const clampedTargetX = sourceX + dirX * MAX_EDGE_LENGTH;
    const clampedTargetY = sourceY + dirY * MAX_EDGE_LENGTH;

    // Label at midpoint of the clamped edge
    const labelX = (sourceX + clampedTargetX) / 2;
    const labelY = (sourceY + clampedTargetY) / 2;

    // Offset for label positioning
    const offsetX = 0;
    const offsetY = 0;

    return [
      `M ${sourceX} ${sourceY} L ${clampedTargetX} ${clampedTargetY}`,
      labelX,
      labelY,
      offsetX,
      offsetY
    ];
  }

  // Normal case: use bezier curve (edge stretches naturally, no clamping needed)
  return getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature
  });
}
