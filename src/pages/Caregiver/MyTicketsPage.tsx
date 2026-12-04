import SupportTicketsQueue from '@features/admin/SupportTickets';

/** DSP requester ticket list from the sidebar My Tickets item. */
const MyTicketsPage = () => (
  <div className="flex min-w-0 flex-1 flex-col">
    <SupportTicketsQueue />
  </div>
);

export default MyTicketsPage;
