import { IOrg } from './org.dto';
import { User } from './user.dto';

export interface IPatient {
  id: string;
  orgId: string;
  org: IOrg;
  firstName: string;
  lastName: string;
  Address: string;
  createdAt: string;
  updatedAt: string;
}

export interface IClientUser {
  clientId: string;
  userId: string;
  createdAt: string;
  caregiver: Partial<User>;
}

export interface IClient {
  id: string;
  firstName: string;
  lastName: string;
  caregiverPatients: IClientUser[];
  address: string;
  notes?: string;
  phone?: string;
  primaryContactName?: string | null;
  primaryContactPhone?: string | null;
  profileImageFileId?: string | null;
  carePlanCustomOptions?: string[];
  /** When true, DSP can use internal/external 2:1 care for this client. */
  allowTwoToOneCare?: boolean;
  allowThreeToOneCare?: boolean;
  lastCallAt?: string | null;
  /** GET /patient/:id: whether the caller may edit this client (View Client Edit button). */
  canEdit?: boolean;
  createdAt: string;
  updatedAt: string;
}
