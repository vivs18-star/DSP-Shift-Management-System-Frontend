import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';

interface ErrorProps {
  path?: string;
  errorMessage?: string | null;
}

export const Error: React.FC<ErrorProps> = ({ errorMessage }) => {
  const handleReload = async () => {
    const { purgeStaleAppCaches } =
      await import('@/lib/cache/appCacheBootstrap');
    await purgeStaleAppCaches({ unregisterServiceWorker: true });
    window.location.reload();
  };
  return (
    <div className="absolute left-2/4 top-2/4 -translate-2/4 max-w-655px w-full">
      <div className="flex flex-col items-center gap-5 sm:gap-30px w-full px-5">
        <div className="w-20 sm:w-28 lg:w-32 h-20 sm:h-28 lg:h-32 rounded-full flex items-center justify-center bg-primary/20 dark:bg-[#ffffff]">
          <Icon
            name="error"
            className="icon-wrapper h-11 sm:h-14 lg:h-68px text-primary"
          />
        </div>
        <div className="flex flex-col gap-3 sm:gap-5 items-center">
          <h3 className="text-26px sm:text-4xl lg:text-44px font-bold leading-9 sm:leading-12 lg:leading-16 text-primary text-center dark:text-[#ffffff]">
            Something went wrong
          </h3>
          <p className="text-15px sm:text-lg lg:text-xl font-normal leading-6 lg:leading-7 text-primary text-center dark:text-[#ffffff]">
            We're sorry, but we encountered an unexpected error. Don't worry,
            our team has been notified and is working on it.
          </p>
          {/* Raw error details are only shown in development; production
              users always see the generic screen above. */}
          {import.meta.env.DEV && errorMessage && (
            <div className="mt-4 p-4 bg-red-50 text-red-600 rounded-md text-sm font-mono text-left w-full break-all">
              <strong>Error Details:</strong> {errorMessage}
            </div>
          )}
        </div>
        <Button
          variant="filled"
          title="Reload"
          onClick={handleReload}
          className="w-full rounded-14px font-semibold! text-lg! lg:text-xl! tracking-0.5px"
          parentClassName="w-full"
        />
      </div>
    </div>
  );
};

export default Error;
