export const authQueryKey = {
  login: (params?: object) => ['login', params].filter((d) => d !== undefined),
  resetPassword: (params?: object) =>
    ['reset-password', params].filter((d) => d !== undefined),
  setPassword: (params?: object) =>
    ['set-password', params].filter((d) => d !== undefined),
  forgetPassword: (params?: object) =>
    ['reset-password', params].filter((d) => d !== undefined),
  refreshToken: (params?: object) =>
    ['refreshToken', params].filter((d) => d !== undefined),
  verifyOTP: (params?: object) =>
    ['verifyOTP', params].filter((d) => d !== undefined),
  verifyLoginOtp: (params?: object) =>
    ['verifyLoginOtp', params].filter((d) => d !== undefined),
  myPermissions: () => ['permissions'] as const,
  changePassword: () => ['change-password'] as const,
  changeOwnPassword: () => ['change-own-password'] as const
};
