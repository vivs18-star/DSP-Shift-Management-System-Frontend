import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  CertificationLicenseDspGroupDto,
  CertificationLicenseRowDto,
  ComplianceListResponse,
  ContinuingEducationDspGroupDto,
  ContinuingEducationRowDto,
  UpsertCertificationLicenseDto,
  UpsertContinuingEducationDto
} from '@api/types/userCompliance.dto';

export class UserComplianceRepository extends BaseApiClient {
  private readonly basePath = '/user';

  constructor() {
    super();
  }

  async getCertificationLicenses(params: object) {
    const response = await this.get<
      ResponseData<ComplianceListResponse<CertificationLicenseDspGroupDto>>
    >(`${this.basePath}/certification-licenses`, { params });
    return response.data;
  }

  async createCertificationLicense(data: UpsertCertificationLicenseDto) {
    const response = await this.post<ResponseData<CertificationLicenseRowDto>>(
      `${this.basePath}/certification-licenses`,
      data
    );
    return response.data;
  }

  async updateCertificationLicense(
    id: string,
    data: Partial<UpsertCertificationLicenseDto>
  ) {
    const response = await this.put<ResponseData<CertificationLicenseRowDto>>(
      `${this.basePath}/certification-licenses/${id}`,
      data
    );
    return response.data;
  }

  async deleteCertificationLicense(id: string) {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/certification-licenses/${id}`
    );
    return response.data;
  }

  async getContinuingEducation(params: object) {
    const response = await this.get<
      ResponseData<ComplianceListResponse<ContinuingEducationDspGroupDto>>
    >(`${this.basePath}/continuing-education`, { params });
    return response.data;
  }

  async createContinuingEducation(data: UpsertContinuingEducationDto) {
    const response = await this.post<ResponseData<ContinuingEducationRowDto>>(
      `${this.basePath}/continuing-education`,
      data
    );
    return response.data;
  }

  async updateContinuingEducation(
    id: string,
    data: Partial<UpsertContinuingEducationDto>
  ) {
    const response = await this.put<ResponseData<ContinuingEducationRowDto>>(
      `${this.basePath}/continuing-education/${id}`,
      data
    );
    return response.data;
  }

  async deleteContinuingEducation(id: string) {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/continuing-education/${id}`
    );
    return response.data;
  }
}

export const userComplianceRepository = new UserComplianceRepository();
