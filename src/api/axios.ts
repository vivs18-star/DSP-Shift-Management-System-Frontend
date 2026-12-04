/**
 * Legacy axios exports for backward compatibility
 * New code should use BaseApiClient or repository pattern
 */
import { AxiosRequestConfig } from 'axios';

import { apiClient, PERMISSION_ERROR, PERMISSION_QUERY_KEYS_NAME } from './BaseApiClient';

// Re-export constants
export { PERMISSION_ERROR, PERMISSION_QUERY_KEYS_NAME };

// Export methods that use the configured instance (backward compatibility)
export const axiosGet = async <T>(url: string, config?: AxiosRequestConfig) => {
  return apiClient.get<T>(url, config);
};

export const axiosPost = async <T>(
  url: string,
  { data, ...config }: { data?: object } & AxiosRequestConfig = {}
) => {
  return apiClient.post<T>(url, data, config);
};

export const axiosPatch = async <T>(
  url: string,
  { data, ...config }: { data?: object } & AxiosRequestConfig = {}
) => {
  return apiClient.patch<T>(url, data, config);
};

export const axiosPut = async <T>(
  url: string,
  { data, ...config }: { data?: object } & AxiosRequestConfig = {}
) => {
  return apiClient.put<T>(url, data, config);
};

export const axiosDelete = async <T>(url: string, config?: AxiosRequestConfig) => {
  return apiClient.delete<T>(url, config);
};

// Export the configured instance for direct use if needed
export default apiClient.getInstance();
