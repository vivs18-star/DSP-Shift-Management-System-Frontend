import { useEffect, useState, useCallback, useMemo, useRef } from 'react';

import {
  rolesRepository,
  RoleDto,
  RoleCategory,
  RolePermissionDto
} from '@api/repositories/roles';
import { tagsRepository } from '@api/repositories/tags';
import { useGetTagAssignments } from '@api/tags';
import { USER_ROLE } from '@api/types/user.dto';
import NotificationWhitelistReminderBanner from '@components/NotificationWhitelistReminderBanner';
import {
  getRbacModulesGroupedBySidebar,
  getSidebarPresentationForRbacModule
} from '@config/sidebarConfig';
import Button from '@lib/Common/Button';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import Icon from '@lib/Common/Icon';
import { showCustomToast } from '@lib/Common/Toast';
import Tooltip from '@lib/Common/Tooltip';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import axios from 'axios';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import TagMultiSelect from '@/components/TagMultiSelect';
import { formatRoleDisplayName } from '@/helper/roleDisplayName';
import { translateSidebarLabel } from '@/i18n/sidebarLabels';

import {
  canActorToggleModuleAccess,
  canActorTogglePermission,
  clampPermissionsForActor,
  type PermissionState
} from './roleGrantPolicy';
import {
  ACCESS_ACTION,
  getActionDescriptionKey,
  getActionLabelKey,
  hasAnyNestedPermission,
  PERMISSION_ACTIONS
} from './rolePermissionTooltips';

// All RBAC modules (display order comes from admin sidebar)
const MODULE_KEYS = [
  'DASHBOARD',
  'CLIENTS',
  'CLIENT_HOURS',
  'CARE_COORDINATORS',
  'DSP_MANAGEMENT',
  'CERTIFICATIONS_LICENSES',
  'CONTINUING_EDUCATION',
  'USERS',
  'GROUPS',
  'WORK',
  'SHIFT_SCHEDULING',
  'DSP_AVAILABILITY',
  'BLACKOUT_TIMES',
  'ACTION_CENTER',
  'AI_ASSIST',
  'AI_ANALYTICS',
  'SUPPORT_TICKETS',
  'MESSAGES',
  'ALERTS',
  'EMAIL_ALERTS',
  'FILES',
  'WORKFLOWS',
  'FORMS',
  'FORM_BUILDER',
  'REPORTS',
  'BILLING',
  'AUDIT_LOGS',
  'ANNOUNCEMENTS',
  'RELEASE_UPDATES',
  'EVENTS',
  'TRAINING_HUB',
  'SETTINGS'
] as const;

const ORDERED_MODULE_KEYS = getRbacModulesGroupedBySidebar(MODULE_KEYS).flatMap(
  (group) => group.modules
);

/** Canonical slugs — must match API `SYSTEM_ROLE_SLUGS`. */
const KNOWN_SYSTEM_SLUGS = new Set([
  'SUPERADMIN',
  'ADMIN',
  'DSP',
  'CARE_COORDINATOR',
  'FAMILY',
  'RESPONSIBLE_PARTY'
]);

function nameToSlugLike(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function isCoreSystemRole(r: RoleDto): boolean {
  const raw = r as RoleDto & { is_system?: boolean };
  if (r.isSystem === true || raw.is_system === true) return true;
  const slug = (r.slug || '').trim().toUpperCase();
  if (KNOWN_SYSTEM_SLUGS.has(slug)) return true;
  const fromName = nameToSlugLike(r.name || '');
  if (KNOWN_SYSTEM_SLUGS.has(fromName)) return true;
  return false;
}

const RolesPermissions = () => {
  const { t } = useTranslation(['roles', 'common', 'sidebar']);
  const [searchParams, setSearchParams] = useSearchParams();
  const [roles, setRoles] = useState<RoleDto[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(() =>
    searchParams.get('role')
  );
  const [permissions, setPermissions] = useState<PermissionState>({});
  const [originalPermissions, setOriginalPermissions] =
    useState<PermissionState>({});
  /** UI master gate per module — not persisted; derived from nested flags on load. */
  const [moduleAccess, setModuleAccess] = useState<Record<string, boolean>>({});
  const [originalModuleAccess, setOriginalModuleAccess] = useState<
    Record<string, boolean>
  >({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showAddRole, setShowAddRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleCategory, setNewRoleCategory] = useState<
    'EMPLOYEE' | 'NON_EMPLOYEE'
  >('EMPLOYEE');
  const [editingCategory, setEditingCategory] = useState(false);
  const [editingNameRoleId, setEditingNameRoleId] = useState<string | null>(
    null
  );
  const [editedRoleName, setEditedRoleName] = useState('');
  const [isSavingName, setIsSavingName] = useState(false);
  const [roleToDelete, setRoleToDelete] = useState<RoleDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const editingNameRoleIdRef = useRef<string | null>(null);
  editingNameRoleIdRef.current = editingNameRoleId;
  const isInitialRolesLoadRef = useRef(true);
  const permissionsTableScrollRef = useRef<HTMLDivElement>(null);

  const selectRole = useCallback(
    (roleId: string | null) => {
      setSelectedRoleId(roleId);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (roleId) next.set('role', roleId);
          else next.delete('role');
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const fetchRoles = useCallback(async () => {
    const showFullPageLoader = isInitialRolesLoadRef.current;
    try {
      if (showFullPageLoader) {
        setIsLoading(true);
      }
      const response = await rolesRepository.getAll();
      if (response?.data) {
        let rolesData: RoleDto[] = [];
        const payload = response.data as unknown;

        if (Array.isArray(payload)) {
          rolesData = payload as RoleDto[];
        } else if (payload && typeof payload === 'object') {
          const p = payload as Record<string, unknown>;
          if (Array.isArray(p.data)) {
            rolesData = p.data as RoleDto[];
          } else if (
            p.data &&
            typeof p.data === 'object' &&
            Array.isArray((p.data as Record<string, unknown>).data)
          ) {
            rolesData = (p.data as { data: RoleDto[] }).data;
          } else if (Array.isArray(p.records)) {
            rolesData = p.records as RoleDto[];
          } else if (
            p.data &&
            typeof p.data === 'object' &&
            Array.isArray((p.data as Record<string, unknown>).records)
          ) {
            rolesData = (p.data as { records: RoleDto[] }).records;
          } else if (Array.isArray(p.items)) {
            rolesData = p.items as RoleDto[];
          } else if (
            p.data &&
            typeof p.data === 'object' &&
            Array.isArray((p.data as Record<string, unknown>).items)
          ) {
            rolesData = (p.data as { items: RoleDto[] }).items;
          }
        }
        // Tag-only / separately managed roles — not configurable here
        const hiddenRoleSlugs = new Set<string>([
          USER_ROLE.DSP,
          USER_ROLE.CARE_COORDINATOR,
          USER_ROLE.CLIENT
        ]);
        rolesData = rolesData?.filter((role) => {
          const slug = (role?.slug || '').trim().toUpperCase();
          return !hiddenRoleSlugs.has(slug);
        });

        setRoles(rolesData);
        setSelectedRoleId((current) => {
          const visibleIds = new Set(rolesData.map((r) => r.id));
          const urlRole = new URLSearchParams(window.location.search).get(
            'role'
          );
          if (urlRole && visibleIds.has(urlRole)) return urlRole;
          if (current && visibleIds.has(current)) return current;
          return rolesData.length > 0 ? rolesData[0].id : null;
        });
      }
    } catch {
      showCustomToast(t('messages.loadFailed'), 'ERROR');
    } finally {
      if (showFullPageLoader) {
        setIsLoading(false);
        isInitialRolesLoadRef.current = false;
      }
    }
  }, [t]);

  // Load permissions when a role is selected — preserve nested selections;
  // Access is enabled when any nested permission is already granted.
  useEffect(() => {
    setEditingCategory(false);
    if (!selectedRoleId) {
      setEditingNameRoleId(null);
      return;
    }
    const role = roles.find((r) => r.id === selectedRoleId);

    // Close sidebar rename when switching to a different role
    if (
      editingNameRoleIdRef.current &&
      editingNameRoleIdRef.current !== selectedRoleId
    ) {
      setEditingNameRoleId(null);
      setEditedRoleName(role?.name ?? '');
    } else if (!editingNameRoleIdRef.current) {
      setEditedRoleName(role?.name ?? '');
    }

    const permState: PermissionState = {};
    const accessState: Record<string, boolean> = {};
    if (role?.permissions) {
      role.permissions.forEach((p: RolePermissionDto) => {
        const nested = {
          canView: p.canView,
          canCreate: p.canCreate,
          canEdit: p.canEdit,
          canDelete: p.canDelete
        };
        permState[p.module] = nested;
        accessState[p.module] = hasAnyNestedPermission(nested);
      });
    }
    setPermissions(permState);
    setOriginalPermissions(permState);
    setModuleAccess(accessState);
    setOriginalModuleAccess(accessState);
  }, [selectedRoleId, roles]);

  useEffect(() => {
    permissionsTableScrollRef.current?.scrollTo({ top: 0, left: 0 });
  }, [selectedRoleId]);

  useEffect(() => {
    void fetchRoles();
  }, [fetchRoles]);

  // Browser back/forward — sync selection from URL without refetching roles.
  useEffect(() => {
    const urlRole = searchParams.get('role');
    if (!urlRole) return;
    setSelectedRoleId((current) => (current === urlRole ? current : urlRole));
  }, [searchParams]);

  const user = useAppSelector(currentUser);
  const loggedInRoleSlug = user?.role?.slug?.toUpperCase();

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId),
    [roles, selectedRoleId]
  );

  const selectedRoleSlug = selectedRole?.slug?.toUpperCase();
  const isTargetSuperAdmin = selectedRoleSlug === 'SUPERADMIN';
  const isTargetCareCoordinator = selectedRoleSlug === 'CARE_COORDINATOR';
  const isTargetDsp = selectedRoleSlug === 'DSP';
  const isLoggedInSuperAdmin =
    loggedInRoleSlug === 'SUPERADMIN' || user?.isSeededSuperAdmin === true;
  const isFixedPermissionRole =
    isTargetSuperAdmin || isTargetCareCoordinator || isTargetDsp;
  const isEditingOwnRole = Boolean(
    selectedRoleId && user?.role?.id === selectedRoleId
  );

  // Logic:
  // 1. SuperAdmin, DSP, and Care Coordinator permissions are fixed (immutable)
  // 2. SuperAdmin can edit system + custom roles; regular Admin can edit custom roles only
  // 3. Admins cannot edit permissions on their own role (no self-escalation)
  // Family and Responsible Party are both system roles, so an Admin sees the same locked matrix.
  const canEditPermissions = useMemo(() => {
    if (!selectedRole) return false;
    if (isFixedPermissionRole) return false;
    if (isEditingOwnRole && !isLoggedInSuperAdmin) return false;
    if (isLoggedInSuperAdmin) return true;
    return !isCoreSystemRole(selectedRole);
  }, [
    selectedRole,
    isLoggedInSuperAdmin,
    isFixedPermissionRole,
    isEditingOwnRole
  ]);

  const actorPermissions = user?.permissions;

  const isImmutable = !canEditPermissions;

  const canEditNameForRole = (role: RoleDto) => {
    if (isCoreSystemRole(role)) return false;
    if (isLoggedInSuperAdmin) return true;
    return !role.isSystem;
  };

  const { data: roleAssignmentRows = [] } = useGetTagAssignments(
    'role',
    selectedRoleId,
    Boolean(selectedRoleId) && !isImmutable
  );
  const [roleTagIds, setRoleTagIds] = useState<string[]>([]);
  const [originalRoleTagIds, setOriginalRoleTagIds] = useState<string[]>([]);

  useEffect(() => {
    if (!selectedRoleId || isImmutable) return;
    const ids = roleAssignmentRows.map((r) => r.tagId);
    setRoleTagIds(ids);
    setOriginalRoleTagIds(ids);
  }, [selectedRoleId, isImmutable, roleAssignmentRows]);

  const handleAccessChange = (module: string, value: boolean) => {
    if (isImmutable) return;
    if (
      !canActorToggleModuleAccess(
        actorPermissions,
        isLoggedInSuperAdmin,
        module
      )
    ) {
      return;
    }
    setModuleAccess((prev) => ({ ...prev, [module]: value }));
    if (!value) {
      // Unchecking Access clears and disables all nested permissions
      setPermissions((prev) => ({
        ...prev,
        [module]: {
          canView: false,
          canCreate: false,
          canEdit: false,
          canDelete: false
        }
      }));
    }
  };

  const handlePermissionChange = (
    module: string,
    action: string,
    value: boolean
  ) => {
    if (isImmutable) return;
    if (!moduleAccess[module]) return;
    if (
      !canActorTogglePermission(
        actorPermissions,
        isLoggedInSuperAdmin,
        module,
        action as (typeof PERMISSION_ACTIONS)[number]
      )
    ) {
      return;
    }
    setPermissions((prev) => {
      const nextModule = {
        ...prev[module],
        [action]: value
      };
      if (
        value &&
        (action === 'canCreate' ||
          action === 'canEdit' ||
          action === 'canDelete')
      ) {
        nextModule.canView = true;
      }
      return {
        ...prev,
        [module]: nextModule
      };
    });
  };

  const handleSaveRoleName = async () => {
    if (!editingNameRoleId) return;
    const role = roles.find((r) => r.id === editingNameRoleId);
    if (!role || !canEditNameForRole(role)) return;
    const trimmed = editedRoleName.trim();
    if (!trimmed) {
      showCustomToast(t('messages.roleNameRequired'), 'ERROR');
      return;
    }
    if (trimmed === role.name) {
      editingNameRoleIdRef.current = null;
      setEditingNameRoleId(null);
      return;
    }
    setIsSavingName(true);
    try {
      await rolesRepository.updateRole(role.id, { name: trimmed });
      showCustomToast(t('messages.roleNameUpdated'), 'SUCCESS');
      editingNameRoleIdRef.current = null;
      setEditingNameRoleId(null);
      await fetchRoles();
    } catch (error: unknown) {
      let displayMessage = t('messages.roleNameUpdateFailed');
      if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message;
        if (
          typeof message === 'string' &&
          message.toLowerCase().includes('already')
        ) {
          displayMessage = t('messages.roleNameDuplicate');
        } else if (Array.isArray(message)) {
          displayMessage = message.join(', ');
        } else if (typeof message === 'string' && message) {
          displayMessage = message;
        }
      }
      showCustomToast(displayMessage, 'ERROR');
    } finally {
      setIsSavingName(false);
    }
  };

  const handleCancelEditRoleName = () => {
    const role = roles.find((r) => r.id === editingNameRoleId);
    setEditedRoleName(role?.name ?? '');
    editingNameRoleIdRef.current = null;
    setEditingNameRoleId(null);
  };

  const handleSave = async () => {
    if (!selectedRoleId || isImmutable) return;
    setIsSaving(true);
    try {
      const clamped = clampPermissionsForActor(
        MODULE_KEYS,
        permissions,
        originalPermissions,
        actorPermissions,
        isLoggedInSuperAdmin
      );
      const payload = {
        permissions: MODULE_KEYS.map((moduleKey) => ({
          module: moduleKey,
          canView: clamped[moduleKey]?.canView ?? false,
          canCreate: clamped[moduleKey]?.canCreate ?? false,
          canEdit: clamped[moduleKey]?.canEdit ?? false,
          canDelete: clamped[moduleKey]?.canDelete ?? false
        }))
      };
      await rolesRepository.upsertPermissions(selectedRoleId, payload);
      // Only update tags if they have changed from the original state
      if (
        selectedRoleId &&
        JSON.stringify([...originalRoleTagIds].sort()) !==
          JSON.stringify([...roleTagIds].sort())
      ) {
        try {
          await tagsRepository.replaceAssignments(
            'role',
            selectedRoleId,
            roleTagIds
          );
        } catch {
          showCustomToast(
            'Permissions were saved, but tags could not be updated.',
            'ERROR'
          );
          return;
        }
      }
      setOriginalRoleTagIds(roleTagIds);
      showCustomToast(t('messages.saveSuccess'), 'SUCCESS');
      await fetchRoles();
    } catch (error: unknown) {
      let displayMessage = t('messages.saveFailed');
      if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message;
        displayMessage = Array.isArray(message)
          ? message.join(', ')
          : message || displayMessage;
      }
      showCustomToast(displayMessage, 'ERROR');
    } finally {
      setIsSaving(false);
    }
  };

  const handleClear = () => {
    setPermissions(originalPermissions);
    setModuleAccess(originalModuleAccess);
    setRoleTagIds(originalRoleTagIds);
  };

  const handleAddRole = async () => {
    if (!newRoleName.trim()) {
      showCustomToast(t('messages.roleNameRequired'), 'ERROR');
      return;
    }
    try {
      await rolesRepository.create({
        name: newRoleName,
        category: newRoleCategory
      });
      showCustomToast(t('messages.roleCreated'), 'SUCCESS');
      setShowAddRole(false);
      setNewRoleName('');
      setNewRoleCategory('EMPLOYEE');
      await fetchRoles();
    } catch (error: unknown) {
      let displayMessage = t('messages.roleCreateFailed');
      if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message;
        displayMessage = Array.isArray(message)
          ? message.join(', ')
          : message || displayMessage;
      }
      showCustomToast(displayMessage, 'ERROR');
    }
  };

  const handleDeleteRole = (role: RoleDto) => {
    if (role.isSystem) {
      showCustomToast(t('messages.systemRoleDeleteBlocked'), 'ERROR');
      return;
    }
    setRoleToDelete(role);
  };

  const handleConfirmDelete = async () => {
    if (!roleToDelete) return;
    setIsDeleting(true);
    try {
      await rolesRepository.deleteRole(roleToDelete.id);
      showCustomToast(t('messages.roleDeleted'), 'SUCCESS');
      if (selectedRoleId === roleToDelete.id) selectRole(null);
      await fetchRoles();
      setRoleToDelete(null);
    } catch (error: unknown) {
      let message = t('messages.roleDeleteFailed');
      if (axios.isAxiosError(error)) {
        message = error.response?.data?.message || message;
      }
      showCustomToast(message, 'ERROR');
    } finally {
      setIsDeleting(false);
    }
  };

  const hasChanges =
    JSON.stringify(permissions) !== JSON.stringify(originalPermissions) ||
    JSON.stringify([...roleTagIds].sort()) !==
      JSON.stringify([...originalRoleTagIds].sort());

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <NotificationWhitelistReminderBanner />
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  const categoryOf = (r: RoleDto): RoleCategory =>
    r.category ?? (isCoreSystemRole(r) ? 'SYSTEM' : 'EMPLOYEE');

  const alphaSort = (a: RoleDto, b: RoleDto) =>
    (a.name || '').localeCompare(b.name || '', undefined, {
      sensitivity: 'base'
    });

  const systemRolesList = roles
    .filter((r) => categoryOf(r) === 'SYSTEM')
    .sort((a, b) => {
      if (a.slug === 'SUPERADMIN') return -1;
      if (b.slug === 'SUPERADMIN') return 1;
      return alphaSort(a, b);
    });

  const employeeRolesList = roles
    .filter((r) => categoryOf(r) === 'EMPLOYEE')
    .sort(alphaSort);

  const nonEmployeeRolesList = roles
    .filter((r) => categoryOf(r) === 'NON_EMPLOYEE')
    .sort(alphaSort);

  const roleItemClassName = (roleId: string) =>
    clsx(
      'relative w-full text-left px-4 py-3 rounded-md text-sm transition-colors cursor-pointer group',
      selectedRoleId === roleId
        ? 'bg-primary text-white'
        : 'text-foreground hover:bg-muted'
    );

  const renderRoleItem = (role: RoleDto, deletable = false) => {
    const showEditName = deletable && canEditNameForRole(role);
    const showActions = deletable || showEditName;
    const isSelected = selectedRoleId === role.id;
    const isEditingThis = editingNameRoleId === role.id;

    return (
      <div
        key={role.id}
        role="button"
        tabIndex={isEditingThis ? -1 : 0}
        className={clsx(
          isEditingThis
            ? 'relative w-full text-left px-3 py-3 rounded-md text-sm bg-card border border-border text-foreground'
            : roleItemClassName(role.id)
        )}
        onClick={() => {
          if (!isEditingThis) selectRole(role.id);
        }}
        onKeyDown={(e) => {
          if (isEditingThis) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            selectRole(role.id);
          }
        }}
      >
        <span
          className={clsx(
            'font-medium block truncate',
            showActions &&
              !isEditingThis &&
              (showEditName && deletable ? 'pr-[4.5rem]' : 'pr-9')
          )}
        >
          {formatRoleDisplayName(role.name, role.slug)}
        </span>

        {isEditingThis ? (
          <div className="mt-2 space-y-2" onClick={(e) => e.stopPropagation()}>
            <input
              type="text"
              value={editedRoleName}
              onChange={(e) => setEditedRoleName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSaveRoleName();
                }
                if (e.key === 'Escape') {
                  handleCancelEditRoleName();
                }
              }}
              autoFocus
              disabled={isSavingName}
              className="w-full px-2.5 py-1.5 rounded-md border border-border bg-input-background text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
              aria-label={t('editRoleNameAria')}
            />
            <div className="flex gap-1.5">
              <Button
                variant="none"
                onClick={() => void handleSaveRoleName()}
                isDisabled={isSavingName || !editedRoleName.trim()}
                className="flex-1 px-2! py-1.5! bg-primary text-white text-xs! rounded-md! hover:bg-primary/90 disabled:cursor-not-allowed"
              >
                {isSavingName ? t('saving') : t('common:buttons.save')}
              </Button>
              <Button
                variant="none"
                onClick={handleCancelEditRoleName}
                isDisabled={isSavingName}
                className="flex-1 px-2! py-1.5! bg-muted text-foreground text-xs! rounded-md! hover:bg-muted"
              >
                {t('common:buttons.cancel')}
              </Button>
            </div>
          </div>
        ) : (
          showActions && (
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {showEditName && (
                <button
                  type="button"
                  aria-label={t('editRoleNameAria')}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditedRoleName(role.name);
                    setEditingNameRoleId(role.id);
                    setEditingCategory(false);
                    if (selectedRoleId !== role.id) {
                      selectRole(role.id);
                    }
                  }}
                  className={clsx(
                    'p-1 rounded leading-none transition-colors',
                    isSelected
                      ? 'text-white/80 hover:text-white hover:bg-white/10'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  )}
                >
                  <Icon
                    name="pencilLine"
                    className="icon-wrapper w-3.5 h-3.5"
                  />
                </button>
              )}
              {deletable && (
                <button
                  type="button"
                  aria-label={t('deleteRoleAria', { name: role.name })}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteRole(role);
                  }}
                  className={clsx(
                    'p-1 rounded text-xs leading-none transition-colors',
                    isSelected
                      ? 'text-white/70 hover:text-white hover:bg-white/10'
                      : 'text-red-500 hover:text-red-700 dark:text-red-400'
                  )}
                >
                  ✕
                </button>
              )}
            </div>
          )
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 h-full">
      <div className="shrink-0">
        <NotificationWhitelistReminderBanner />
      </div>
      <div className="flex min-h-0 flex-1 flex-col rounded-lg border border-border bg-card">
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Left Panel — Role List */}
          <div className="flex min-h-0 w-full flex-col lg:w-64 bg-muted/50 border-b lg:border-b-0 lg:border-r border-border">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground">
                {t('rolesTitle')}
              </h3>
              <Button
                variant="none"
                onClick={() => setShowAddRole(!showAddRole)}
                className="text-sm! font-medium text-muted-foreground hover:text-foreground px-2! py-1! rounded-md hover:bg-muted/50 transition-colors"
              >
                {t('addRole')}
              </Button>
            </div>

            <div className="p-2 flex flex-col gap-1 flex-1 overflow-y-auto">
              {showAddRole && (
                <div className="mb-4 p-3 bg-muted/50 rounded-md border border-border space-y-2">
                  <input
                    type="text"
                    placeholder={t('roleNamePlaceholder')}
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-border bg-input-background text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setNewRoleCategory('EMPLOYEE')}
                      className={clsx(
                        'flex-1 px-3 py-2 rounded-md border-2 text-center transition-colors',
                        newRoleCategory === 'EMPLOYEE'
                          ? 'border-primary/40 bg-muted/40 text-foreground'
                          : 'border-border bg-card text-muted-foreground hover:border-muted-foreground'
                      )}
                    >
                      <div className="text-sm font-semibold">
                        {t('categories.employee')}
                      </div>
                      <div className="text-[11px] opacity-70">
                        {t('categories.employeeHint')}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewRoleCategory('NON_EMPLOYEE')}
                      className={clsx(
                        'flex-1 px-3 py-2 rounded-md border-2 text-center transition-colors',
                        newRoleCategory === 'NON_EMPLOYEE'
                          ? 'border-primary/40 bg-muted/40 text-foreground'
                          : 'border-border bg-card text-muted-foreground hover:border-muted-foreground'
                      )}
                    >
                      <div className="text-sm font-semibold">
                        {t('categories.nonEmployee')}
                      </div>
                      <div className="text-[11px] opacity-70">
                        {t('categories.nonEmployeeHint')}
                      </div>
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="none"
                      onClick={handleAddRole}
                      className="px-3! py-1.5! bg-primary text-white text-sm! rounded-md! hover:bg-primary/90 transition-opacity"
                      parentClassName="flex-1"
                    >
                      {t('common:buttons.save')}
                    </Button>
                    <Button
                      variant="none"
                      onClick={() => {
                        setShowAddRole(false);
                        setNewRoleName('');
                        setNewRoleCategory('EMPLOYEE');
                      }}
                      className="px-3! py-1.5! bg-muted text-foreground text-sm! rounded-md! hover:bg-muted transition-colors"
                      parentClassName="flex-1"
                    >
                      {t('common:buttons.cancel')}
                    </Button>
                  </div>
                </div>
              )}

              {/* System Roles */}
              {systemRolesList.length > 0 && (
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 mt-2 px-2">
                  {t('categories.systemRoles')}
                </div>
              )}
              {systemRolesList.map((role) => renderRoleItem(role))}

              {/* Employee Roles */}
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 mt-4 px-2">
                {t('categories.employeeRoles')}
              </div>
              {employeeRolesList.length === 0 && (
                <div className="px-4 py-3 text-sm text-muted-foreground italic">
                  {t('noRolesYet')}
                </div>
              )}
              {employeeRolesList.map((role) => renderRoleItem(role, true))}

              {/* Non Employee Roles */}
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 mt-4 px-2">
                {t('categories.nonEmployeeRoles')}
              </div>
              {nonEmployeeRolesList.length === 0 && (
                <div className="px-4 py-3 text-sm text-muted-foreground italic">
                  {t('noRolesYet')}
                </div>
              )}
              {nonEmployeeRolesList.map((role) => renderRoleItem(role, true))}
            </div>
          </div>

          {/* Right Panel — Permissions Table */}
          <div className="flex-1 flex flex-col min-h-0">
            {selectedRole ? (
              <>
                <div className="relative z-10 shrink-0 border-b border-border bg-card px-6 pb-4 pt-6">
                  <div className="flex items-center justify-between mb-1 gap-3">
                    <h3 className="text-lg font-semibold text-foreground truncate">
                      {t('permissionsTitle', { name: selectedRole.name })}
                    </h3>
                    {!isCoreSystemRole(selectedRole) && !editingCategory && (
                      <button
                        type="button"
                        onClick={() => setEditingCategory(true)}
                        className="text-xs text-muted-foreground hover:text-foreground font-medium transition-colors shrink-0"
                      >
                        {t('changeCategory')}
                      </button>
                    )}
                  </div>
                  {editingCategory && !isCoreSystemRole(selectedRole) ? (
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await rolesRepository.updateRole(selectedRole.id, {
                              category: 'EMPLOYEE'
                            });
                            showCustomToast(
                              t('messages.categoryUpdated'),
                              'SUCCESS'
                            );
                            setEditingCategory(false);
                            await fetchRoles();
                          } catch {
                            showCustomToast(
                              t('messages.categoryUpdateFailed'),
                              'ERROR'
                            );
                          }
                        }}
                        className={clsx(
                          'px-3 py-1.5 rounded-md border-2 text-center transition-colors text-sm',
                          categoryOf(selectedRole) === 'EMPLOYEE'
                            ? 'border-primary/40 bg-muted/40 text-foreground font-semibold'
                            : 'border-border bg-card text-muted-foreground hover:border-muted-foreground'
                        )}
                      >
                        {t('categories.employee')}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await rolesRepository.updateRole(selectedRole.id, {
                              category: 'NON_EMPLOYEE'
                            });
                            showCustomToast(
                              t('messages.categoryUpdated'),
                              'SUCCESS'
                            );
                            setEditingCategory(false);
                            await fetchRoles();
                          } catch {
                            showCustomToast(
                              t('messages.categoryUpdateFailed'),
                              'ERROR'
                            );
                          }
                        }}
                        className={clsx(
                          'px-3 py-1.5 rounded-md border-2 text-center transition-colors text-sm',
                          categoryOf(selectedRole) === 'NON_EMPLOYEE'
                            ? 'border-primary/40 bg-muted/40 text-foreground font-semibold'
                            : 'border-border bg-card text-muted-foreground hover:border-muted-foreground'
                        )}
                      >
                        {t('categories.nonEmployee')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCategory(false)}
                        className="text-xs text-muted-foreground hover:text-foreground ml-2"
                      >
                        {t('common:buttons.cancel')}
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {isTargetSuperAdmin
                        ? t('messages.superAdminImmutable')
                        : isTargetCareCoordinator || isTargetDsp
                          ? t('messages.systemRoleImmutable', {
                              name: selectedRole.name
                            })
                          : isEditingOwnRole && !isLoggedInSuperAdmin
                            ? t('messages.cannotEditOwnRole')
                            : !canEditPermissions
                              ? t('messages.noEditPermission', {
                                  name: selectedRole.name
                                })
                              : t('messages.configurePermissions', {
                                  name: selectedRole.name
                                })}
                    </p>
                  )}
                </div>

                {!isImmutable && selectedRoleId ? (
                  <div className="shrink-0 px-6 pb-4 max-w-2xl border-b border-gray-100">
                    <TagMultiSelect
                      includeAllTags
                      label={t('roleTagsLabel')}
                      value={roleTagIds}
                      onChange={setRoleTagIds}
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      {t('roleTagsHint')}
                    </p>
                  </div>
                ) : null}

                <div
                  className={clsx(
                    'flex min-h-0 flex-1 flex-col overflow-hidden',
                    isImmutable && 'justify-start'
                  )}
                >
                  <div
                    ref={permissionsTableScrollRef}
                    className={clsx(
                      'relative z-0 min-h-0 w-full overflow-y-auto overscroll-contain px-6',
                      isImmutable ? 'max-h-full shrink-0' : 'min-h-0 flex-1'
                    )}
                  >
                    <table className="w-full border-separate border-spacing-0">
                      <thead className="sticky top-0 z-20 bg-card">
                        <tr>
                          <th className="sticky top-0 z-20 border-b border-border bg-card py-3 px-4 text-left text-sm font-semibold text-foreground shadow-[0_1px_0_0_hsl(var(--border))] w-48">
                            {t('moduleColumn')}
                          </th>
                          <th className="sticky top-0 z-20 border-b border-border bg-card py-3 px-4 text-center text-sm font-semibold text-foreground shadow-[0_1px_0_0_hsl(var(--border))] w-28">
                            {t(`actions.${ACCESS_ACTION}`)}
                          </th>
                          {PERMISSION_ACTIONS.map((action) => (
                            <th
                              key={action}
                              className="sticky top-0 z-20 border-b border-border bg-card py-3 px-4 text-center text-sm font-semibold text-foreground shadow-[0_1px_0_0_hsl(var(--border))] w-28"
                            >
                              {t(`actions.${action}`)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {ORDERED_MODULE_KEYS.map((moduleKey) => {
                          const sidebarMeta =
                            getSidebarPresentationForRbacModule(moduleKey);
                          const moduleLabel = sidebarMeta
                            ? translateSidebarLabel(t, sidebarMeta.labelKey)
                            : t(`modules.${moduleKey}.label`);
                          const moduleDescription = t(
                            `modules.${moduleKey}.description`
                          );
                          const accessChecked =
                            isTargetSuperAdmin ||
                            (moduleAccess[moduleKey] ?? false);
                          const accessToggleAllowed =
                            !isImmutable &&
                            canActorToggleModuleAccess(
                              actorPermissions,
                              isLoggedInSuperAdmin,
                              moduleKey
                            );
                          const nestedEnabled = !isImmutable && accessChecked;

                          const accessTooltip = (
                            <div className="text-left space-y-1">
                              <div className="font-semibold text-white">
                                {t('permissionTooltips.title', {
                                  module: moduleLabel,
                                  action: t(`actions.${ACCESS_ACTION}`)
                                })}
                              </div>
                              <div className="text-[11px] text-white/80 font-normal border-t border-white/20 pt-1 leading-normal max-w-[280px] whitespace-normal">
                                {t(
                                  `permissionTooltips.descriptions.${ACCESS_ACTION}`,
                                  {
                                    module: moduleLabel,
                                    moduleDescription
                                  }
                                )}
                              </div>
                            </div>
                          );

                          return (
                            <tr
                              key={moduleKey}
                              className="border-b border-border hover:bg-muted/50 transition-colors"
                            >
                              <td className="py-3 px-4 text-sm font-medium text-foreground">
                                <div>{moduleLabel}</div>
                              </td>
                              <td className="text-center py-3 px-4">
                                {isImmutable ? (
                                  <Tooltip
                                    content={accessTooltip}
                                    placement="top"
                                  >
                                    <input
                                      type="checkbox"
                                      disabled
                                      readOnly
                                      checked={accessChecked}
                                      className={clsx(
                                        'checkbox_icon w-5 h-5 appearance-none border-2 rounded-md cursor-not-allowed',
                                        accessChecked
                                          ? 'bg-primary border-primary'
                                          : 'border-border bg-input-background opacity-40'
                                      )}
                                    />
                                  </Tooltip>
                                ) : accessToggleAllowed ? (
                                  <Tooltip
                                    content={accessTooltip}
                                    placement="top"
                                  >
                                    <label className="inline-flex items-center justify-center cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={accessChecked}
                                        onChange={(e) =>
                                          handleAccessChange(
                                            moduleKey,
                                            e.target.checked
                                          )
                                        }
                                        className="checkbox_icon w-5 h-5 appearance-none border-2 border-border rounded-md bg-input-background checked:bg-primary checked:border-primary focus:ring-2 focus:ring-primary/30 cursor-pointer"
                                      />
                                    </label>
                                  </Tooltip>
                                ) : (
                                  <Tooltip
                                    content={accessTooltip}
                                    placement="top"
                                  >
                                    <input
                                      type="checkbox"
                                      disabled
                                      readOnly
                                      checked={accessChecked}
                                      className={clsx(
                                        'checkbox_icon w-5 h-5 appearance-none border-2 rounded-md cursor-not-allowed',
                                        accessChecked
                                          ? 'bg-primary border-primary'
                                          : 'border-border bg-input-background opacity-40'
                                      )}
                                    />
                                  </Tooltip>
                                )}
                              </td>
                              {PERMISSION_ACTIONS.map((action) => {
                                const checked =
                                  permissions[moduleKey]?.[action] ?? false;
                                const actionToggleAllowed =
                                  nestedEnabled &&
                                  canActorTogglePermission(
                                    actorPermissions,
                                    isLoggedInSuperAdmin,
                                    moduleKey,
                                    action
                                  );
                                const actionLabel = t(
                                  getActionLabelKey(moduleKey, action)
                                );
                                const tooltipContent = (
                                  <div className="text-left space-y-1">
                                    <div className="font-semibold text-white">
                                      {t('permissionTooltips.title', {
                                        module: moduleLabel,
                                        action: actionLabel
                                      })}
                                    </div>
                                    <div className="text-[11px] text-white/80 font-normal border-t border-white/20 pt-1 leading-normal max-w-[280px] whitespace-normal">
                                      {t(
                                        getActionDescriptionKey(
                                          moduleKey,
                                          action
                                        ),
                                        {
                                          module: moduleLabel,
                                          moduleDescription
                                        }
                                      )}
                                    </div>
                                  </div>
                                );
                                const accessRequiredTooltip = (
                                  <div className="text-left space-y-1">
                                    <div className="font-semibold text-white">
                                      {t(
                                        'permissionTooltips.accessRequiredTitle',
                                        {
                                          module: moduleLabel
                                        }
                                      )}
                                    </div>
                                    <div className="text-[11px] text-white/80 font-normal border-t border-white/20 pt-1 leading-normal max-w-[280px] whitespace-normal">
                                      {t(
                                        'permissionTooltips.accessRequiredBody',
                                        {
                                          module: moduleLabel,
                                          action: actionLabel
                                        }
                                      )}
                                    </div>
                                  </div>
                                );
                                const accessBlocked =
                                  !isImmutable &&
                                  !isTargetSuperAdmin &&
                                  !accessChecked;
                                const readOnlyCheckboxClass = clsx(
                                  'checkbox_icon w-5 h-5 appearance-none border-2 rounded-md cursor-not-allowed',
                                  isTargetSuperAdmin || checked
                                    ? 'bg-primary border-primary'
                                    : 'border-border bg-input-background opacity-40'
                                );
                                return (
                                  <td
                                    key={action}
                                    className="text-center py-3 px-4"
                                  >
                                    {accessBlocked ? (
                                      <Tooltip
                                        content={accessRequiredTooltip}
                                        placement="top"
                                        delay={[0, 0]}
                                      >
                                        <button
                                          type="button"
                                          className="inline-flex items-center justify-center rounded-md cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-primary/30"
                                          aria-label={t(
                                            'permissionTooltips.accessRequiredAria',
                                            {
                                              module: moduleLabel,
                                              action: actionLabel
                                            }
                                          )}
                                        >
                                          <span
                                            className={readOnlyCheckboxClass}
                                            aria-hidden
                                          />
                                        </button>
                                      </Tooltip>
                                    ) : isImmutable ||
                                      !nestedEnabled ||
                                      !actionToggleAllowed ? (
                                      <Tooltip
                                        content={tooltipContent}
                                        placement="top"
                                      >
                                        <input
                                          type="checkbox"
                                          disabled
                                          readOnly
                                          checked={
                                            isTargetSuperAdmin || checked
                                          }
                                          className={readOnlyCheckboxClass}
                                        />
                                      </Tooltip>
                                    ) : (
                                      <Tooltip
                                        content={tooltipContent}
                                        placement="top"
                                      >
                                        <label className="inline-flex items-center justify-center cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={(e) =>
                                              handlePermissionChange(
                                                moduleKey,
                                                action,
                                                e.target.checked
                                              )
                                            }
                                            className="checkbox_icon w-5 h-5 appearance-none border-2 border-border rounded-md bg-input-background checked:bg-primary checked:border-primary focus:ring-2 focus:ring-primary/30 cursor-pointer"
                                          />
                                        </label>
                                      </Tooltip>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {!isImmutable && (
                    <div className="shrink-0 p-6 border-t border-border bg-muted/50 flex items-center justify-end gap-3">
                      <Button
                        variant="none"
                        onClick={handleClear}
                        isDisabled={!hasChanges}
                        className="px-4! py-2! text-sm! text-foreground border border-border rounded-md! hover:bg-muted disabled:cursor-not-allowed"
                      >
                        {t('common:buttons.cancel')}
                      </Button>
                      <Button
                        variant="none"
                        onClick={handleSave}
                        isDisabled={!hasChanges || isSaving}
                        className="px-4! py-2! text-sm! bg-primary text-white rounded-md! hover:bg-primary/90 disabled:cursor-not-allowed flex items-center gap-2!"
                      >
                        {isSaving ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            {t('saving')}
                          </>
                        ) : (
                          <>{t('saveChanges')}</>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                {t('selectRolePrompt')}
              </div>
            )}
          </div>
        </div>
      </div>
      <ConfirmationModal
        isOpen={roleToDelete !== null}
        onClose={() => setRoleToDelete(null)}
        onConfirm={handleConfirmDelete}
        title={t('deleteTitle')}
        description={t('deleteDescription', { name: roleToDelete?.name ?? '' })}
        isLoading={isDeleting}
        confirmButtonText={t('common:buttons.delete')}
        cancelButtonText={t('common:buttons.cancel')}
        confirmButtonVariant="danger"
        iconName="delete"
        iconContainerClassName="bg-red-50 dark:bg-red-950/40"
        iconClassName="icon-wrapper w-6 h-6 text-red-600 dark:text-red-500"
      />
    </div>
  );
};

export default RolesPermissions;
