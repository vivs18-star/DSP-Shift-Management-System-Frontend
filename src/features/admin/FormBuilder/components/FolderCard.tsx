import React from 'react';

interface FolderCardProps {
  name: string;
  templateCount: number;
  subfolderCount?: number;
  isSystem?: boolean;
  onClick: () => void;
}

const FolderCard: React.FC<FolderCardProps> = ({
  name,
  templateCount,
  subfolderCount = 0,
  isSystem = false,
  onClick
}) => {
  const subtitle = [
    `${templateCount} template${templateCount !== 1 ? 's' : ''}`,
    subfolderCount > 0
      ? `${subfolderCount} subfolder${subfolderCount !== 1 ? 's' : ''}`
      : null
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      className="bg-card border border-border rounded-lg p-4 cursor-pointer hover:border-primary/50 transition-colors"
      onClick={onClick}
    >
      <div className="text-2xl mb-2">📁</div>
      <div className="text-foreground font-medium text-sm truncate">{name}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{subtitle}</div>
      {isSystem && (
        <div className="text-xs text-primary mt-1">System folder</div>
      )}
    </div>
  );
};

export default FolderCard;
