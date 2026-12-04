import clsx from 'clsx';

type ClientFormSectionHeadingProps = {
  title: string;
  className?: string;
};

const ClientFormSectionHeading = ({
  title,
  className
}: ClientFormSectionHeadingProps) => (
  <div className={clsx('relative pt-1.5', className)}>
    <div className="border-t border-border" aria-hidden />
    <span className="absolute left-0 top-0 -translate-y-1/2 bg-card pr-3 text-xs font-semibold uppercase tracking-[0.14em] text-primary sm:text-sm">
      {title}
    </span>
  </div>
);

export default ClientFormSectionHeading;
