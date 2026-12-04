import { USER_ROLE } from '@/api/types/user.dto';

export function isChatAdminRole(roleSlug?: string | null): boolean {
  const slug = roleSlug?.toUpperCase();
  return slug === USER_ROLE.ADMIN || slug === USER_ROLE.SUPERADMIN;
}
