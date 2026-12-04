import React, { useEffect, useMemo } from 'react';

import { useGetTags } from '@api/tags';
import Select from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import type { TagDto } from '@api/types/tags.dto';

export interface TagMultiSelectProps {
  label?: string;
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  error?: string;
  /** Only tags linked to this role in System Settings. */
  roleId?: string | null;
  /** Tags linked to any of these roles (e.g. client editors). */
  roleIds?: string[];
  /** Skip role filter and show every active tag. */
  includeAllTags?: boolean;
}

const TagMultiSelect: React.FC<TagMultiSelectProps> = ({
  label,
  value,
  onChange,
  disabled,
  error,
  roleId,
  roleIds,
  includeAllTags = false
}) => {
  const { t } = useTranslation('common');
  const fieldLabel = label ?? t('tags.labelOptional');
  const filterReady =
    includeAllTags || Boolean(roleId) || Boolean(roleIds?.length);

  const { data: tags = [], isLoading } = useGetTags({
    roleId: roleId ?? undefined,
    roleIds,
    includeAllTags,
    enabled: filterReady
  });

  const list = useMemo((): TagDto[] => {
    if (Array.isArray(tags)) return tags as TagDto[];
    if (
      tags &&
      typeof tags === 'object' &&
      Array.isArray((tags as { rows?: TagDto[] }).rows)
    ) {
      return (tags as { rows: TagDto[] }).rows;
    }
    return [];
  }, [tags]);

  const options = useMemo(
    () =>
      list.map((tag) => ({
        value: tag.id,
        label:
          tag.expirationDays != null
            ? `${tag.label} (${t('tags.expirationDays', { count: tag.expirationDays })})`
            : `${tag.label} (${t('tags.permanent')})`
      })),
    [list, t]
  );

  const allowedIds = useMemo(() => new Set(list.map((tag) => tag.id)), [list]);

  useEffect(() => {
    if (!filterReady || isLoading) return;
    const pruned = value.filter((id) => allowedIds.has(id));
    if (pruned.length !== value.length) {
      onChange(pruned);
    }
  }, [filterReady, isLoading, allowedIds, value, onChange]);

  const placeholder = !filterReady
    ? t('tags.selectRoleFirst')
    : isLoading
      ? t('tags.loading')
      : list.length === 0
        ? t('tags.noneForRole')
        : t('tags.select');

  return (
    <Select
      label={fieldLabel}
      isMulti
      options={options}
      value={options.filter((o) => value.includes(String(o.value)))}
      onChange={(val: unknown) => {
        if (Array.isArray(val)) {
          onChange((val as { value: string }[]).map((v) => String(v.value)));
        } else {
          onChange([]);
        }
      }}
      placeholder={placeholder}
      isDisabled={disabled || isLoading || !filterReady}
      error={error}
    />
  );
};

export default TagMultiSelect;
