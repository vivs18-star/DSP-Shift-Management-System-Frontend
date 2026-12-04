import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type PropsWithChildren
} from 'react';

import FamilyReportNoteModal from './FamilyReportNoteModal';

type FamilyReportNoteContextValue = {
  openReportNote: (visitId?: string) => void;
  closeReportNote: () => void;
  isOpen: boolean;
};

const FamilyReportNoteContext =
  createContext<FamilyReportNoteContextValue | null>(null);

export function FamilyReportNoteProvider({ children }: PropsWithChildren) {
  const [isOpen, setIsOpen] = useState(false);
  const [visitId, setVisitId] = useState<string | undefined>();

  const openReportNote = useCallback((nextVisitId?: string) => {
    setVisitId(nextVisitId);
    setIsOpen(true);
  }, []);
  const closeReportNote = useCallback(() => {
    setIsOpen(false);
    setVisitId(undefined);
  }, []);

  const value = useMemo(
    () => ({ openReportNote, closeReportNote, isOpen }),
    [openReportNote, closeReportNote, isOpen]
  );

  return (
    <FamilyReportNoteContext.Provider value={value}>
      {children}
      <FamilyReportNoteModal
        isOpen={isOpen}
        onClose={closeReportNote}
        visitId={visitId}
      />
    </FamilyReportNoteContext.Provider>
  );
}

export function useFamilyReportNote() {
  const ctx = useContext(FamilyReportNoteContext);
  if (!ctx) {
    throw new Error(
      'useFamilyReportNote must be used within FamilyReportNoteProvider'
    );
  }
  return ctx;
}
