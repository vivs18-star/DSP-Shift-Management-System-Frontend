import { useEffect } from 'react';

import { SHIFT_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { useNavigate, useParams } from 'react-router-dom';

const QueuedShiftPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { openShift } = useDspShiftModal();

  useEffect(() => {
    if (!id) {
      navigate(ROUTES.DSP_SHIFT_LIST.path, { replace: true });
      return;
    }
    openShift({ id, status: SHIFT_STATUS.PENDING_CLOCKIN });
    navigate(ROUTES.DSP_SHIFT_LIST.path, { replace: true });
  }, [id, navigate, openShift]);

  return null;
};

export default QueuedShiftPage;
