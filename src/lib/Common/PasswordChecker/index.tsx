import { useEffect, useState } from 'react';

import Icon from '@/lib/Common/Icon';

export interface PasswordCheckerInterface {
  password: string;
  confirmPassword?: string;
  showMatchValidation?: boolean;
}

const PasswordChecker = ({
  password = '',
  confirmPassword = '',
  showMatchValidation = false
}: PasswordCheckerInterface) => {
  const [validatePassword, setValidatePassword] = useState({
    uppercase: false,
    lowercase: false,
    number: false,
    specialCharacter: false,
    length: false,
    match: showMatchValidation ? password === confirmPassword : true
  });

  const handleValidatePassword = () => {
    const uppercaseRegex = /[A-Z]/;
    const lowercaseRegex = /[a-z]/;
    const numberRegex = /[0-9]/;
    const specialCharacterRegex = /[@#$%^&*(),.?":{}|<>!]/;

    setValidatePassword({
      uppercase: uppercaseRegex.test(password),
      lowercase: lowercaseRegex.test(password),
      number: numberRegex.test(password),
      specialCharacter: specialCharacterRegex.test(password),
      length: password.length >= 8,
      match: confirmPassword.length > 0 && password === confirmPassword
    });
  };

  const customClass = (key: string) =>
    `flex items-start gap-2 
     ${validatePassword[key as keyof typeof validatePassword] ? '' : ''}`;

  const validationList = [
    ...(showMatchValidation
      ? [{ title: 'Password must match', key: 'match' }]
      : []),
    { title: 'At least 8 characters', key: 'length' },
    { title: 'Contains one lowercase letter', key: 'lowercase' },
    { title: 'Contains one uppercase letter', key: 'uppercase' },
    { title: 'Contain one number', key: 'number' },
    {
      title: 'Contain one special character (@,#,$,%, etc.)',
      key: 'specialCharacter'
    }
  ];

  useEffect(() => {
    handleValidatePassword();
  }, [password, confirmPassword]);

  return (
    <ul className="flex flex-col gap-2.5">
      {validationList.map((element, index) => (
        <li key={index} className={customClass(element.key)}>
          <Icon
            name={
              validatePassword[element.key as keyof typeof validatePassword]
                ? 'check'
                : 'x'
            }
            className={`size-[18px] p-0.75 rounded-full stroke-2 stroke-[#ffffff] relative top-[-1px] ${validatePassword[element.key as keyof typeof validatePassword] ? 'bg-success700' : 'bg-error600'}`}
          />
          <span className="inline-block leading-5 text-[14px] font-medium text-grey500">
            {element.title}
          </span>
        </li>
      ))}
    </ul>
  );
};

export default PasswordChecker;
