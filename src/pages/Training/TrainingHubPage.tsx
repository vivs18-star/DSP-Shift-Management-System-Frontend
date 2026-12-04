import TrainingHubErrorBoundary from '@features/TrainingHub/components/TrainingHubErrorBoundary';
import TrainingHubLanding from '@features/TrainingHub/TrainingHubLanding';

const TrainingHubPage = () => {
  return (
    <TrainingHubErrorBoundary>
      <TrainingHubLanding />
    </TrainingHubErrorBoundary>
  );
};

export default TrainingHubPage;
