export interface GroupMemberDTO {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  role: { name: string; slug: string } | null;
}

export interface GroupDTO {
  id: string;
  name: string;
  description: string | null;
  status: 'active' | 'inactive';
  members: GroupMemberDTO[];
  memberCount: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
}

export interface CreateGroupPayload {
  name: string;
  description?: string;
  status?: string;
  memberIds?: string[];
}

export type UpdateGroupPayload = Partial<CreateGroupPayload>;
