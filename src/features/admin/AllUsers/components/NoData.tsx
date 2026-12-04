import Icon from '@lib/Common/Icon';

const NoData = ({ message = 'No Data Found' }: { message?: string }) => {
  return (
    <div className="flex flex-col items-center justify-center p-20 bg-card rounded-20px shadow-sm border border-border w-full">
      <div className="w-16 h-16 bg-Gray-100 rounded-full flex items-center justify-center mb-4">
        <Icon name="search" className="w-8 h-8 text-muted-foreground" />
      </div>
      <p className="text-muted-foreground font-semibold text-lg">{message}</p>
      <p className="text-muted-foreground text-sm">
        Try adjusting your filters or search query.
      </p>
    </div>
  );
};

export default NoData;
