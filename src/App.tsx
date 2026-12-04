import { useEffect } from 'react';

import QueryProvider from '@api/QueryProvider';
import { ErrorBoundary } from '@lib/Common/ErrorBoundary';
import { PWAProvider } from '@lib/Common/PWAContext';
import { CENTER_TOAST_CONTAINER_ID } from '@lib/Common/Toast/toast';
import { Providers } from '@redux/Provider';
import Route from '@router/index';
import { initPreviousRouteTracker } from '@router/utils/previousRoute';
import { ToastContainer } from 'react-toastify';

import GlobalShiftReminderProvider from './features/Caregiver/Reminders/GlobalShiftReminderProvider';
import { HelpChatProvider } from './features/help-chat/HelpChatProvider';
import AnnouncementAcknowledgementProvider from './providers/AnnouncementAcknowledgementProvider';
import CareChangeAcknowledgementProvider from './providers/CareChangeAcknowledgementProvider';
import { DisplayPreferencesProvider } from './providers/DisplayPreferencesProvider';
import { LanguageSyncProvider } from './providers/LanguageSyncProvider';
import ReleaseUpdatesProvider from './providers/ReleaseUpdatesProvider';
import { ShiftTrackingProvider } from './providers/ShiftTrackingProvider';
import { ThemeProvider, useTheme } from './providers/ThemeProvider';
import TwoToOneConfirmationProvider from './providers/TwoToOneConfirmationProvider';
import { SocketProvider } from './socket/socketContext';
import '@/i18n';
import 'leaflet/dist/leaflet.css';

const PreRoute = () => {
  return <Route />;
};

const sharedToastProps = {
  autoClose: 5000,
  hideProgressBar: false,
  newestOnTop: false,
  closeOnClick: false,
  rtl: false,
  pauseOnFocusLoss: true,
  draggable: true,
  pauseOnHover: true
};

function AppContent() {
  const { mode } = useTheme();

  useEffect(() => {
    initPreviousRouteTracker();
  }, []);

  return (
    <ErrorBoundary>
      <QueryProvider>
        <PWAProvider>
          <Providers>
            <LanguageSyncProvider>
              <DisplayPreferencesProvider>
                <ShiftTrackingProvider>
                  <SocketProvider>
                    <GlobalShiftReminderProvider>
                      <TwoToOneConfirmationProvider>
                        <AnnouncementAcknowledgementProvider>
                          <CareChangeAcknowledgementProvider>
                          <ReleaseUpdatesProvider>
                            <HelpChatProvider>
                              <ToastContainer
                                {...sharedToastProps}
                                position="top-right"
                                theme={mode}
                                style={{ zIndex: 10000 }}
                              />
                              <ToastContainer
                                {...sharedToastProps}
                                containerId={CENTER_TOAST_CONTAINER_ID}
                                className="rg-toast-container--center"
                                position="top-center"
                                theme={mode}
                                // Above select menus and date pickers (10050–10100),
                                // which sit exactly where a centered toast lands.
                                style={{ zIndex: 10200 }}
                              />
                              <PreRoute />
                            </HelpChatProvider>
                          </ReleaseUpdatesProvider>
                          </CareChangeAcknowledgementProvider>
                        </AnnouncementAcknowledgementProvider>
                      </TwoToOneConfirmationProvider>
                    </GlobalShiftReminderProvider>
                  </SocketProvider>
                </ShiftTrackingProvider>
              </DisplayPreferencesProvider>
            </LanguageSyncProvider>
          </Providers>
        </PWAProvider>
      </QueryProvider>
    </ErrorBoundary>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

export default App;
