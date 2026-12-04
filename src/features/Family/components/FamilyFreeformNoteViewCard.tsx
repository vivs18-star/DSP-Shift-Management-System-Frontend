type FamilyFreeformNoteViewCardProps = {
  content: string;
};

export function FamilyFreeformNoteViewCard({
  content
}: FamilyFreeformNoteViewCardProps) {
  return (
    <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-3">
      <p className="text-sm text-muted-foreground break-words whitespace-pre-wrap">
        {content}
      </p>
    </div>
  );
}
