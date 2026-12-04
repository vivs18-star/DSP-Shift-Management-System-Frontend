import { useTranslation } from 'react-i18next';

import ConfigListManager from './components/ConfigListManager';

const SystemSettings = () => {
  useTranslation('systemSettings');

  return (
    <div className="flex flex-col gap-5">
      <ConfigListManager />
    </div>
  );
};

export default SystemSettings;
