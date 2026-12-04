import { useState, useEffect } from 'react';

import { useGetPendingConfirmation } from '@api/careSession';

import type { TwoToOneConfirmationDTO } from '@api/types/careSession.dto';

export const useTwoToOneConfirmation = (careSessionId: string | null) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const { data: confirmation } = useGetPendingConfirmation(careSessionId);

  useEffect(() => {
    if (confirmation && !dismissed) {
      setIsModalOpen(true);
    }
  }, [confirmation, dismissed]);

  const handleClose = () => {
    setIsModalOpen(false);
    setDismissed(true);
  };

  return {
    isModalOpen,
    confirmation: confirmation as TwoToOneConfirmationDTO | null,
    handleClose
  };
};
