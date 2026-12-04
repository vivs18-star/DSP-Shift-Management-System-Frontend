import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';

import HelpChatDrawer from './components/HelpChatDrawer';
import HelpChatErrorBoundary from './components/HelpChatErrorBoundary';
import HelpChatFab from './components/HelpChatFab';
import { useHelpChat } from './HelpChatProvider';

const HelpChatWidget = () => {
  const authUser = useAppSelector(currentUser);
  const { enabled, isStatusLoading } = useHelpChat();

  if (!authUser?.token) {
    return null;
  }

  if (!isStatusLoading && !enabled) {
    return null;
  }

  return (
    <HelpChatErrorBoundary>
      <HelpChatFab />
      <HelpChatDrawer />
    </HelpChatErrorBoundary>
  );
};

export default HelpChatWidget;
