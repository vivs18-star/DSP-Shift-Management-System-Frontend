import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { BASE_URL } from '@constant/index';
import axios from 'axios';

// ─── Types ────────────────────────────────────────────────────────

export type ApplicationOption = {
  id: string;
  category: string;
  label: string;
};

export type FormContextResponse = {
  orgName: string;
  options: ApplicationOption[];
};

export type SubmitApplicationPayload = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  addressLine1?: string;
  city?: string;
  state?: string;
  zip?: string;
  county?: string;
  emergencyShiftCoverage: boolean;
  ableToTransport: boolean;
  hasOwnVehicle: boolean;
  medicationManagement: boolean;
  medicalEquipment: boolean;
  pbspSupport: boolean;
  oisCertification: boolean;
  aboutMe?: string;
  otherNurseSkills?: string;
  otherUnwillingTasks?: string;
  signatureName: string;
  selections: Array<{
    systemConfigId: string;
    weekday?: string;
    explanation?: string;
  }>;
  website?: string;
};

export type ApplicationListItem = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  county: string | null;
  state: string | null;
  status: 'NEW' | 'CONVERTED' | 'ARCHIVED';
  submittedAt: string;
  emailAlreadyUser: boolean;
};

export type ApplicationListResponse = {
  items: ApplicationListItem[];
  total: number;
  page: number;
  limit: number;
};

export type ApplicationDetail = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  addressLine1: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  county: string | null;
  emergencyShiftCoverage: boolean;
  ableToTransport: boolean;
  hasOwnVehicle: boolean;
  medicationManagement: boolean;
  medicalEquipment: boolean;
  pbspSupport: boolean;
  oisCertification: boolean;
  aboutMe: string | null;
  otherNurseSkills: string | null;
  otherUnwillingTasks: string | null;
  signatureName: string;
  signedAt: string;
  status: 'NEW' | 'CONVERTED' | 'ARCHIVED';
  submittedAt: string;
  selections: Array<{
    systemConfigId: string;
    category: string;
    label: string;
    weekday: string | null;
    explanation: string | null;
  }>;
  emailAlreadyUser: boolean;
  existingUserId: string | null;
};

export type LinkInfoResponse = {
  token: string | null;
  enabled: boolean;
};

export type DspApplicationInviteEmailTemplate = {
  key: string;
  name: string;
  subject: string;
  body: string;
  placeholders: string[];
};

export type BulkInviteEmailResult = {
  sent: number;
  failed: number;
  total: number;
  failures: Array<{ email: string; error: string }>;
};

export type ConvertResponse = {
  applicationId: string;
  userId: string;
  status: string;
};

// ─── Public (no auth) ─────────────────────────────────────────────

const publicApi = axios.create({ baseURL: `${BASE_URL}/api` });

export const dspApplicationPublicApi = {
  getFormContext: async (token: string): Promise<FormContextResponse> => {
    const { data } = await publicApi.get<ResponseData<FormContextResponse>>(
      `/public/dsp-application/${encodeURIComponent(token)}`
    );
    return data.data;
  },

  submit: async (
    token: string,
    payload: SubmitApplicationPayload
  ): Promise<{ id: string }> => {
    const { data } = await publicApi.post<ResponseData<{ id: string }>>(
      `/public/dsp-application/${encodeURIComponent(token)}`,
      payload
    );
    return data.data;
  }
};

// ─── Admin (auth via BaseApiClient) ───────────────────────────────

export class DspApplicationRepository extends BaseApiClient {
  private readonly basePath = '/dsp-applications';

  constructor() {
    super();
  }

  async getCount(): Promise<number> {
    const response = await this.get<ResponseData<number>>(
      `${this.basePath}/count`
    );
    return response.data.data;
  }

  async list(
    params: Record<string, string | number | boolean | undefined>
  ): Promise<ApplicationListResponse> {
    const response = await this.get<ResponseData<ApplicationListResponse>>(
      this.basePath,
      { params }
    );
    return response.data.data;
  }

  async getDetail(id: string): Promise<ApplicationDetail> {
    const response = await this.get<ResponseData<ApplicationDetail>>(
      `${this.basePath}/${id}`
    );
    return response.data.data;
  }

  async archive(id: string): Promise<{ id: string; status: string }> {
    const response = await this.patch<
      ResponseData<{ id: string; status: string }>
    >(`${this.basePath}/${id}/archive`);
    return response.data.data;
  }

  async convert(id: string): Promise<ConvertResponse> {
    const response = await this.post<ResponseData<ConvertResponse>>(
      `${this.basePath}/${id}/convert`
    );
    return response.data.data;
  }

  async getLinkInfo(): Promise<LinkInfoResponse> {
    const response = await this.get<ResponseData<LinkInfoResponse>>(
      `${this.basePath}/link/info`
    );
    return response.data.data;
  }

  async regenerateLink(): Promise<LinkInfoResponse> {
    const response = await this.post<ResponseData<LinkInfoResponse>>(
      `${this.basePath}/link/regenerate`
    );
    return response.data.data;
  }

  async toggleLink(enabled: boolean): Promise<LinkInfoResponse> {
    const response = await this.post<ResponseData<LinkInfoResponse>>(
      `${this.basePath}/link/toggle`,
      { enabled }
    );
    return response.data.data;
  }

  /**
   * The application link is built on the server from FRONTEND_BASE_URL and
   * the org's token, so only the recipient is sent.
   */
  async emailLink(to: string): Promise<void> {
    await this.post(`${this.basePath}/link/email`, { to });
  }

  async getInviteEmailTemplate(): Promise<DspApplicationInviteEmailTemplate> {
    const response = await this.get<
      ResponseData<DspApplicationInviteEmailTemplate>
    >(`${this.basePath}/invite-email-template`);
    return response.data.data;
  }

  async updateInviteEmailTemplate(payload: {
    subject: string;
    body: string;
  }): Promise<DspApplicationInviteEmailTemplate> {
    const response = await this.patch<
      ResponseData<DspApplicationInviteEmailTemplate>
    >(`${this.basePath}/invite-email-template`, payload);
    return response.data.data;
  }

  async bulkInviteEmail(emails: string[]): Promise<BulkInviteEmailResult> {
    const response = await this.post<ResponseData<BulkInviteEmailResult>>(
      `${this.basePath}/link/bulk-email`,
      { emails }
    );
    return response.data.data;
  }
}

export const dspApplicationRepository = new DspApplicationRepository();
