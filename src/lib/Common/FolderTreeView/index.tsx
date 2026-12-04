import React from 'react';

import clsx from 'clsx';

export interface FolderTreeItem {
  id: string;
  name: string;
  depth: number;
  isSystem?: boolean;
  templateCount?: number;
  roleCount?: number;
  children?: FolderTreeItem[];
  disabled?: boolean;
}

interface FolderTreeViewProps {
  folders: FolderTreeItem[];
  selectedId?: string | null;
  currentId?: string | null;
  onSelect?: (id: string) => void;
  showStats?: boolean;
  className?: string;
}

const FolderTreeNode: React.FC<{
  folder: FolderTreeItem;
  selectedId?: string | null;
  currentId?: string | null;
  onSelect?: (id: string) => void;
  showStats?: boolean;
  level: number;
}> = ({ folder, selectedId, currentId, onSelect, showStats, level }) => {
  const isSelected = selectedId === folder.id;
  const isCurrent = currentId === folder.id;
  const isDisabled = folder.disabled;

  return (
    <div className={clsx(level > 0 && 'pl-4')}>
      <div
        className={clsx(
          'flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors border border-transparent',
          isDisabled && 'opacity-50 cursor-not-allowed line-through',
          !isDisabled && 'cursor-pointer',
          isCurrent && 'bg-primary/10 border-primary/30 text-primary',
          isSelected &&
            !isCurrent &&
            'bg-success/10 border-success/30 text-success',
          !isSelected && !isCurrent && !isDisabled && 'hover:bg-muted/30'
        )}
        onClick={() => !isDisabled && onSelect?.(folder.id)}
      >
        <span className="text-base">📁</span>
        <div className="flex-1 min-w-0">
          <div className="truncate font-medium">{folder.name}</div>
          {showStats && (
            <div className="text-xs text-muted-foreground">
              {folder.templateCount != null && `${folder.templateCount} forms`}
              {folder.roleCount != null && ` · ${folder.roleCount} roles`}
              {folder.isSystem && ' · System'}
            </div>
          )}
        </div>
        {isCurrent && (
          <span className="text-xs text-primary whitespace-nowrap">
            current
          </span>
        )}
      </div>
      {folder.children?.map((child) => (
        <FolderTreeNode
          key={child.id}
          folder={child}
          selectedId={selectedId}
          currentId={currentId}
          onSelect={onSelect}
          showStats={showStats}
          level={level + 1}
        />
      ))}
    </div>
  );
};

const FolderTreeView: React.FC<FolderTreeViewProps> = ({
  folders,
  selectedId,
  currentId,
  onSelect,
  showStats = false,
  className
}) => {
  return (
    <div className={clsx('flex flex-col gap-0.5', className)}>
      {folders.map((folder) => (
        <FolderTreeNode
          key={folder.id}
          folder={folder}
          selectedId={selectedId}
          currentId={currentId}
          onSelect={onSelect}
          showStats={showStats}
          level={0}
        />
      ))}
    </div>
  );
};

export default FolderTreeView;
