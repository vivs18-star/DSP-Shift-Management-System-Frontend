import SupportTicketDetailView from '@features/admin/SupportTickets/SupportTicketDetail';

/** DSP deep-link detail (no sidebar entry). */
const MyTicketDetailPage = () => (
  <div className="flex min-h-0 flex-1 flex-col">
    <SupportTicketDetailView />
  </div>
);

export default MyTicketDetailPage;
