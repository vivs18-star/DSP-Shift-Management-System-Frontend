import { useMemo } from 'react';

import { userQueryKeyMap } from '@api/common/user.queryKey';
import { userRepository } from '@api/repositories/user';
import { USER_ROLE } from '@api/types/user.dto';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useQueries } from '@tanstack/react-query';

import {
  dedupeUserOptions,
  normalizeUserOptionsResponse,
  userToSelectOption,
  type WorkflowUserOptionRow
} from '../utils/workflowUserOptions';

import type { OptionTypeGlobal } from '@lib/Common/Select';

export function useWorkflowRecipientUserLists() {
  const user = useAppSelector(currentUser);
  const queries = useQueries({
    queries: [
      {
        queryKey: userQueryKeyMap.userList({
          userType: USER_ROLE.DSP,
          status: 'ACTIVE',
          optionsOnly: 'true'
        }),
        queryFn: () =>
          userRepository.getUserList({
            userType: USER_ROLE.DSP,
            status: 'ACTIVE',
            optionsOnly: 'true'
          })
      },
      {
        queryKey: userQueryKeyMap.userList({
          userType: USER_ROLE.ADMIN,
          optionsOnly: 'true'
        }),
        queryFn: () =>
          userRepository.getUserList({
            userType: USER_ROLE.ADMIN,
            optionsOnly: 'true'
          })
      },
      {
        queryKey: userQueryKeyMap.userList({
          userType: USER_ROLE.SUPERADMIN,
          optionsOnly: 'true'
        }),
        queryFn: () =>
          userRepository.getUserList({
            userType: USER_ROLE.SUPERADMIN,
            optionsOnly: 'true'
          })
      },
      {
        queryKey: userQueryKeyMap.userList({
          userType: USER_ROLE.CARE_COORDINATOR,
          optionsOnly: 'true'
        }),
        queryFn: () =>
          userRepository.getUserList({
            userType: USER_ROLE.CARE_COORDINATOR,
            optionsOnly: 'true'
          })
      }
    ]
  });

  const dspUsers = useMemo(
    () =>
      dedupeUserOptions(normalizeUserOptionsResponse(queries[0].data)).filter(
        (u) => u.id !== user?.id
      ),
    [queries[0].data, user?.id]
  );

  const adminUsers = useMemo(() => {
    const merged = [
      ...normalizeUserOptionsResponse(queries[1].data),
      ...normalizeUserOptionsResponse(queries[2].data)
    ];
    return dedupeUserOptions(merged).filter((u) => u.id !== user?.id);
  }, [queries[1].data, queries[2].data, user?.id]);

  const careCoordinatorUsers = useMemo(
    () =>
      dedupeUserOptions(normalizeUserOptionsResponse(queries[3].data)).filter(
        (u) => u.id !== user?.id
      ),
    [queries[3].data, user?.id]
  );

  const allUsersMap = useMemo(() => {
    const map = new Map<string, WorkflowUserOptionRow>();
    [...dspUsers, ...adminUsers, ...careCoordinatorUsers].forEach((u) => {
      if (u.id) map.set(u.id, u);
    });
    return map;
  }, [adminUsers, careCoordinatorUsers, dspUsers]);

  const dspOptions = useMemo(
    () => dspUsers.map(userToSelectOption),
    [dspUsers]
  );
  const adminOptions = useMemo(
    () => adminUsers.map(userToSelectOption),
    [adminUsers]
  );
  const careCoordinatorOptions = useMemo(
    () => careCoordinatorUsers.map(userToSelectOption),
    [careCoordinatorUsers]
  );

  const optionsByRole = useMemo(
    () => ({
      DSP: dspOptions,
      ADMIN: adminOptions,
      CARE_COORDINATOR: careCoordinatorOptions
    }),
    [adminOptions, careCoordinatorOptions, dspOptions]
  );

  const isLoading =
    queries[0].isFetching ||
    queries[1].isFetching ||
    queries[2].isFetching ||
    queries[3].isFetching;

  const selectedOptionsForIds = (
    ids: string[],
    roleKey: keyof typeof optionsByRole
  ): OptionTypeGlobal[] => {
    const byValue = new Map(optionsByRole[roleKey].map((o) => [o.value, o]));
    return ids.map((id) => byValue.get(id) ?? { value: id, label: id });
  };

  return {
    dspUsers,
    adminUsers,
    careCoordinatorUsers,
    allUsersMap,
    optionsByRole,
    isLoading,
    selectedOptionsForIds
  };
}
