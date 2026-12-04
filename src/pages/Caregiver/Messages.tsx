import DspMessagesErrorBoundary from '@features/Caregiver/Messages/components/DspMessagesErrorBoundary';
import DspMessagesScreen from '@features/Caregiver/Messages/DspMessagesScreen';

/** DSP portal messaging — Figma two-pane layout (conversations + thread). */
const CaregiverMessagesPage = () => (
  <div className="flex min-h-0 flex-1 flex-col">
    <DspMessagesErrorBoundary>
      <DspMessagesScreen />
    </DspMessagesErrorBoundary>
  </div>
);

export default CaregiverMessagesPage;
