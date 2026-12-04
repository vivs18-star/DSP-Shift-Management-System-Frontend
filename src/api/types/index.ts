import { AxiosResponse } from 'axios';

/** `T` is the exact payload the endpoint returns; use `ApiResponse<X[]>` for lists. */
export interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
  error?: string;
  timestamp?: string;
}

export type AxiosApiResponse<T> = AxiosResponse<ApiResponse<T>>;

/**
 * Standard backend envelope. `T` is the exact payload shape the endpoint
 * returns — use `ResponseData<PaginatedData<X>>` for paginated endpoints
 * rather than widening `data` here.
 */
export interface ResponseData<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface PaginatedData<T> {
  rows: Partial<T>[];
  total: number;
  currentPage: number;
  pageSize: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}
