import Spinner from '@lib/Common/Loader/Spinner';

const VerifyingAccess = () => {
  return (
    <>
      <div>Verifying Access</div>
      <Spinner />
      <p>please wait while we authenticate your credentials.</p>
    </>
  );
};
export default VerifyingAccess;
