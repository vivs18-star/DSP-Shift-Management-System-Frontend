import React from 'react';

import clsx from 'clsx';

export interface BreadcrumbSegment {
  label: string;
  onClick?: () => void;
}

interface BreadcrumbProps {
  segments: BreadcrumbSegment[];
  className?: string;
}

const Breadcrumb: React.FC<BreadcrumbProps> = ({ segments, className }) => {
  return (
    <nav className={clsx('flex items-center gap-1.5 text-sm', className)}>
      {segments.map((segment, index) => {
        const isLast = index === segments.length - 1;
        return (
          <React.Fragment key={index}>
            {index > 0 && (
              <span className="text-muted-foreground select-none">›</span>
            )}
            {isLast ? (
              <span className="text-foreground font-medium">
                {segment.label}
              </span>
            ) : (
              <span
                className="text-muted-foreground cursor-pointer hover:text-primary transition-colors"
                onClick={segment.onClick}
              >
                {segment.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

export default Breadcrumb;
