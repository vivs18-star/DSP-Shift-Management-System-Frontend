import DspMessagesErrorBoundary from '@features/Caregiver/Messages/components/DspMessagesErrorBoundary';
import DspMessagesScreen from '@features/Caregiver/Messages/DspMessagesScreen';

const FamilyMessagesPage = () => (
  <div className="flex min-h-0 flex-1 flex-col">
    <DspMessagesErrorBoundary>
      <DspMessagesScreen />
    </DspMessagesErrorBoundary>
  </div>
);

export default FamilyMessagesPage;
