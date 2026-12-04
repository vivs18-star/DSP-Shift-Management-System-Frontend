import { ROUTES } from '@constant/routesPath';
import AuthVisualLayout, {
  type AuthVisualVariant
} from '@features/Authentication/Components/AuthVisualLayout';
import ForgetPassword from '@features/Authentication/Components/ForgetPassword';
import Login from '@features/Authentication/Components/Login';
import PasswordChanged from '@features/Authentication/Components/PasswordChanged';
import ResetPassword from '@features/Authentication/Components/ResetPassword';
import VerificationCode from '@features/Authentication/Components/VerificationCode';
import { useLocation } from 'react-router-dom';

const AuthenticationPage = () => {
  const location = useLocation();
  const isLogin = location.pathname === ROUTES.LOGIN.path;
  const isForgot = location.pathname === ROUTES.FORGET_PASSWORD.path;
  const isVerifyCode = location.pathname === ROUTES.VERIFICATION_CODE.path;
  const isReset = location.pathname === ROUTES.RESET_PASSWORD.path;
  const isPasswordChanged = location.pathname === ROUTES.PASSWORD_CHANGED.path;

  const visualVariant: AuthVisualVariant = isForgot
    ? 'forgot'
    : isVerifyCode
      ? 'verification'
      : isReset
        ? 'reset'
        : isPasswordChanged
          ? 'success'
          : 'login';

  return (
    <AuthVisualLayout variant={visualVariant}>
      {isLogin && <Login />}
      {isForgot && <ForgetPassword />}
      {isReset && <ResetPassword />}
      {isPasswordChanged && <PasswordChanged />}
      {isVerifyCode && <VerificationCode />}
    </AuthVisualLayout>
  );
};
export default AuthenticationPage;
