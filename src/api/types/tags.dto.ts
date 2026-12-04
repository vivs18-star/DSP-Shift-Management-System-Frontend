export interface TagDto {
  id: string;
  orgId: string;
  label: string;
  expirationDays: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  /** Role UUIDs allowed to use this tag in pickers (from tag_roles). */
  roleIds?: string[];
}

export interface TagAssignmentRowDto {
  assignmentId: string;
  tagId: string;
  label: string;
  expirationDays: number | null;
  attachedAt: string;
  expiresAt: string | null;
}

export type TagAssignmentSubject =
  | 'user'
  | 'role'
  | 'care-coordinator'
  | 'patient';
