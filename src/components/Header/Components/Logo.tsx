import Image from '@lib/Common/Image';

import LogoImage from '@/assets/images/Logo.png';

const Logo = ({ large }: { large?: boolean }) => {
  return (
    <Image
      imgPath={LogoImage}
      className={large ? 'w-20 md:w-24' : 'w-50px md:h-50px'}
      imageClassName="object-contain"
    />
  );
};

export default Logo;
