import { useMutation, useQuery } from '@api/index';
import { userComplianceRepository } from '@api/repositories/userCompliance';
import {
  UpsertCertificationLicenseDto,
  UpsertContinuingEducationDto
} from '@api/types/userCompliance.dto';
import { useQueryClient } from '@tanstack/react-query';

const userComplianceKeys = {
  certificationLicenses: (params: object) =>
    ['user-compliance', 'certification-licenses', params] as const,
  continuingEducation: (params: object) =>
    ['user-compliance', 'continuing-education', params] as const
};

export const useGetCertificationLicenses = (params: object) =>
  useQuery({
    queryKey: userComplianceKeys.certificationLicenses(params),
    queryFn: () => userComplianceRepository.getCertificationLicenses(params)
  });

export const useCreateCertificationLicense = () => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: (data: UpsertCertificationLicenseDto) =>
      userComplianceRepository.createCertificationLicense(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-compliance'] });
    }
  });
};

export const useUpdateCertificationLicense = () => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: (params: {
      id: string;
      data: Partial<UpsertCertificationLicenseDto>;
    }) =>
      userComplianceRepository.updateCertificationLicense(
        params.id,
        params.data
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-compliance'] });
    }
  });
};

export const useDeleteCertificationLicense = () => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: (id: string) =>
      userComplianceRepository.deleteCertificationLicense(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-compliance'] });
    }
  });
};

export const useGetContinuingEducation = (params: object) =>
  useQuery({
    queryKey: userComplianceKeys.continuingEducation(params),
    queryFn: () => userComplianceRepository.getContinuingEducation(params)
  });

export const useCreateContinuingEducation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: (data: UpsertContinuingEducationDto) =>
      userComplianceRepository.createContinuingEducation(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-compliance'] });
    }
  });
};

export const useUpdateContinuingEducation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: (params: {
      id: string;
      data: Partial<UpsertContinuingEducationDto>;
    }) =>
      userComplianceRepository.updateContinuingEducation(
        params.id,
        params.data
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-compliance'] });
    }
  });
};

export const useDeleteContinuingEducation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: (id: string) =>
      userComplianceRepository.deleteContinuingEducation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-compliance'] });
    }
  });
};
