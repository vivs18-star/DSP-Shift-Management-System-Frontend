/**
 * Kill-switch for creating new shift schedules from the admin UI.
 * When false, create actions open a Coming Soon modal instead of calling the API.
 * Edit / cancel of existing scheduled shifts stay available.
 */
export const SCHEDULE_SHIFT_CREATE_ENABLED = false;
