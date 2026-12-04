import { AiAnalyticsDashboard } from '@features/ai-analytics/components/AiAnalyticsDashboard';

/** Full-height shell — parent LayoutMainScroll is overflow-hidden on this route. */
const AiAnalyticsPage = () => (
  <div className="flex h-full min-h-0 w-full flex-1 flex-col">
    <AiAnalyticsDashboard />
  </div>
);

export default AiAnalyticsPage;
