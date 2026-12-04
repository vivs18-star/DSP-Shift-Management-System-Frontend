import DocumentReviewQueue from '@features/admin/DocumentReview';

/** Full-height shell — parent LayoutMainScroll is overflow-hidden on this route. */
const DocumentReviewPage = () => (
  <div className="flex h-full min-h-0 w-full flex-1 flex-col">
    <DocumentReviewQueue />
  </div>
);

export default DocumentReviewPage;
