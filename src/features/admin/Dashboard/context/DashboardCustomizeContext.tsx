import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode
} from 'react';

import {
  useGetDashboardLayout,
  useGetDashboardWidgetCatalog,
  useResetDashboardUserLayout,
  useResetManagedUserDashboardLayout,
  useSaveDashboardOrgDefaultLayout,
  useSaveDashboardUserLayout,
  useSaveManagedRoleDashboardLayout,
  useSaveManagedUserDashboardLayout
} from '@api/dashboard';
import { USER_ROLE, effectiveAdminPortalRoleSlug } from '@api/types/user.dto';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  useSensor,
  useSensors
} from '@dnd-kit/core';
import { toast } from '@lib/Common/Toast/toast';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useTranslation } from 'react-i18next';

import QuickActionsCustomizeConfirmModal from '../components/QuickActionsCustomizeConfirmModal';
import { ADMIN_DASHBOARD_WIDGET_KEYS } from '../components/widgets/widgetRegistry';
import {
  applyDashboardDrop,
  applyPaletteDrop,
  isPaletteDragId,
  parseDropTarget,
  parsePaletteDragId,
  reindexWidgets,
  sortWidgetsByOrder
} from '../utils/dashboardGridLayout';

import type {
  AdminDashboardManagedLayoutDTO,
  AdminDashboardWidgetCatalogItemDTO,
  AdminDashboardWidgetKey,
  AdminDashboardLayoutSource,
  AdminDashboardWidgetPlacementDTO
} from '@api/types/dashboard.dto';

export type QuickActionToggleRequest = {
  path: string;
  mode: 'disable' | 'enable';
};

export type DashboardManageTarget = {
  kind: 'role' | 'user';
  label: string;
  roleSlug: string;
  userId?: string;
  source: AdminDashboardLayoutSource;
};

type DashboardCustomizeContextValue = {
  isCustomizeMode: boolean;
  manageTarget: DashboardManageTarget | null;
  draftWidgets: AdminDashboardWidgetPlacementDTO[];
  catalogWidgets: AdminDashboardWidgetCatalogItemDTO[];
  activeDragId: string | null;
  overDragId: string | null;
  isDragSession: boolean;
  isSaving: boolean;
  canManageOrgDefault: boolean;
  layoutSource: AdminDashboardLayoutSource;
  widgetLabels: Record<AdminDashboardWidgetKey, string>;
  activeWidgetKeys: Set<AdminDashboardWidgetKey>;
  enterCustomizeMode: () => void;
  enterManageCustomize: (layout: AdminDashboardManagedLayoutDTO) => void;
  exitCustomizeMode: () => void;
  saveUserLayout: () => Promise<void>;
  saveOrgDefaultLayout: () => Promise<void>;
  saveManagedLayout: () => Promise<void>;
  resetUserLayout: () => Promise<void>;
  resetManagedUserLayout: () => Promise<void>;
  removeWidget: (key: AdminDashboardWidgetKey) => void;
  toggleWidgetWidth: (key: AdminDashboardWidgetKey) => void;
  draftDisabledQuickActionPaths: string[];
  setDraftDisabledQuickActionPaths: (paths: string[]) => void;
  pendingQuickActionToggle: QuickActionToggleRequest | null;
  requestQuickActionToggle: (path: string, mode: 'disable' | 'enable') => void;
  cancelQuickActionToggle: () => void;
};

const DashboardCustomizeContext =
  createContext<DashboardCustomizeContextValue | null>(null);

const dashboardCollisionDetection: CollisionDetection = (args) => {
  const activeId = args.active?.id;

  const prioritize = (collisions: ReturnType<typeof pointerWithin>) => {
    const filtered =
      activeId == null
        ? collisions
        : collisions.filter((collision) => collision.id !== activeId);

    return [...filtered].sort((a, b) => {
      const score = (id: string) => {
        if (id.startsWith('half:')) return 0;
        if (id.startsWith('full:')) return 1;
        if (id.startsWith('palette:')) return 3;
        return 2;
      };
      return score(String(a.id)) - score(String(b.id));
    });
  };

  const pointerHits = prioritize(pointerWithin(args));
  if (pointerHits.length > 0) {
    return pointerHits;
  }

  return prioritize(rectIntersection(args));
};

type DashboardCustomizeProviderProps = {
  children: ReactNode;
  onEnterCustomize?: () => void;
};

export const DashboardCustomizeProvider = ({
  children,
  onEnterCustomize
}: DashboardCustomizeProviderProps) => {
  const { t } = useTranslation('dashboard');
  const user = useAppSelector(currentUser);
  const adminPortalRole = effectiveAdminPortalRoleSlug(user?.role?.slug);
  const canAccessDashboardLayout =
    adminPortalRole === USER_ROLE.ADMIN ||
    adminPortalRole === USER_ROLE.SUPERADMIN;
  const { data: layoutData } = useGetDashboardLayout(canAccessDashboardLayout);
  const saveUserLayoutMutation = useSaveDashboardUserLayout();
  const saveOrgDefaultLayoutMutation = useSaveDashboardOrgDefaultLayout();
  const resetUserLayoutMutation = useResetDashboardUserLayout();
  const saveManagedRoleLayoutMutation = useSaveManagedRoleDashboardLayout();
  const saveManagedUserLayoutMutation = useSaveManagedUserDashboardLayout();
  const resetManagedUserLayoutMutation = useResetManagedUserDashboardLayout();

  const [isCustomizeMode, setIsCustomizeMode] = useState(false);
  const [manageTarget, setManageTarget] =
    useState<DashboardManageTarget | null>(null);
  const { data: catalogData } = useGetDashboardWidgetCatalog(isCustomizeMode);
  const [draftWidgets, setDraftWidgets] = useState<
    AdminDashboardWidgetPlacementDTO[]
  >([]);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [overDragId, setOverDragId] = useState<string | null>(null);
  const [draftDisabledQuickActionPaths, setDraftDisabledQuickActionPaths] =
    useState<string[]>([]);
  const [pendingQuickActionToggle, setPendingQuickActionToggle] =
    useState<QuickActionToggleRequest | null>(null);

  const catalogWidgets = catalogData?.widgets ?? [];

  const widgetLabels = useMemo(
    () =>
      Object.fromEntries(
        ADMIN_DASHBOARD_WIDGET_KEYS.map((key) => [
          key,
          t(`layoutEditor.widgets.${key}`)
        ])
      ) as Record<AdminDashboardWidgetKey, string>,
    [t]
  );

  const activeWidgetKeys = useMemo(
    () => new Set(draftWidgets.map((widget) => widget.key)),
    [draftWidgets]
  );

  const clearDragState = useCallback(() => {
    setActiveDragId(null);
    setOverDragId(null);
  }, []);

  const enterCustomizeMode = useCallback(() => {
    setManageTarget(null);
    setDraftWidgets(
      reindexWidgets(sortWidgetsByOrder(layoutData?.widgets ?? []))
    );
    setDraftDisabledQuickActionPaths(
      layoutData?.disabledQuickActionPaths ?? []
    );
    setIsCustomizeMode(true);
    onEnterCustomize?.();
  }, [
    layoutData?.disabledQuickActionPaths,
    layoutData?.widgets,
    onEnterCustomize
  ]);

  const enterManageCustomize = useCallback(
    (layout: AdminDashboardManagedLayoutDTO) => {
      const kind = layout.scope === 'USER_OVERRIDE' ? 'user' : 'role';
      setManageTarget({
        kind,
        label: layout.label,
        roleSlug: layout.roleSlug,
        userId: layout.userId,
        source: layout.source
      });
      setDraftWidgets(reindexWidgets(sortWidgetsByOrder(layout.widgets ?? [])));
      setDraftDisabledQuickActionPaths(layout.disabledQuickActionPaths ?? []);
      setIsCustomizeMode(true);
      onEnterCustomize?.();
    },
    [onEnterCustomize]
  );

  const exitCustomizeMode = useCallback(() => {
    setIsCustomizeMode(false);
    setManageTarget(null);
    setDraftWidgets([]);
    setDraftDisabledQuickActionPaths([]);
    setPendingQuickActionToggle(null);
    clearDragState();
  }, [clearDragState]);

  const requestQuickActionToggle = useCallback(
    (path: string, mode: 'disable' | 'enable') => {
      setPendingQuickActionToggle({ path, mode });
    },
    []
  );

  const cancelQuickActionToggle = useCallback(() => {
    setPendingQuickActionToggle(null);
  }, []);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
    setOverDragId(String(event.active.id));
  }, []);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    if (event.over?.id != null && event.over.id !== event.active.id) {
      setOverDragId(String(event.over.id));
    }
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      clearDragState();

      if (!over || over.id === active.id) return;

      const target = parseDropTarget(over.id);
      if (!target) return;

      const activeId = String(active.id);
      if (isPaletteDragId(activeId)) {
        const widgetKey = parsePaletteDragId(activeId);
        if (!widgetKey) return;

        setDraftWidgets((current) =>
          applyPaletteDrop(current, widgetKey, target)
        );
        return;
      }

      setDraftWidgets((current) =>
        applyDashboardDrop(current, activeId as AdminDashboardWidgetKey, target)
      );
    },
    [clearDragState]
  );

  const removeWidget = useCallback((key: AdminDashboardWidgetKey) => {
    setDraftWidgets((current) =>
      reindexWidgets(current.filter((widget) => widget.key !== key))
    );
  }, []);

  const toggleWidgetWidth = useCallback((key: AdminDashboardWidgetKey) => {
    setDraftWidgets((current) =>
      reindexWidgets(
        current.map((widget) =>
          widget.key === key
            ? {
                ...widget,
                span: widget.span === 'half' ? 'full' : 'half'
              }
            : widget
        )
      )
    );
  }, []);

  const saveUserLayout = useCallback(async () => {
    try {
      await saveUserLayoutMutation.mutateAsync({
        widgets: reindexWidgets(draftWidgets),
        disabledQuickActionPaths: draftDisabledQuickActionPaths
      });
      toast.success(t('layoutEditor.saveUserSuccess'));
      exitCustomizeMode();
    } catch {
      toast.error(t('layoutEditor.saveError'));
    }
  }, [
    draftDisabledQuickActionPaths,
    draftWidgets,
    exitCustomizeMode,
    saveUserLayoutMutation,
    t
  ]);

  const saveOrgDefaultLayout = useCallback(async () => {
    try {
      await saveOrgDefaultLayoutMutation.mutateAsync({
        widgets: reindexWidgets(draftWidgets)
      });
      toast.success(t('layoutEditor.saveOrgSuccess'));
      exitCustomizeMode();
    } catch {
      toast.error(t('layoutEditor.saveError'));
    }
  }, [draftWidgets, exitCustomizeMode, saveOrgDefaultLayoutMutation, t]);

  const resetUserLayout = useCallback(async () => {
    try {
      await resetUserLayoutMutation.mutateAsync();
      toast.success(t('layoutEditor.resetSuccess'));
      exitCustomizeMode();
    } catch {
      toast.error(t('layoutEditor.resetError'));
    }
  }, [exitCustomizeMode, resetUserLayoutMutation, t]);

  const saveManagedLayout = useCallback(async () => {
    if (!manageTarget) return;

    try {
      const widgets = reindexWidgets(draftWidgets);
      if (manageTarget.kind === 'role') {
        await saveManagedRoleLayoutMutation.mutateAsync({
          roleSlug: manageTarget.roleSlug,
          widgets
        });
        toast.success(t('viewCurrentDashboards.saveRoleSuccess'));
      } else if (manageTarget.userId) {
        await saveManagedUserLayoutMutation.mutateAsync({
          userId: manageTarget.userId,
          widgets,
          disabledQuickActionPaths: draftDisabledQuickActionPaths
        });
        toast.success(t('viewCurrentDashboards.saveUserSuccess'));
      }
      exitCustomizeMode();
    } catch {
      toast.error(t('layoutEditor.saveError'));
    }
  }, [
    draftDisabledQuickActionPaths,
    draftWidgets,
    exitCustomizeMode,
    manageTarget,
    saveManagedRoleLayoutMutation,
    saveManagedUserLayoutMutation,
    t
  ]);

  const resetManagedUserLayout = useCallback(async () => {
    if (!manageTarget?.userId) return;

    try {
      await resetManagedUserLayoutMutation.mutateAsync(manageTarget.userId);
      toast.success(t('viewCurrentDashboards.resetUserSuccess'));
      exitCustomizeMode();
    } catch {
      toast.error(t('layoutEditor.resetError'));
    }
  }, [exitCustomizeMode, manageTarget, resetManagedUserLayoutMutation, t]);

  const isSaving =
    saveUserLayoutMutation.isPending ||
    saveOrgDefaultLayoutMutation.isPending ||
    resetUserLayoutMutation.isPending ||
    saveManagedRoleLayoutMutation.isPending ||
    saveManagedUserLayoutMutation.isPending ||
    resetManagedUserLayoutMutation.isPending;

  const dragOverlayLabel = useMemo(() => {
    if (!activeDragId) return null;
    if (isPaletteDragId(activeDragId)) {
      const key = parsePaletteDragId(activeDragId);
      return key ? widgetLabels[key] : null;
    }
    return widgetLabels[activeDragId as AdminDashboardWidgetKey] ?? null;
  }, [activeDragId, widgetLabels]);

  const value = useMemo<DashboardCustomizeContextValue>(
    () => ({
      isCustomizeMode,
      manageTarget,
      draftWidgets,
      catalogWidgets,
      activeDragId,
      overDragId,
      isDragSession: activeDragId != null,
      isSaving,
      canManageOrgDefault: layoutData?.canManageOrgDefault ?? false,
      layoutSource:
        manageTarget?.source ?? layoutData?.source ?? 'SYSTEM_DEFAULT',
      widgetLabels,
      activeWidgetKeys,
      enterCustomizeMode,
      enterManageCustomize,
      exitCustomizeMode,
      saveUserLayout,
      saveOrgDefaultLayout,
      saveManagedLayout,
      resetUserLayout,
      resetManagedUserLayout,
      removeWidget,
      toggleWidgetWidth,
      draftDisabledQuickActionPaths,
      setDraftDisabledQuickActionPaths,
      pendingQuickActionToggle,
      requestQuickActionToggle,
      cancelQuickActionToggle
    }),
    [
      activeDragId,
      activeWidgetKeys,
      cancelQuickActionToggle,
      catalogWidgets,
      draftDisabledQuickActionPaths,
      draftWidgets,
      enterCustomizeMode,
      enterManageCustomize,
      exitCustomizeMode,
      isCustomizeMode,
      isSaving,
      layoutData?.canManageOrgDefault,
      layoutData?.source,
      manageTarget,
      overDragId,
      pendingQuickActionToggle,
      removeWidget,
      requestQuickActionToggle,
      resetManagedUserLayout,
      resetUserLayout,
      saveManagedLayout,
      saveOrgDefaultLayout,
      saveUserLayout,
      toggleWidgetWidth,
      widgetLabels
    ]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  return (
    <DashboardCustomizeContext.Provider value={value}>
      {isCustomizeMode ? (
        <DndContext
          sensors={sensors}
          collisionDetection={dashboardCollisionDetection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={clearDragState}
        >
          {children}
          <DragOverlay dropAnimation={null}>
            {dragOverlayLabel ? (
              <div className="w-[min(100vw-2rem,22rem)] cursor-grabbing rounded-xl border-2 border-dashed border-primary bg-card/95 p-4 shadow-xl backdrop-blur-sm">
                <p className="text-sm font-semibold text-foreground">
                  {dragOverlayLabel}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('layoutEditor.draggingHint')}
                </p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        children
      )}
      <QuickActionsCustomizeConfirmModal />
    </DashboardCustomizeContext.Provider>
  );
};

export const useDashboardCustomize = (): DashboardCustomizeContextValue => {
  const context = useContext(DashboardCustomizeContext);
  if (!context) {
    throw new Error(
      'useDashboardCustomize must be used within DashboardCustomizeProvider'
    );
  }
  return context;
};

export const useDashboardCustomizeOptional = () =>
  useContext(DashboardCustomizeContext);
