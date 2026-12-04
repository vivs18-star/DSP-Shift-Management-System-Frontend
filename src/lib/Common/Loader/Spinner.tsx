import clsx from 'clsx';

export const SectionLoader = ({
  className,
  size = 'h-16 w-16',
  spinnerClassName
}: {
  className?: string;
  size?: string;
  spinnerClassName?: string;
}) => {
  return (
    <div
      className={clsx(
        'absolute inset-0 z-10 flex items-center justify-center bg-background',
        className
      )}
    >
      <span
        className={clsx(
          'relative block animate-spin rounded-full border-[5px] border-primary border-b-background',
          size,
          spinnerClassName
        )}
      />
    </div>
  );
};

export default SectionLoader;
