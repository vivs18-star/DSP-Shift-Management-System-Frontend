/** Icon action buttons on cards/tables — edit uses primary fill; delete uses destructive fill. */

const actionOutline =
  'border border-blacklight text-muted-foreground transition-all duration-300 ease-in-out';

export const gridActionEditButtonClass = `p-1.5! rounded-md ${actionOutline} bg-transparent hover:bg-primarybtn hover:text-white`;

export const gridActionDeleteButtonClass = `p-1.5! rounded-md ${actionOutline} bg-transparent hover:bg-destructive hover:text-destructive-foreground`;

export const tableActionDeleteButtonClass = `p-2! rounded-lg ${actionOutline} bg-transparent hover:bg-destructive hover:text-destructive-foreground`;

export const tableActionDeleteCardButtonClass = `p-2! rounded-lg ${actionOutline} bg-card hover:bg-destructive hover:text-destructive-foreground transition-all`;
