import React from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';

interface BulkActionBarProps {
  selectedCount: number;
  onMoveClick: () => void;
  onCancel: () => void;
}

const BulkActionBar: React.FC<BulkActionBarProps> = ({
  selectedCount,
  onMoveClick,
  onCancel
}) => {
  if (selectedCount === 0) return null;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-3">
      <span className="text-sm text-foreground whitespace-nowrap">
        {selectedCount} template{selectedCount !== 1 ? 's' : ''} selected
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          title="Cancel"
          onClick={onCancel}
          className="px-3! py-1.5! text-sm! border-border! text-foreground! hover:bg-muted"
        />
        <Button
          variant="filled"
          title="Move to..."
          icon={<Icon name="folderopen" className="icon-wrapper w-3.5 h-3.5" />}
          isIconFirst
          onClick={onMoveClick}
          className="px-3! py-1.5! text-sm!"
        />
      </div>
    </div>
  );
};

export default BulkActionBar;
