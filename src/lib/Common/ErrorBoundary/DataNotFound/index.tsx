import Icon from '@lib/Common/Icon';
import clsx from 'clsx';

export interface DataNotFoundProps {
  parentClassName?: string;
  title?: string;
  description?: string;
}

const DataNotFound: React.FC<DataNotFoundProps> = ({
  parentClassName,
  title = 'No Data Found',
  description = 'We couldn’t retrieve any data at the moment'
}) => {
  return (
    <div
      className={clsx(
        'flex flex-col items-center justify-center gap-5 py-10',
        parentClassName
      )}
    >
      <Icon
        name="noresultfound"
        className="icon-wrapper w-14 h-14 text-muted-foreground"
      />
      <div className="flex flex-col items-center text-center">
        <h6 className="text-xl text-grey500 font-semibold mb-1">{title}</h6>
        <p className="text-sm text-grey400">{description}</p>
      </div>
    </div>
  );
};

export default DataNotFound;
