import type {
  WorkflowConnectionDTO,
  WorkflowDTO,
  WorkflowStepDTO
} from '@api/types/workflow.dto';
import type { Edge, FitViewOptions, Node } from '@xyflow/react';

const RF_TO_STEP: Record<string, string> = {
  trigger: 'TRIGGER',
  condition: 'CONDITION',
  'update-record': 'UPDATE_RECORD',
  'create-notification': 'CREATE_NOTIFICATION',
  'create-action-item': 'CREATE_TASK',
  'assign-forms': 'ASSIGN_FORMS',
  'send-message': 'SEND_MESSAGE',
  'assign-group': 'ASSIGN_GROUP',
  schedule: 'SCHEDULE'
};

const STEP_TO_RF: Record<string, string> = {
  TRIGGER: 'trigger',
  CONDITION: 'condition',
  UPDATE_RECORD: 'update-record',
  CREATE_NOTIFICATION: 'create-notification',
  CREATE_TASK: 'create-action-item',
  CREATE_ACTION_ITEM: 'create-action-item',
  ASSIGN_FORMS: 'assign-forms',
  SEND_MESSAGE: 'send-message',
  ASSIGN_GROUP: 'assign-group',
  SCHEDULE: 'schedule'
};

const LEGACY_TRIGGER_POSITION = { x: 250, y: 0 } as const;
const DEFAULT_TRIGGER_POSITION = { x: 400, y: 48 } as const;

export function stepTypeToRfType(stepType: string): string {
  return STEP_TO_RF[stepType] ?? 'condition';
}

export function rfTypeToStepType(rfType: string): string {
  return RF_TO_STEP[rfType] ?? 'CONDITION';
}

function sanitizeStepProperties(
  rfType: string | undefined,
  properties: Record<string, unknown>
): Record<string, unknown> {
  if (rfType !== 'schedule') return properties;

  const rest = { ...properties };
  delete rest.cronExpression;
  const timing = rest.timing === 'specific_time' ? 'specific_time' : 'delay';
  return { ...rest, timing };
}

export function workflowDtoToFlow(workflow: WorkflowDTO): {
  nodes: Node[];
  edges: Edge[];
} {
  const steps = workflow.steps ?? [];
  const connections = workflow.connections ?? [];

  let nodes: Node[] = steps.map((s: WorkflowStepDTO) => {
    const rfType = stepTypeToRfType(s.type);
    const isLegacyTriggerPosition =
      rfType === 'trigger' &&
      s.positionX === LEGACY_TRIGGER_POSITION.x &&
      s.positionY === LEGACY_TRIGGER_POSITION.y;

    return {
      id: s.id!,
      type: rfType,
      position: isLegacyTriggerPosition
        ? { ...DEFAULT_TRIGGER_POSITION }
        : { x: s.positionX, y: s.positionY },
      data: {
        label: s.label,
        properties: s.properties ?? {},
        sortOrder: s.sortOrder
      }
    };
  });

  const triggerNode = nodes.find((node) => node.type === 'trigger');
  if (triggerNode) {
    const deltaX = DEFAULT_TRIGGER_POSITION.x - triggerNode.position.x;
    const deltaY = DEFAULT_TRIGGER_POSITION.y - triggerNode.position.y;
    const shouldNormalizePosition =
      Math.abs(deltaX) > 8 || Math.abs(deltaY) > 8;

    if (shouldNormalizePosition) {
      nodes = nodes.map((node) => ({
        ...node,
        position: {
          x: node.position.x + deltaX,
          y: node.position.y + deltaY
        }
      }));
    }
  }

  const edges: Edge[] = connections.map(
    (c: WorkflowConnectionDTO, i: number) => ({
      id: c.id ?? `e-${c.fromStepId}-${c.toStepId}-${i}`,
      source: c.fromStepId!,
      target: c.toStepId!,
      type: 'deletable',
      animated: true,
      style: { strokeWidth: 2 },
      ...(c.label ? { label: c.label, data: { label: c.label } } : {})
    })
  );

  return { nodes, edges };
}

export function flowToSavePayload(
  nodes: Node[],
  edges: Edge[]
): {
  steps: {
    label: string;
    type: string;
    positionX: number;
    positionY: number;
    properties: Record<string, unknown>;
    sortOrder: number;
  }[];
  connections: { fromStepIndex: number; toStepIndex: number; label?: string }[];
} {
  const sorted = [...nodes].sort(
    (a, b) =>
      ((a.data?.sortOrder as number) ?? 0) -
      ((b.data?.sortOrder as number) ?? 0)
  );

  const steps = sorted.map((n, i) => ({
    label: (n.data?.label as string) ?? 'Step',
    type: rfTypeToStepType(n.type ?? 'condition'),
    positionX: Math.round(n.position.x),
    positionY: Math.round(n.position.y),
    properties: sanitizeStepProperties(
      n.type,
      (n.data?.properties as Record<string, unknown>) ?? {}
    ),
    sortOrder: (n.data?.sortOrder as number) ?? i
  }));

  const idToIndex = new Map(sorted.map((n, i) => [n.id, i]));

  const connections = edges
    .map((e) => {
      const from = idToIndex.get(e.source);
      const to = idToIndex.get(e.target);
      if (from === undefined || to === undefined) return null;
      const edgeLabel =
        typeof e.label === 'string'
          ? e.label
          : typeof (e.data as { label?: unknown } | undefined)?.label ===
              'string'
            ? ((e.data as { label?: string }).label ?? '')
            : '';
      return {
        fromStepIndex: from,
        toStepIndex: to,
        ...(edgeLabel ? { label: edgeLabel } : {})
      };
    })
    .filter(Boolean) as {
    fromStepIndex: number;
    toStepIndex: number;
    label?: string;
  }[];

  return { steps, connections };
}

export function defaultNewNodes(): Node[] {
  const id = crypto.randomUUID();
  return [
    {
      id,
      type: 'trigger',
      position: { ...DEFAULT_TRIGGER_POSITION },
      data: {
        label: 'Trigger',
        properties: {
          description: '',
          targetObject: 'VISIT',
          triggerType: 'MANUAL'
        },
        sortOrder: 0
      }
    }
  ];
}

export function getWorkflowCanvasFitOptions(): FitViewOptions {
  return { padding: 0.2 };
}
