import axios from 'axios';

/** Request was canceled because auth token is not ready or the caller aborted. */
export const isApiCanceledError = (error: unknown): boolean => {
  if (axios.isCancel(error)) {
    return true;
  }

  return (
    error instanceof Error &&
    (error.message === 'No active session' || error.name === 'CanceledError')
  );
};
