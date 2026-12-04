import { ROUTES } from '@constant/routesPath';
import { useNavigate } from 'react-router-dom';

import { AIAssistDashboard } from './AIAssistDashboard';
import { AIAssistQueue } from './AIAssistQueue';
import { AISuggestionDetailDrawer, AIGuardrailsSettings } from './components';

export const AIAssist = () => {
  const navigate = useNavigate();

  return (
    <AIAssistDashboard
      onViewQueue={() => navigate(ROUTES.ADMIN_AI_ASSIST_QUEUE.path)}
      onViewIncidents={() =>
        navigate(`${ROUTES.ADMIN_AI_ASSIST_QUEUE.path}?tab=incidents`)
      }
      onViewActivityLog={() => navigate(ROUTES.ADMIN_AI_ASSIST_ACTIVITY.path)}
    />
  );
};

export { AIAssistQueue, AISuggestionDetailDrawer, AIGuardrailsSettings };

export default AIAssist;
