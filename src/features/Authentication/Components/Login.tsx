import { useState } from 'react';

import LoginForm from './LoginForm';
import VerifyingAccess from './VerifyingAccess';

const Login = () => {
  const [isVerifying, setIsVerifying] = useState(false);

  return (
    <>
      <LoginForm
        setIsVerifying={setIsVerifying}
        className={isVerifying ? 'hidden' : 'block'}
      />
      <VerifyingAccess className={isVerifying ? 'block' : 'hidden'} />
    </>
  );
};
export default Login;
