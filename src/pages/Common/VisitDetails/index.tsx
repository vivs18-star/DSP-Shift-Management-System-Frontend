import { useEffect } from 'react';

import { ROUTES } from '@constant/routesPath';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { useNavigate, useParams } from 'react-router-dom';

const VisitDetailsPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { openShift } = useDspShiftModal();

  useEffect(() => {
    if (!id) {
      navigate(ROUTES.DSP_SHIFT_LIST.path, { replace: true });
      return;
    }
    openShift({ id, adminCard: true });
    navigate(ROUTES.DSP_SHIFT_LIST.path, { replace: true });
  }, [id, navigate, openShift]);

  return null;
};

export default VisitDetailsPage;
