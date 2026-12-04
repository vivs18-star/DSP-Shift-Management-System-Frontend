import { useGetRoles } from '@api/roles';
import { formatRoleDisplayName } from '@helper/index';
import { Controller, type Control } from 'react-hook-form';

import type { ReleaseUpdateSchemaType } from '@/schema/releaseUpdateSchema';

import type { RoleDto } from '@api/repositories/roles';

type Props = {
  control: Control<ReleaseUpdateSchemaType>;
  errorMessage?: string;
};

const ReleaseRoleAudienceFields: React.FC<Props> = ({
  control,
  errorMessage
}) => {
  const { data: rolesData, isLoading } = useGetRoles();
  const roles = (rolesData?.data ?? []) as RoleDto[];

  return (
    <div className="sm:col-span-2 rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Audience
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Who should see this update.
      </p>
      <Controller
        name="targetAllUsers"
        control={control}
        render={({ field: audienceMode }) => (
          <>
            <div className="mt-3 flex flex-wrap gap-5">
              <label className="flex items-center gap-2 text-sm font-medium text-foreground">
                <input
                  type="radio"
                  className="size-4 accent-primary"
                  checked={audienceMode.value}
                  onChange={() => audienceMode.onChange(true)}
                />
                All Users
              </label>
              <label className="flex items-center gap-2 text-sm font-medium text-foreground">
                <input
                  type="radio"
                  className="size-4 accent-primary"
                  checked={!audienceMode.value}
                  onChange={() => audienceMode.onChange(false)}
                />
                Specific Roles
              </label>
            </div>
            {!audienceMode.value ? (
              <Controller
                name="roleIds"
                control={control}
                render={({ field: roleField }) => (
                  <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-3">
                    {isLoading ? (
                      <p className="text-sm text-muted-foreground">
                        Loading roles…
                      </p>
                    ) : roles.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No roles available.
                      </p>
                    ) : (
                      roles.map((role) => {
                        const checked = roleField.value.includes(role.id);
                        return (
                          <label
                            key={role.id}
                            className="flex items-center gap-2 text-sm text-foreground"
                          >
                            <input
                              type="checkbox"
                              className="size-4 accent-primary"
                              checked={checked}
                              onChange={() => {
                                const next = checked
                                  ? roleField.value.filter(
                                      (id) => id !== role.id
                                    )
                                  : [...roleField.value, role.id];
                                roleField.onChange(next);
                              }}
                            />
                            {formatRoleDisplayName(role.name, role.slug)}
                          </label>
                        );
                      })
                    )}
                  </div>
                )}
              />
            ) : null}
          </>
        )}
      />
      {errorMessage ? (
        <p className="mt-2 text-sm text-red-500">{errorMessage}</p>
      ) : null}
    </div>
  );
};

export default ReleaseRoleAudienceFields;
