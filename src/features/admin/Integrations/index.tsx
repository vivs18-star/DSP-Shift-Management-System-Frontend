import {
  type DragEvent,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';

import { ROUTES } from '@constant/routesPath';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Select from '@lib/Common/Select';
import { toast } from '@lib/Common/Toast/toast';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import moment from 'moment';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import {
  useArchiveeXPRESTemplate,
  useSaveeXPRESTemplate,
  useGeteXPRESExportRows,
  useGeteXPRESTemplates
} from './api/hooks';
import {
  buildeXPRESCsv,
  createDataColumn,
  createExpresColumn,
  DATA_FIELDS,
  DEFAULT_COLUMN_LAYOUT,
  fieldMappingsFromColumnLayout,
  getColumnLabel,
  getMappedDestination,
  moveColumn,
  moveColumnRelative,
  synthesizeColumnLayout,
  eXPRES_CODES,
  type ColumnLayoutItem,
  type DataFieldId
} from './eXPRESPoC';

import type { eXPRESTemplate } from './api/types';

type IntegrationId = 'eXPRES' | 'paylocity';

interface FilterOption {
  label: string;
  value: string;
}

const toDateValue = (date: Date | null) =>
  date ? moment(date).format('YYYY-MM-DD') : '';

/** Stock destination labels across locales (re-localize when UI language changes). */
const STOCK_EXPRES_LABELS: Record<string, string[]> = {
  'service-code': ['Service code', 'Código de servicio', 'Код услуги'],
  'secondary-code': [
    'Secondary code',
    'Código secundario',
    'Дополнительный код'
  ],
  'mileage-code': ['Mileage code', 'Código de kilometraje', 'Код пробега']
};

/** Stock default template names across locales (plus common typo). */
const STOCK_TEMPLATE_NAMES = [
  'Oregon eXPRES Service Report',
  'Oregon Xpress Service Report',
  'Informe de servicios de Oregon eXPRES',
  'Отчет об услугах Oregon eXPRES'
];

const HowItWorks = ({
  title,
  steps,
  className = 'mt-4',
  collapsible = false
}: {
  title?: string;
  steps: ReactNode[];
  className?: string;
  collapsible?: boolean;
}) => {
  const stepsList = (
    <ol
      className={clsx(
        'mb-0 list-decimal space-y-1 pl-4 text-sm text-muted-foreground',
        collapsible ? 'mt-0' : 'mt-2'
      )}
    >
      {steps.map((step, index) => (
        <li key={index}>{step}</li>
      ))}
    </ol>
  );

  if (collapsible) {
    return (
      <details
        className={clsx(
          'group rounded-lg border border-border/80 bg-muted/20 open:bg-muted/35',
          className
        )}
      >
        <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground [&::-webkit-details-marker]:hidden">
          <Icon
            name="info"
            className="icon-wrapper h-3.5 w-3.5 shrink-0 opacity-70"
          />
          <span className="min-w-0 flex-1">{title}</span>
          <Icon
            name="chevronRight"
            className="icon-wrapper h-3.5 w-3.5 shrink-0 opacity-60 transition group-open:rotate-90"
          />
        </summary>
        <div className="border-t border-border/70 px-3 py-2.5">{stepsList}</div>
      </details>
    );
  }

  return (
    <div
      className={clsx(
        'rounded-lg border border-border bg-muted/40 px-4 py-3',
        className
      )}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      {stepsList}
    </div>
  );
};

const Integrations = () => {
  const { t, i18n } = useTranslation('integrations');
  const navigate = useNavigate();
  const billingPermission = usePermission('BILLING');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const columnListRef = useRef<HTMLDivElement>(null);
  const dragColumnIdRef = useRef<string | null>(null);
  const dropPlacementRef = useRef<'before' | 'after'>('before');
  const [activeIntegration, setActiveIntegration] =
    useState<IntegrationId>('eXPRES');
  const [activeStep, setActiveStep] = useState<'map' | 'export'>('map');
  const [uploadedFile, setUploadedFile] = useState<string>('');
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [fileCleared, setFileCleared] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(
    null
  );
  const [isDraftTemplate, setIsDraftTemplate] = useState(false);
  const [mappedDocumentName, setMappedDocumentName] = useState(
    t('template.defaultName')
  );

  const translateExpresLabel = useCallback(
    (column: Extract<ColumnLayoutItem, { kind: 'expres' }>) => {
      const trimmed = column.label.trim();
      const stockLabels = STOCK_EXPRES_LABELS[column.id];
      if (stockLabels && (!trimmed || stockLabels.includes(trimmed))) {
        return t(`mapper.fields.${column.id}`, {
          defaultValue: stockLabels[0]
        });
      }
      const destinationMatch = trimmed.match(
        /^(?:Destination|Destino|Назначение)\s+(\d+)$/i
      );
      if (destinationMatch) {
        return t('mapper.newDestination', {
          count: Number(destinationMatch[1])
        });
      }
      return column.label;
    },
    [t]
  );

  const localizeKnownExpresLabels = useCallback(
    (layout: ColumnLayoutItem[]): ColumnLayoutItem[] =>
      layout.map((column) =>
        column.kind === 'expres'
          ? { ...column, label: translateExpresLabel(column) }
          : column
      ),
    [translateExpresLabel]
  );

  const buildDefaultColumnLayout = (): ColumnLayoutItem[] =>
    localizeKnownExpresLabels(
      DEFAULT_COLUMN_LAYOUT.map((column) => ({ ...column }))
    );

  const translateCodeLabel = (code: string, fallback: string) =>
    t(`mapping.codes.${code}`, { defaultValue: fallback });

  const [columnLayout, setColumnLayout] = useState<ColumnLayoutItem[]>(() =>
    DEFAULT_COLUMN_LAYOUT.map((column) => ({ ...column }))
  );
  const [selectedCode, setSelectedCode] = useState('');
  const [draggingExpresCode, setDraggingExpresCode] = useState('');
  const [dragColumnId, setDragColumnId] = useState<string | null>(null);
  const [dropTargetColumnId, setDropTargetColumnId] = useState<string | null>(
    null
  );
  const [dropPlacement, setDropPlacement] = useState<'before' | 'after'>(
    'before'
  );
  const [clientFilter, setClientFilter] = useState<FilterOption | null>(null);
  const [dspFilter, setDspFilter] = useState<FilterOption | null>(null);
  const [filterMonth, setFilterMonth] = useState(() =>
    moment().startOf('month').toDate()
  );
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [exportMessage, setExportMessage] = useState('');
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [columnToRemove, setColumnToRemove] = useState<{
    id: string;
    label: string;
  } | null>(null);

  const { data: templates = [], isLoading: isTemplatesLoading } =
    useGeteXPRESTemplates(false);
  const saveTemplateMutation = useSaveeXPRESTemplate();
  const archiveTemplateMutation = useArchiveeXPRESTemplate();
  const mappedDocumentOptions = useMemo<FilterOption[]>(() => {
    const nameCounts = templates.reduce<Record<string, number>>(
      (counts, template) => {
        counts[template.name] = (counts[template.name] ?? 0) + 1;
        return counts;
      },
      {}
    );
    const nameIndexes: Record<string, number> = {};
    return templates.map((template) => {
      const duplicateCount = nameCounts[template.name] ?? 1;
      let label = template.name;
      if (duplicateCount > 1) {
        nameIndexes[template.name] = (nameIndexes[template.name] ?? 0) + 1;
        const columnCount = synthesizeColumnLayout(
          template.fieldMappings,
          template.columnLayout
        ).length;
        label = t('export.duplicateName', {
          name: template.name,
          index: nameIndexes[template.name],
          count: columnCount
        });
      }
      return { label, value: template.id };
    });
  }, [t, templates]);

  const startDateValue = toDateValue(startDate);
  const endDateValue = toDateValue(endDate);

  const hasInvalidDateRange = Boolean(
    startDateValue && endDateValue && startDateValue > endDateValue
  );
  const hasActiveFilters = Boolean(
    clientFilter || dspFilter || startDate || endDate
  );
  const isFullMonthRange = Boolean(
    startDate &&
    endDate &&
    moment(startDate).isSame(moment(startDate).startOf('month'), 'day') &&
    moment(endDate).isSame(moment(startDate).endOf('month'), 'day')
  );

  const applyFilterMonth = (month: Date) => {
    const start = moment(month).startOf('month').toDate();
    const end = moment(month).endOf('month').toDate();
    setFilterMonth(start);
    setStartDate(start);
    setEndDate(end);
  };

  const shiftFilterMonth = (delta: number) => {
    applyFilterMonth(moment(filterMonth).add(delta, 'month').toDate());
  };

  const clearAllFilters = () => {
    setClientFilter(null);
    setDspFilter(null);
    setStartDate(null);
    setEndDate(null);
    setFilterMonth(moment().startOf('month').toDate());
  };

  const dateOnlyFilters = useMemo(
    () => ({
      startDate: startDateValue || undefined,
      endDate: endDateValue || undefined
    }),
    [endDateValue, startDateValue]
  );
  const exportFilters = useMemo(
    () => ({
      'clientId[]': clientFilter?.value ? [clientFilter.value] : undefined,
      'dspId[]': dspFilter?.value ? [dspFilter.value] : undefined,
      ...dateOnlyFilters
    }),
    [clientFilter?.value, dateOnlyFilters, dspFilter?.value]
  );
  const exportQueryEnabled =
    activeIntegration === 'eXPRES' &&
    activeStep === 'export' &&
    !hasInvalidDateRange;
  const { data: optionSourceData, isLoading: isOptionSourceLoading } =
    useGeteXPRESExportRows(dateOnlyFilters, exportQueryEnabled);
  const {
    data: exportData,
    isLoading: isExportLoading,
    isError: isExportError,
    refetch: refetchExportRows
  } = useGeteXPRESExportRows(exportFilters, exportQueryEnabled);

  const clientOptions = useMemo<FilterOption[]>(() => {
    const byId = new Map<string, FilterOption>();
    for (const row of optionSourceData?.rows ?? []) {
      if (!row.clientId || byId.has(row.clientId)) continue;
      byId.set(row.clientId, {
        label: row.clientName || row.clientId,
        value: row.clientId
      });
    }
    return Array.from(byId.values()).sort((a, b) =>
      a.label.localeCompare(b.label)
    );
  }, [optionSourceData?.rows]);

  const dspOptions = useMemo<FilterOption[]>(() => {
    const byId = new Map<string, FilterOption>();
    for (const row of optionSourceData?.rows ?? []) {
      if (!row.dspId || byId.has(row.dspId)) continue;
      byId.set(row.dspId, {
        label: row.dspName || row.dspId,
        value: row.dspId
      });
    }
    return Array.from(byId.values()).sort((a, b) =>
      a.label.localeCompare(b.label)
    );
  }, [optionSourceData?.rows]);

  useEffect(() => {
    if (isOptionSourceLoading) return;
    if (
      clientFilter &&
      !clientOptions.some((option) => option.value === clientFilter.value)
    ) {
      setClientFilter(null);
    }
  }, [clientFilter, clientOptions, isOptionSourceLoading]);

  useEffect(() => {
    if (isOptionSourceLoading) return;
    if (
      dspFilter &&
      !dspOptions.some((option) => option.value === dspFilter.value)
    ) {
      setDspFilter(null);
    }
  }, [dspFilter, dspOptions, isOptionSourceLoading]);

  const filteredRows = exportData?.rows ?? [];
  const selectedTemplate =
    templates.find((template) => template.id === selectedTemplateId) ?? null;
  const savedColumnLayout = selectedTemplate
    ? localizeKnownExpresLabels(
        synthesizeColumnLayout(
          selectedTemplate.fieldMappings,
          selectedTemplate.columnLayout
        )
      )
    : [];
  const savedFieldMappings = fieldMappingsFromColumnLayout(savedColumnLayout);
  const billingDisplayTemplate =
    templates.find((template) => template.displayOnBilling) ?? null;
  const displayOnBilling = Boolean(billingDisplayTemplate);
  const mappedTemplateForBilling =
    (selectedTemplate && selectedTemplate.columnLayout?.length
      ? selectedTemplate
      : null) ??
    templates.find(
      (template) =>
        (template.columnLayout?.length ?? 0) > 0 ||
        Object.keys(template.fieldMappings).length > 0
    ) ??
    null;

  const usedDataFields = useMemo(
    () =>
      new Set(
        columnLayout
          .filter(
            (column): column is Extract<ColumnLayoutItem, { kind: 'data' }> =>
              column.kind === 'data'
          )
          .map((column) => column.field)
      ),
    [columnLayout]
  );
  const availableDataFields = DATA_FIELDS.filter(
    (field) => !usedDataFields.has(field.id)
  );

  useEffect(() => {
    if (!isDraftTemplate && !selectedTemplateId && templates[0]) {
      setSelectedTemplateId(templates[0].id);
      setMappedDocumentName(templates[0].name);
      setColumnLayout(
        localizeKnownExpresLabels(
          synthesizeColumnLayout(
            templates[0].fieldMappings,
            templates[0].columnLayout
          )
        )
      );
      setUploadedFile(templates[0].file?.name ?? '');
      setTemplateFile(null);
      setFileCleared(false);
    }
  }, [
    isDraftTemplate,
    localizeKnownExpresLabels,
    selectedTemplateId,
    templates
  ]);

  useEffect(() => {
    setColumnLayout((current) => localizeKnownExpresLabels(current));
    setMappedDocumentName((current) => {
      const trimmed = current.trim();
      if (!trimmed || STOCK_TEMPLATE_NAMES.includes(trimmed)) {
        return t('template.defaultName');
      }
      return current;
    });
    // Only re-localize stock labels when the UI language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally ignore localizeKnownExpresLabels identity
  }, [i18n.language, t]);

  const startNewTemplate = () => {
    setIsDraftTemplate(true);
    setSelectedTemplateId(null);
    setMappedDocumentName(t('template.defaultName'));
    setColumnLayout(buildDefaultColumnLayout());
    setUploadedFile('');
    setTemplateFile(null);
    setFileCleared(false);
    setExportMessage('');
  };

  const loadTemplate = (template: eXPRESTemplate) => {
    setIsDraftTemplate(false);
    setSelectedTemplateId(template.id);
    setMappedDocumentName(template.name);
    setColumnLayout(
      localizeKnownExpresLabels(
        synthesizeColumnLayout(template.fieldMappings, template.columnLayout)
      )
    );
    setUploadedFile(template.file?.name ?? '');
    setTemplateFile(null);
    setFileCleared(false);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setUploadedFile(file.name);
      setTemplateFile(file);
      setFileCleared(false);
      const nameWithoutExtension = file.name.replace(/\.[^/.]+$/, '').trim();
      if (nameWithoutExtension) {
        setMappedDocumentName(nameWithoutExtension);
      }
      setExportMessage('');
      event.target.value = '';
    }
  };

  const clearUploadedFile = () => {
    if (!billingPermission.canEdit) return;
    setUploadedFile('');
    setTemplateFile(null);
    setFileCleared(true);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setExportMessage('');
  };

  const handleDragStart = (event: DragEvent<HTMLDivElement>, code: string) => {
    event.dataTransfer.setData('text/x-eXPRES-code', code);
    event.dataTransfer.setData('text/plain', code);
    event.dataTransfer.effectAllowed = 'copy';
    setSelectedCode(code);
    setDraggingExpresCode(code);
    setDragColumnId(null);
  };

  const clearColumnDragState = () => {
    dragColumnIdRef.current = null;
    dropPlacementRef.current = 'before';
    setDragColumnId(null);
    setDropTargetColumnId(null);
    setDropPlacement('before');
  };

  const handleDragEnd = () => {
    setDraggingExpresCode('');
    setDropTargetColumnId(null);
  };

  const autoScrollDuringDrag = useCallback((clientY: number) => {
    const edge = 72;
    const speed = 22;
    if (clientY < edge) {
      window.scrollBy({ top: -speed, behavior: 'auto' });
    } else if (clientY > window.innerHeight - edge) {
      window.scrollBy({ top: speed, behavior: 'auto' });
    }

    const list = columnListRef.current;
    if (!list) return;
    const rect = list.getBoundingClientRect();
    if (clientY < rect.top + edge) {
      list.scrollTop -= speed;
    } else if (clientY > rect.bottom - edge) {
      list.scrollTop += speed;
    }
  }, []);

  useEffect(() => {
    if (!dragColumnId && !draggingExpresCode) return;
    const onDragOver = (event: globalThis.DragEvent) => {
      autoScrollDuringDrag(event.clientY);
    };
    document.addEventListener('dragover', onDragOver);
    return () => document.removeEventListener('dragover', onDragOver);
  }, [autoScrollDuringDrag, dragColumnId, draggingExpresCode]);

  const assignCode = (columnId: string, code: string) => {
    if (
      !billingPermission.canEdit ||
      !code ||
      !eXPRES_CODES.some((item) => item.code === code)
    ) {
      return false;
    }

    const target = columnLayout.find((column) => column.id === columnId);
    if (!target || target.kind !== 'expres') {
      toast.error(t('mapper.dropOnExpresOnly'));
      return false;
    }

    setColumnLayout((current) =>
      current.map((column) => {
        if (column.kind !== 'expres') return column;
        // A partner code can only fill one destination column at a time.
        if (column.id === columnId) return { ...column, code };
        if (column.code === code) return { ...column, code: null };
        return column;
      })
    );
    setSelectedCode('');
    setDraggingExpresCode('');
    setDropTargetColumnId(null);
    setExportMessage('');
    return true;
  };

  const readDroppedExpresCode = (event: DragEvent<HTMLElement>) => {
    const fromCustom = event.dataTransfer.getData('text/x-eXPRES-code').trim();
    if (eXPRES_CODES.some((item) => item.code === fromCustom)) {
      return fromCustom;
    }
    if (
      draggingExpresCode &&
      eXPRES_CODES.some((item) => item.code === draggingExpresCode)
    ) {
      return draggingExpresCode;
    }
    const fromPlain = event.dataTransfer.getData('text/plain').trim();
    return eXPRES_CODES.some((item) => item.code === fromPlain)
      ? fromPlain
      : '';
  };

  const handleDropCode = (event: DragEvent<HTMLElement>, columnId: string) => {
    event.preventDefault();
    event.stopPropagation();
    // Tall destination rows: drop on the dashed zone must still reorder columns.
    if (
      dragColumnIdRef.current ||
      event.dataTransfer.getData('text/x-column-id')
    ) {
      handleColumnDropReorder(event, columnId);
      return;
    }
    const code = readDroppedExpresCode(event);
    if (!code) {
      setDropTargetColumnId(null);
      return;
    }
    assignCode(columnId, code);
  };

  const updateColumnDropTarget = (
    event: DragEvent<HTMLElement>,
    columnId: string
  ) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    autoScrollDuringDrag(event.clientY);
    const rect = event.currentTarget.getBoundingClientRect();
    const place: 'before' | 'after' =
      event.clientY > rect.top + rect.height / 2 ? 'after' : 'before';
    dropPlacementRef.current = place;
    if (dropTargetColumnId !== columnId) {
      setDropTargetColumnId(columnId);
    }
    if (dropPlacement !== place) {
      setDropPlacement(place);
    }
  };

  const handleExpresDragOver = (
    event: DragEvent<HTMLElement>,
    columnId: string
  ) => {
    // Column reorder takes priority over code placement.
    if (dragColumnIdRef.current) {
      updateColumnDropTarget(event, columnId);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
    if (dropTargetColumnId !== columnId) {
      setDropTargetColumnId(columnId);
    }
  };

  const handleColumnKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
    columnId: string
  ) => {
    const code = selectedCode || draggingExpresCode;
    if (code && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      assignCode(columnId, code);
    }
  };

  const addDataField = (field: DataFieldId) => {
    if (!billingPermission.canEdit || usedDataFields.has(field)) return;
    setColumnLayout((current) => [...current, createDataColumn(field)]);
  };

  const addExpresColumn = () => {
    if (!billingPermission.canEdit) return;
    const count =
      columnLayout.filter((column) => column.kind === 'expres').length + 1;
    setColumnLayout((current) => [
      ...current,
      createExpresColumn(t('mapper.newDestination', { count }))
    ]);
  };

  const resetColumnLayout = () => {
    if (!billingPermission.canEdit) return;
    setColumnLayout(buildDefaultColumnLayout());
    setSelectedCode('');
    setDraggingExpresCode('');
    setDropTargetColumnId(null);
    setResetConfirmOpen(false);
    setExportMessage(t('mapper.resetDone'));
  };

  const requestRemoveColumn = (column: ColumnLayoutItem) => {
    setColumnToRemove({
      id: column.id,
      label:
        column.kind === 'expres'
          ? translateExpresLabel(column)
          : t(`mapper.dataFields.${column.field}`, {
              defaultValue: getColumnLabel(column)
            })
    });
  };

  const confirmRemoveColumn = () => {
    if (!columnToRemove) return;
    setColumnLayout((current) =>
      current.filter((column) => column.id !== columnToRemove.id)
    );
    setColumnToRemove(null);
  };

  const clearExpresCode = (columnId: string) => {
    setColumnLayout((current) =>
      current.map((column) =>
        column.id === columnId && column.kind === 'expres'
          ? { ...column, code: null }
          : column
      )
    );
  };

  const renameExpresColumn = (columnId: string, label: string) => {
    setColumnLayout((current) =>
      current.map((column) =>
        column.id === columnId && column.kind === 'expres'
          ? { ...column, label }
          : column
      )
    );
  };

  const reorderColumn = (fromIndex: number, toIndex: number) => {
    setColumnLayout((current) => moveColumn(current, fromIndex, toIndex));
  };

  const isRowDragBlockedTarget = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return false;
    // Keep rename/actions interactive; drag from anywhere else on the row.
    return Boolean(target.closest('button, input, select, textarea, a'));
  };

  const handleColumnDragStart = (
    event: DragEvent<HTMLElement>,
    columnId: string
  ) => {
    if (isRowDragBlockedTarget(event.target)) {
      event.preventDefault();
      return;
    }
    event.stopPropagation();
    dragColumnIdRef.current = columnId;
    dropPlacementRef.current = 'before';
    setDragColumnId(columnId);
    setDraggingExpresCode('');
    setDropTargetColumnId(null);
    setDropPlacement('before');
    event.dataTransfer.setData('text/x-column-id', columnId);
    event.dataTransfer.setData('text/plain', columnId);
    event.dataTransfer.effectAllowed = 'move';
  };

  const handleColumnDragOver = (
    event: DragEvent<HTMLElement>,
    columnId: string,
    isExpres: boolean
  ) => {
    if (dragColumnIdRef.current) {
      updateColumnDropTarget(event, columnId);
      return;
    }
    if (isExpres) {
      handleExpresDragOver(event, columnId);
    }
  };

  const handleColumnDropReorder = (
    event: DragEvent<HTMLElement>,
    targetId: string
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const expresCode = readDroppedExpresCode(event);
    if (expresCode && !dragColumnIdRef.current) {
      const target = columnLayout.find((column) => column.id === targetId);
      if (target?.kind === 'expres') {
        assignCode(targetId, expresCode);
        return;
      }
      toast.error(t('mapper.dropOnExpresOnly'));
      clearColumnDragState();
      return;
    }

    const sourceId =
      dragColumnIdRef.current ||
      event.dataTransfer.getData('text/x-column-id') ||
      '';
    const place = dropPlacementRef.current;
    clearColumnDragState();
    if (!sourceId || sourceId === targetId) return;
    setColumnLayout((current) =>
      moveColumnRelative(current, sourceId, targetId, place)
    );
    setExportMessage('');
  };

  const saveMapping = async () => {
    const fieldMappings = fieldMappingsFromColumnLayout(columnLayout);
    const layoutToSave = columnLayout.map((column) =>
      column.kind === 'expres'
        ? { ...column, label: translateExpresLabel(column) }
        : column
    );
    const shouldClearFile =
      fileCleared && !templateFile && Boolean(selectedTemplateId);
    const saved = await saveTemplateMutation.mutateAsync({
      id: selectedTemplateId ?? undefined,
      payload: {
        name: mappedDocumentName.trim() || t('template.defaultName'),
        fieldMappings,
        columnLayout: layoutToSave,
        displayOnBilling: selectedTemplate?.displayOnBilling,
        ...(shouldClearFile ? { clearFile: true } : {})
      },
      file: templateFile
    });
    const template = saved.data;
    setIsDraftTemplate(false);
    setSelectedTemplateId(template.id);
    setMappedDocumentName(template.name);
    setColumnLayout(
      localizeKnownExpresLabels(
        synthesizeColumnLayout(template.fieldMappings, template.columnLayout)
      )
    );
    setUploadedFile(template.file?.name ?? '');
    setTemplateFile(null);
    setFileCleared(false);
    setExportMessage(t('template.saved'));
  };

  const handleDisplayOnBillingChange = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const enabled = event.target.checked;
    if (!billingPermission.canEdit) {
      toast.error(t('displayOnBilling.permission'));
      return;
    }

    if (enabled) {
      if (!mappedTemplateForBilling) {
        toast.error(t('displayOnBilling.requiresMapping'));
        return;
      }
      try {
        await saveTemplateMutation.mutateAsync({
          id: mappedTemplateForBilling.id,
          payload: { displayOnBilling: true }
        });
        setExportMessage(t('displayOnBilling.enabled'));
      } catch {
        // toast handled by mutation helper
      }
      return;
    }

    const templateToClear = billingDisplayTemplate ?? mappedTemplateForBilling;
    if (!templateToClear) return;
    try {
      await saveTemplateMutation.mutateAsync({
        id: templateToClear.id,
        payload: { displayOnBilling: false }
      });
      setExportMessage(t('displayOnBilling.disabled'));
    } catch {
      // toast handled by mutation helper
    }
  };

  const exportRows = () => {
    const csv = buildeXPRESCsv(filteredRows, {
      fieldMappings: savedFieldMappings,
      columnLayout: savedColumnLayout
    });

    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' })
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'oregon-eXPRES-export.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportMessage(t('export.success', { count: filteredRows.length }));
  };

  const confirmArchive = async () => {
    if (!selectedTemplate) return;
    await archiveTemplateMutation.mutateAsync(selectedTemplate.id);
    setArchiveConfirmOpen(false);
    setIsDraftTemplate(false);
    setSelectedTemplateId(null);
    setMappedDocumentName(t('template.defaultName'));
    setColumnLayout(buildDefaultColumnLayout());
    setUploadedFile('');
    setTemplateFile(null);
    setFileCleared(false);
    setExportMessage(t('export.archived'));
  };

  return (
    <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
      <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div className="min-w-0">
            <div className="mb-2 inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {t('connected')}
            </div>
            <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
              {t('title')}
            </h1>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              {t('description')}
            </p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 md:max-w-sm dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
            {t('storageNote')}
          </div>
        </div>

        <HowItWorks
          title={t('overview.title')}
          steps={[
            t('overview.step1'),
            t('overview.step2'),
            t('overview.step3')
          ]}
        />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <p className="text-sm text-muted-foreground md:col-span-2">
          {t('partnerPrompt')}
        </p>

        <button
          type="button"
          aria-pressed={activeIntegration === 'eXPRES'}
          onClick={() => setActiveIntegration('eXPRES')}
          className={clsx(
            'cursor-pointer rounded-xl border bg-card p-4 text-left shadow-sm transition sm:p-5',
            activeIntegration === 'eXPRES'
              ? 'border-primary ring-2 ring-primary/15'
              : 'border-border hover:border-primary/50'
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-foreground">
                {t('partners.oregonExpres')}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('eXPRESDescription')}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
              {t('ready')}
            </span>
          </div>
        </button>

        <button
          type="button"
          aria-pressed={activeIntegration === 'paylocity'}
          onClick={() => setActiveIntegration('paylocity')}
          className={clsx(
            'cursor-pointer rounded-xl border bg-card p-4 text-left shadow-sm transition sm:p-5',
            activeIntegration === 'paylocity'
              ? 'border-primary ring-2 ring-primary/15'
              : 'border-border hover:border-primary/50'
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-foreground">
                {t('partners.paylocity')}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('paylocityDescription')}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
              {t('comingSoon')}
            </span>
          </div>
        </button>
      </section>

      {activeIntegration === 'paylocity' ? (
        <section className="rounded-xl border border-dashed border-border bg-card px-4 py-10 text-center sm:p-12">
          <h2 className="text-lg font-semibold text-foreground sm:text-xl">
            {t('paylocity.title')}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
            {t('paylocity.description')}
          </p>
          <Button
            variant="outline"
            parentClassName="mt-5 inline-block"
            onClick={() => setActiveIntegration('eXPRES')}
          >
            {t('paylocity.action')}
          </Button>
        </section>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-sm sm:px-5">
            <CheckboxField
              id="display-on-billing"
              label={t('displayOnBilling.label')}
              isChecked={displayOnBilling}
              onChange={handleDisplayOnBillingChange}
              isDisabled={
                !billingPermission.canEdit ||
                saveTemplateMutation.isPending ||
                (!displayOnBilling && !mappedTemplateForBilling)
              }
              labelClass="text-sm font-medium text-foreground"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {billingDisplayTemplate
                ? isDraftTemplate ||
                  (selectedTemplate &&
                    selectedTemplate.id !== billingDisplayTemplate.id)
                  ? t('displayOnBilling.activeTemplate', {
                      name: billingDisplayTemplate.name
                    })
                  : t('displayOnBilling.help')
                : t('displayOnBilling.help')}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={t('workflowLabel')}
            className="flex gap-2 overflow-x-auto border-b border-border"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeStep === 'map'}
              onClick={() => setActiveStep('map')}
              className={clsx(
                'cursor-pointer whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition sm:px-4',
                activeStep === 'map'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t('tabs.map')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeStep === 'export'}
              onClick={() => setActiveStep('export')}
              className={clsx(
                'cursor-pointer whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition sm:px-4',
                activeStep === 'export'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t('tabs.export')}
            </button>
          </div>

          {activeStep === 'map' ? (
            <div className="grid min-w-0 gap-4 sm:gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] xl:items-start">
              <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
                <section className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-foreground sm:text-lg">
                        {t('template.title')}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {t('template.info')}
                      </p>
                    </div>
                    {billingPermission.canEdit && (
                      <Button
                        variant="outline"
                        className="w-full px-3! py-2! text-xs sm:w-auto"
                        parentClassName="w-full sm:w-auto sm:shrink-0"
                        onClick={startNewTemplate}
                        tooltip={t('template.newInfo')}
                      >
                        {t('template.new')}
                      </Button>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t('template.newInfo')}
                  </p>
                  <InputField
                    type="text"
                    label={t('template.name')}
                    value={mappedDocumentName}
                    onChange={(event) =>
                      setMappedDocumentName(event.target.value)
                    }
                    isDisabled={!billingPermission.canEdit}
                    parentClassName="mt-4"
                    placeholder={t('template.defaultName')}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    aria-label={t('template.uploadLabel')}
                    accept=".pdf,.csv,.xls,.xlsx"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <div className="mt-4 flex items-stretch gap-2">
                    <button
                      type="button"
                      disabled={!billingPermission.canEdit}
                      onClick={() => fileInputRef.current?.click()}
                      className="min-w-0 flex-1 cursor-pointer rounded-lg border-2 border-dashed border-border p-4 text-center transition hover:border-primary disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className="block break-all text-sm font-medium text-foreground">
                        {uploadedFile || t('template.upload')}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {t('template.uploadFormats')}
                      </span>
                    </button>
                    {uploadedFile && billingPermission.canEdit && (
                      <Tooltip
                        content={<>{t('template.clearFileInfo')}</>}
                        placement="top"
                        delay={[250, 0]}
                      >
                        <span className="inline-flex self-center">
                          <Button
                            variant="outline"
                            className="cursor-pointer px-2! py-1.5!"
                            parentClassName="inline-flex"
                            aria-label={t('template.clearFile')}
                            isIconFirst
                            icon={
                              <Icon
                                name="clear"
                                className="icon-wrapper h-3.5 w-3.5"
                              />
                            }
                            onClick={clearUploadedFile}
                          />
                        </span>
                      </Tooltip>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t('template.uploadInfo')}
                  </p>
                  {!billingPermission.canEdit && (
                    <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
                      {t('template.permission')}
                    </p>
                  )}
                </section>

                <section className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
                  <h2 className="text-base font-semibold text-foreground sm:text-lg">
                    {t('mapping.title')}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t('mapping.description')}
                  </p>
                  <div className="mt-4 overflow-hidden rounded-lg border border-border">
                    <div className="grid grid-cols-[72px_1fr] gap-2 bg-muted/60 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:grid-cols-[110px_1fr] sm:px-4">
                      <span>{t('mapping.external')}</span>
                      <span>{t('mapping.internal')}</span>
                    </div>
                    {eXPRES_CODES.map((item) => (
                      <div
                        key={item.code}
                        role="button"
                        tabIndex={billingPermission.canEdit ? 0 : -1}
                        draggable={billingPermission.canEdit}
                        aria-pressed={selectedCode === item.code}
                        onClick={() =>
                          billingPermission.canEdit &&
                          setSelectedCode((current) =>
                            current === item.code ? '' : item.code
                          )
                        }
                        onKeyDown={(event) => {
                          if (
                            billingPermission.canEdit &&
                            (event.key === 'Enter' || event.key === ' ')
                          ) {
                            event.preventDefault();
                            setSelectedCode((current) =>
                              current === item.code ? '' : item.code
                            );
                          }
                        }}
                        onDragStart={(event) =>
                          handleDragStart(event, item.code)
                        }
                        onDragEnd={handleDragEnd}
                        className={clsx(
                          'grid grid-cols-[72px_1fr] items-center gap-2 border-t border-border px-3 py-3 text-sm sm:grid-cols-[110px_1fr] sm:px-4',
                          billingPermission.canEdit
                            ? 'cursor-grab active:cursor-grabbing'
                            : 'cursor-not-allowed',
                          (selectedCode === item.code ||
                            draggingExpresCode === item.code) &&
                            'bg-primary/5 ring-inset ring-2 ring-primary'
                        )}
                        title={
                          billingPermission.canEdit
                            ? t('mapping.dragTitle')
                            : t('mapping.permissionTitle')
                        }
                      >
                        <span className="w-fit rounded-md bg-primary/10 px-3 py-1.5 font-semibold text-primary">
                          {item.code}
                        </span>
                        <span className="min-w-0 break-words text-foreground">
                          {translateCodeLabel(item.code, item.internalValue)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <HowItWorks
                    title={t('mapping.helpTitle')}
                    steps={[
                      t('mapping.help1'),
                      t('mapping.help2'),
                      t('mapping.help3')
                    ]}
                  />
                </section>
              </div>

              <section className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-foreground sm:text-lg">
                      {t('mapper.title')}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t('mapper.info')}
                    </p>
                  </div>
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:shrink-0">
                    {billingPermission.canEdit && (
                      <Button
                        variant="outline"
                        className="w-full px-3! py-2! text-xs sm:w-auto"
                        parentClassName="w-full sm:w-auto"
                        onClick={() => setResetConfirmOpen(true)}
                        tooltip={t('mapper.resetInfo')}
                      >
                        {t('mapper.reset')}
                      </Button>
                    )}
                    <Button
                      variant="filled"
                      className="w-full px-3! py-2! text-xs sm:w-auto"
                      parentClassName="w-full sm:w-auto"
                      onClick={() => void saveMapping()}
                      isLoading={saveTemplateMutation.isPending}
                      isDisabled={
                        !billingPermission.canEdit ||
                        saveTemplateMutation.isPending ||
                        columnLayout.length === 0
                      }
                      tooltip={t('mapper.saveInfo')}
                    >
                      {t('mapper.save')}
                    </Button>
                  </div>
                </div>
                {billingPermission.canEdit && (
                  <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                    <p>{t('mapper.resetInfo')}</p>
                    <p>{t('mapper.saveInfo')}</p>
                  </div>
                )}

                <HowItWorks
                  title={t('mapper.helpTitle')}
                  steps={[
                    t('mapper.help1'),
                    t('mapper.help2'),
                    t('mapper.help3')
                  ]}
                />

                {billingPermission.canEdit && (
                  <div className="mt-4 space-y-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t('mapper.addDataFields')}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t('mapper.addDataFieldsInfo')}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {availableDataFields.length === 0 ? (
                          <span className="text-xs text-muted-foreground">
                            {t('mapper.allDataFieldsAdded')}
                          </span>
                        ) : (
                          availableDataFields.map((field) => (
                            <Button
                              key={field.id}
                              variant="outline"
                              className="px-2.5! py-1.5! text-xs"
                              onClick={() => addDataField(field.id)}
                            >
                              +{' '}
                              {t(`mapper.dataFields.${field.id}`, {
                                defaultValue: field.label
                              })}
                            </Button>
                          ))
                        )}
                      </div>
                    </div>
                    <div>
                      <Button
                        variant="outline"
                        className="px-3! py-2! text-xs"
                        onClick={addExpresColumn}
                        tooltip={t('mapper.addExpresColumnInfo')}
                      >
                        {t('mapper.addExpresColumn')}
                      </Button>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t('mapper.addExpresColumnInfo')}
                      </p>
                    </div>
                  </div>
                )}

                <div className="mt-5 rounded-lg border border-border bg-muted/30 p-3 sm:p-5">
                  <div className="mx-auto max-w-3xl rounded-md border border-border bg-card p-4 text-foreground shadow-sm sm:p-6">
                    <div className="border-b border-border pb-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                        {t('partners.oregonExpres')}
                      </p>
                      <h3 className="mt-1 text-lg font-bold sm:text-xl">
                        {t('mapper.reportTitle')}
                      </h3>
                      <p className="mt-1 break-all text-xs text-muted-foreground">
                        {uploadedFile || t('mapper.mockTemplate')}
                      </p>
                    </div>

                    <p className="mt-5 text-sm font-semibold">
                      {t('mapper.sheetPrompt')}
                    </p>

                    <div
                      ref={columnListRef}
                      className="mt-3 max-h-[min(32rem,55vh)] space-y-2 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] pr-1.5 scrollbar-thin-v"
                      onDragOver={(event) => {
                        if (!dragColumnIdRef.current) return;
                        event.preventDefault();
                        autoScrollDuringDrag(event.clientY);
                      }}
                    >
                      {columnLayout.length === 0 && (
                        <div className="rounded-lg border border-dashed border-border px-3 py-8 text-center">
                          <p className="text-sm text-muted-foreground">
                            {t('mapper.emptySheet')}
                          </p>
                          {billingPermission.canEdit && (
                            <Button
                              variant="outline"
                              className="mt-3 px-3! py-2! text-xs"
                              parentClassName="inline-flex"
                              onClick={() => setResetConfirmOpen(true)}
                            >
                              {t('mapper.reset')}
                            </Button>
                          )}
                        </div>
                      )}
                      {columnLayout.map((column, index) => {
                        const isDraggingRow = dragColumnId === column.id;
                        const isDropTarget =
                          Boolean(dragColumnId) &&
                          dropTargetColumnId === column.id &&
                          dragColumnId !== column.id;
                        const showDropBefore =
                          isDropTarget && dropPlacement === 'before';
                        const showDropAfter =
                          isDropTarget && dropPlacement === 'after';
                        const isCodeDropTarget =
                          !dragColumnId &&
                          column.kind === 'expres' &&
                          (dropTargetColumnId === column.id ||
                            (Boolean(selectedCode) && !column.code));

                        return (
                          <div
                            key={column.id}
                            draggable={billingPermission.canEdit}
                            onDragStart={(event) =>
                              handleColumnDragStart(event, column.id)
                            }
                            onDragEnd={clearColumnDragState}
                            onDragOver={(event) =>
                              handleColumnDragOver(
                                event,
                                column.id,
                                column.kind === 'expres'
                              )
                            }
                            onDrop={(event) =>
                              handleColumnDropReorder(event, column.id)
                            }
                            aria-label={
                              billingPermission.canEdit
                                ? t('mapper.reorderHandle')
                                : undefined
                            }
                            className={clsx(
                              'relative flex flex-col gap-2 rounded-lg border-2 p-3',
                              billingPermission.canEdit &&
                                'cursor-grab active:cursor-grabbing',
                              isDraggingRow && 'opacity-40',
                              showDropBefore &&
                                "before:absolute before:inset-x-2 before:-top-1 before:z-10 before:h-1 before:rounded-full before:bg-foreground before:content-['']",
                              showDropAfter &&
                                "after:absolute after:inset-x-2 after:-bottom-1 after:z-10 after:h-1 after:rounded-full after:bg-foreground after:content-['']",
                              !isDropTarget &&
                                column.kind === 'expres' &&
                                (isCodeDropTarget
                                  ? 'border-primary bg-primary/10'
                                  : column.code
                                    ? 'border-primary bg-primary/5'
                                    : 'border-dashed border-border bg-muted/40'),
                              !isDropTarget &&
                                column.kind === 'data' &&
                                'border-border bg-muted/40',
                              isDropTarget && 'border-border bg-muted/20'
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              {billingPermission.canEdit && (
                                <span
                                  className="pointer-events-none shrink-0 rounded border border-border px-2 py-1 text-xs text-muted-foreground"
                                  aria-hidden
                                >
                                  ⋮⋮
                                </span>
                              )}
                              <div className="flex min-w-0 flex-1 items-center gap-2">
                                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                  {index + 1}
                                </span>
                                {column.kind === 'data' ? (
                                  <span className="truncate text-sm font-medium text-foreground">
                                    {t(`mapper.dataFields.${column.field}`, {
                                      defaultValue: getColumnLabel(column)
                                    })}
                                  </span>
                                ) : (
                                  <input
                                    type="text"
                                    value={translateExpresLabel(column)}
                                    disabled={!billingPermission.canEdit}
                                    draggable={false}
                                    onDragStart={(event) =>
                                      event.preventDefault()
                                    }
                                    onChange={(event) =>
                                      renameExpresColumn(
                                        column.id,
                                        event.target.value
                                      )
                                    }
                                    className="min-w-0 flex-1 cursor-text rounded border border-border bg-background px-2 py-1 text-sm font-medium text-foreground disabled:opacity-60"
                                    aria-label={t('mapper.destinationLabel')}
                                  />
                                )}
                              </div>
                              {billingPermission.canEdit && (
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <Tooltip
                                    content={<>{t('mapper.moveUpInfo')}</>}
                                    placement="top"
                                    delay={[250, 0]}
                                  >
                                    <span className="inline-flex">
                                      <Button
                                        variant="outline"
                                        className="cursor-pointer px-2! py-1.5!"
                                        parentClassName="inline-flex"
                                        isDisabled={index === 0}
                                        aria-label={t('mapper.moveUp')}
                                        isIconFirst
                                        icon={
                                          <Icon
                                            name="arrowup"
                                            className="icon-wrapper h-3.5 w-3.5"
                                          />
                                        }
                                        onClick={() =>
                                          reorderColumn(index, index - 1)
                                        }
                                      />
                                    </span>
                                  </Tooltip>
                                  <Tooltip
                                    content={<>{t('mapper.moveDownInfo')}</>}
                                    placement="top"
                                    delay={[250, 0]}
                                  >
                                    <span className="inline-flex">
                                      <Button
                                        variant="outline"
                                        className="cursor-pointer px-2! py-1.5!"
                                        parentClassName="inline-flex"
                                        isDisabled={
                                          index === columnLayout.length - 1
                                        }
                                        aria-label={t('mapper.moveDown')}
                                        isIconFirst
                                        icon={
                                          <Icon
                                            name="arrowdown"
                                            className="icon-wrapper h-3.5 w-3.5"
                                          />
                                        }
                                        onClick={() =>
                                          reorderColumn(index, index + 1)
                                        }
                                      />
                                    </span>
                                  </Tooltip>
                                  {column.kind === 'expres' && column.code && (
                                    <Tooltip
                                      content={<>{t('mapper.clearCodeInfo')}</>}
                                      placement="top"
                                      delay={[250, 0]}
                                    >
                                      <span className="inline-flex">
                                        <Button
                                          variant="outline"
                                          className="cursor-pointer px-2! py-1.5!"
                                          parentClassName="inline-flex"
                                          aria-label={t('mapper.clearCode')}
                                          isIconFirst
                                          icon={
                                            <Icon
                                              name="clear"
                                              className="icon-wrapper h-3.5 w-3.5"
                                            />
                                          }
                                          onClick={() =>
                                            clearExpresCode(column.id)
                                          }
                                        />
                                      </span>
                                    </Tooltip>
                                  )}
                                  <Tooltip
                                    content={<>{t('mapper.removeInfo')}</>}
                                    placement="top"
                                    delay={[250, 0]}
                                  >
                                    <span className="inline-flex">
                                      <Button
                                        variant="danger"
                                        className="cursor-pointer px-2! py-1.5!"
                                        parentClassName="inline-flex"
                                        aria-label={t('mapper.remove')}
                                        isIconFirst
                                        icon={
                                          <Icon
                                            name="trash2"
                                            className="icon-wrapper h-3.5 w-3.5 text-white"
                                          />
                                        }
                                        onClick={() =>
                                          requestRemoveColumn(column)
                                        }
                                      />
                                    </span>
                                  </Tooltip>
                                </div>
                              )}
                            </div>
                            {column.kind === 'expres' && (
                              <div
                                role="button"
                                tabIndex={
                                  billingPermission.canEdit &&
                                  (selectedCode || draggingExpresCode)
                                    ? 0
                                    : -1
                                }
                                aria-label={t('mapper.mapAria', {
                                  code:
                                    selectedCode ||
                                    draggingExpresCode ||
                                    t('mapper.aCode'),
                                  field: column.label
                                })}
                                onDragOver={(event) =>
                                  handleExpresDragOver(event, column.id)
                                }
                                onDrop={(event) =>
                                  handleDropCode(event, column.id)
                                }
                                onClick={() => {
                                  const code =
                                    selectedCode || draggingExpresCode;
                                  if (code) assignCode(column.id, code);
                                }}
                                onKeyDown={(event) =>
                                  handleColumnKeyDown(event, column.id)
                                }
                                className={clsx(
                                  'flex min-h-14 w-full items-center justify-center rounded border-2 border-dashed px-2 text-center transition',
                                  dropTargetColumnId === column.id &&
                                    !dragColumnId
                                    ? 'border-primary bg-primary/15'
                                    : 'border-border',
                                  (selectedCode || draggingExpresCode) &&
                                    !dragColumnId &&
                                    billingPermission.canEdit &&
                                    'cursor-pointer hover:border-primary'
                                )}
                              >
                                {column.code ? (
                                  <span className="rounded bg-primary px-3 py-1 text-sm font-bold text-primary-foreground">
                                    {column.code}
                                  </span>
                                ) : (
                                  <span className="text-xs text-muted-foreground">
                                    {selectedCode || draggingExpresCode
                                      ? t('mapper.clickOrDrop', {
                                          code:
                                            selectedCode || draggingExpresCode
                                        })
                                      : t('mapper.dropHere')}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          ) : (
            <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
              <section className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {t('export.mappedDocument')}
                    </p>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Select
                        aria-label={t('export.selectAria')}
                        parentClassName="w-full sm:max-w-md"
                        options={mappedDocumentOptions}
                        value={
                          mappedDocumentOptions.find(
                            (option) => option.value === selectedTemplateId
                          ) ?? null
                        }
                        onChange={(option) => {
                          const id = (option as FilterOption | null)?.value;
                          const template = templates.find(
                            (candidate) => candidate.id === id
                          );
                          if (template) loadTemplate(template);
                        }}
                        isLoading={isTemplatesLoading}
                        placeholder={t('export.noTemplates')}
                        isSearchable={false}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        {selectedTemplate && billingPermission.canEdit && (
                          <Tooltip
                            content={<>{t('export.archiveInfo')}</>}
                            placement="top"
                            delay={[250, 0]}
                          >
                            <span className="inline-flex">
                              <Button
                                variant="danger"
                                className="cursor-pointer px-2! py-1.5!"
                                parentClassName="inline-flex"
                                aria-label={t('export.archiveDocument')}
                                isIconFirst
                                icon={
                                  <Icon
                                    name="archive"
                                    className="icon-wrapper h-3.5 w-3.5 text-white"
                                  />
                                }
                                onClick={() => setArchiveConfirmOpen(true)}
                                isDisabled={archiveTemplateMutation.isPending}
                                isLoading={archiveTemplateMutation.isPending}
                              />
                            </span>
                          </Tooltip>
                        )}
                        <Tooltip
                          content={<>{t('export.showArchivedInfo')}</>}
                          placement="top"
                          delay={[250, 0]}
                        >
                          <span className="inline-flex">
                            <Button
                              variant="outline"
                              className="px-3! py-2! text-xs"
                              isIconFirst
                              icon={
                                <Icon
                                  name="archive"
                                  className="icon-wrapper h-3.5 w-3.5"
                                />
                              }
                              onClick={() =>
                                navigate(
                                  ROUTES.ADMIN_INTEGRATIONS_ARCHIVED.path
                                )
                              }
                            >
                              {t('export.showArchived')}
                            </Button>
                          </span>
                        </Tooltip>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {selectedTemplate
                        ? t('export.savedFields', {
                            count: savedColumnLayout.length
                          })
                        : t('export.createFirst')}
                    </p>
                  </div>
                  <Tooltip
                    content={<>{t('export.editMappingInfo')}</>}
                    placement="top"
                    delay={[250, 0]}
                  >
                    <span className="inline-flex w-full sm:w-auto">
                      <Button
                        variant="outline"
                        className="w-full px-3! py-2! text-xs sm:w-auto"
                        parentClassName="w-full sm:w-auto sm:shrink-0"
                        onClick={() => setActiveStep('map')}
                      >
                        {selectedTemplate
                          ? t('export.editMapping')
                          : t('export.createMapping')}
                      </Button>
                    </span>
                  </Tooltip>
                </div>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t('export.filtersTitle')}
                  </p>
                  <div
                    className={clsx(
                      'inline-flex items-center gap-0.5 self-start rounded-lg border bg-card px-1 py-1 text-sm font-semibold text-foreground sm:self-auto',
                      isFullMonthRange
                        ? 'border-foreground/25 ring-1 ring-foreground/10'
                        : 'border-border'
                    )}
                    role="group"
                    aria-label={t('export.monthFilterAria')}
                  >
                    <button
                      type="button"
                      className="flex size-8 cursor-pointer items-center justify-center rounded-md hover:bg-muted"
                      aria-label={t('export.previousMonth')}
                      onClick={() => shiftFilterMonth(-1)}
                    >
                      <Icon
                        name="arrowLeft"
                        className="icon-wrapper h-3.5 w-3.5 text-foreground"
                      />
                    </button>
                    <button
                      type="button"
                      className="min-w-38 cursor-pointer rounded-md px-2 py-1.5 text-center hover:bg-muted"
                      onClick={() => applyFilterMonth(filterMonth)}
                      title={t('export.applyMonth')}
                    >
                      {moment(filterMonth).format('MMMM YYYY')}
                    </button>
                    <button
                      type="button"
                      className="flex size-8 cursor-pointer items-center justify-center rounded-md hover:bg-muted"
                      aria-label={t('export.nextMonth')}
                      onClick={() => shiftFilterMonth(1)}
                    >
                      <Icon
                        name="chevronRight"
                        className="icon-wrapper h-3.5 w-3.5 text-foreground"
                      />
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <Select
                    label={t('export.client')}
                    placeholder={t('export.allClients')}
                    options={clientOptions}
                    value={clientFilter}
                    onChange={(selected) =>
                      setClientFilter((selected as FilterOption | null) ?? null)
                    }
                    isClearable
                    isLoading={isOptionSourceLoading}
                    noOptionsMessage={() => t('export.noFilterOptions')}
                  />
                  <Select
                    label={t('export.dsp')}
                    placeholder={t('export.allDsps')}
                    options={dspOptions}
                    value={dspFilter}
                    onChange={(selected) =>
                      setDspFilter((selected as FilterOption | null) ?? null)
                    }
                    isClearable
                    isLoading={isOptionSourceLoading}
                    noOptionsMessage={() => t('export.noFilterOptions')}
                  />
                  <CustomDatePicker
                    label={t('export.startDate')}
                    selected={startDate}
                    onChange={(date) => {
                      const next = date
                        ? date instanceof Date
                          ? date
                          : new Date(date)
                        : null;
                      setStartDate(next);
                      if (next) {
                        setFilterMonth(moment(next).startOf('month').toDate());
                      }
                    }}
                    placeholderText={t('export.anyStartDate')}
                    isClearable
                  />
                  <CustomDatePicker
                    label={t('export.endDate')}
                    selected={endDate}
                    onChange={(date) => {
                      const next = date
                        ? date instanceof Date
                          ? date
                          : new Date(date)
                        : null;
                      setEndDate(next);
                      if (next && !startDate) {
                        setFilterMonth(moment(next).startOf('month').toDate());
                      }
                    }}
                    placeholderText={t('export.anyEndDate')}
                    isClearable
                  />
                </div>
                {hasInvalidDateRange && (
                  <p className="mt-2 text-sm text-red-600 dark:text-red-300">
                    {t('export.invalidRange')}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {hasActiveFilters && (
                    <Button
                      variant="outline"
                      className="px-3! py-2! text-xs"
                      parentClassName="inline-flex"
                      onClick={clearAllFilters}
                    >
                      {t('export.clearFilters')}
                    </Button>
                  )}
                  <HowItWorks
                    className="mt-0 w-full sm:w-auto sm:min-w-72 sm:flex-1"
                    collapsible
                    title={t('export.filterHelpTitle')}
                    steps={[
                      t('export.filterHelp1'),
                      t('export.filterHelp2'),
                      t('export.filterHelp3')
                    ]}
                  />
                </div>
              </section>

              <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                <div className="flex flex-col justify-between gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:px-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-foreground sm:text-lg">
                        {t('export.preview')}
                      </h2>
                      {!isExportLoading && !isExportError && (
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                          {t('export.matchingRecords', {
                            count: filteredRows.length
                          })}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {isExportLoading
                        ? t('export.loadingMatches')
                        : t('export.scrollHint')}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    className="w-full border-foreground bg-foreground px-4! py-2.5! text-sm font-semibold text-background hover:bg-foreground/90 hover:brightness-100 sm:w-auto disabled:border-border disabled:bg-muted disabled:text-muted-foreground"
                    parentClassName="w-full sm:w-auto sm:shrink-0"
                    onClick={exportRows}
                    isDisabled={
                      !billingPermission.canCreate ||
                      !selectedTemplate ||
                      savedColumnLayout.length === 0 ||
                      filteredRows.length === 0 ||
                      hasInvalidDateRange ||
                      isExportLoading ||
                      isExportError
                    }
                  >
                    {t('export.download')}
                  </Button>
                </div>

                <div className="space-y-3 px-4 py-4 sm:px-5 sm:py-5">
                  <HowItWorks
                    className="mt-0"
                    collapsible
                    title={t('export.helpTitle')}
                    steps={[
                      t('export.help1'),
                      t('export.help2'),
                      t('export.help3')
                    ]}
                  />
                  {exportData && exportData.unclassifiedCount > 0 && (
                    <div
                      role="status"
                      className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"
                    >
                      {t('export.omitted', {
                        count: exportData.unclassifiedCount
                      })}
                    </div>
                  )}
                  {isExportError && (
                    <div
                      role="alert"
                      className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between dark:border-red-900 dark:bg-red-950 dark:text-red-100"
                    >
                      <span>{t('export.loadError')}</span>
                      <button
                        type="button"
                        onClick={() => void refetchExportRows()}
                        className="cursor-pointer font-semibold underline"
                      >
                        {t('export.tryAgain')}
                      </button>
                    </div>
                  )}
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full min-w-225 text-left text-sm">
                      <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">{t('export.client')}</th>
                          <th className="px-4 py-3">{t('export.date')}</th>
                          <th className="px-4 py-3">{t('export.dsp')}</th>
                          <th className="px-4 py-3">
                            {t('export.externalValue')}
                          </th>
                          <th className="px-4 py-3">
                            {t('export.internalValue')}
                          </th>
                          <th className="px-4 py-3">
                            {t('export.mappedDestination')}
                          </th>
                          <th className="px-4 py-3">{t('export.units')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {isExportLoading && (
                          <tr className="border-t border-border">
                            <td
                              colSpan={7}
                              className="px-4 py-8 text-center text-sm text-muted-foreground"
                            >
                              {t('export.loadingRows')}
                            </td>
                          </tr>
                        )}
                        {!isExportLoading &&
                          !isExportError &&
                          filteredRows.length === 0 && (
                            <tr className="border-t border-border">
                              <td
                                colSpan={7}
                                className="px-4 py-8 text-center text-sm text-muted-foreground"
                              >
                                {t('export.empty')}
                              </td>
                            </tr>
                          )}
                        {filteredRows.map((row) => {
                          const destinationColumn = savedColumnLayout.find(
                            (
                              column
                            ): column is Extract<
                              ColumnLayoutItem,
                              { kind: 'expres' }
                            > =>
                              column.kind === 'expres' &&
                              column.code === row.externalValue
                          );
                          const destination = destinationColumn
                            ? translateExpresLabel(destinationColumn)
                            : getMappedDestination(
                                row.externalValue,
                                savedColumnLayout
                              );
                          return (
                            <tr
                              key={`${row.visitId}-${row.rowType}-${row.externalValue}`}
                              className="border-t border-border"
                            >
                              <td className="px-4 py-3 font-medium text-foreground">
                                {row.clientName}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {row.date}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {row.dspName}
                              </td>
                              <td className="px-4 py-3">
                                <span className="rounded bg-primary/10 px-2 py-1 font-semibold text-primary">
                                  {row.externalValue}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {translateCodeLabel(
                                  row.externalValue,
                                  row.internalValue
                                )}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {destination || (
                                  <span className="text-amber-700 dark:text-amber-300">
                                    {t('export.notMapped')}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {row.units}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
                {!billingPermission.canCreate && (
                  <p className="border-t border-border px-4 py-3 text-xs text-amber-700 sm:px-5 dark:text-amber-300">
                    {t('export.permission')}
                  </p>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {exportMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
        >
          {exportMessage}
        </div>
      )}

      <ConfirmationModal
        isOpen={archiveConfirmOpen}
        onClose={() => setArchiveConfirmOpen(false)}
        onConfirm={() => void confirmArchive()}
        title={t('export.archiveTitle')}
        description={t('export.archiveConfirm')}
        confirmButtonText={t('export.archiveDocument')}
        cancelButtonText={t('export.cancel')}
        confirmButtonVariant="danger"
        isLoading={archiveTemplateMutation.isPending}
        iconName="archive"
      />

      <ConfirmationModal
        isOpen={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={resetColumnLayout}
        title={t('mapper.resetTitle')}
        description={t('mapper.resetConfirm')}
        confirmButtonText={t('mapper.reset')}
        cancelButtonText={t('export.cancel')}
        confirmButtonVariant="danger"
        iconName="alerttriangle"
      />

      <ConfirmationModal
        isOpen={Boolean(columnToRemove)}
        onClose={() => setColumnToRemove(null)}
        onConfirm={confirmRemoveColumn}
        title={t('mapper.removeTitle')}
        description={t('mapper.removeConfirm', {
          name: columnToRemove?.label ?? ''
        })}
        confirmButtonText={t('mapper.remove')}
        cancelButtonText={t('export.cancel')}
        confirmButtonVariant="danger"
        iconName="delete"
      />
    </div>
  );
};

export default Integrations;
