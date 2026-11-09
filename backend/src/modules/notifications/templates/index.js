import { NOTIFICATION_TEMPLATES } from '../constants.js';
import { organizerApplicationAdmin } from './organizerApplicationAdmin.js';
import { organizerApproved } from './organizerApproved.js';
import { organizerRejected } from './organizerRejected.js';
import { eventCreated } from './eventCreated.js';
import { orderConfirmation } from './orderConfirmation.js';
import { ticketEmail } from './ticketEmail.js';
import { refundStatus } from './refundStatus.js';
import { waitlistAvailable } from './waitlistAvailable.js';
import { eventReminder } from './eventReminder.js';
import { eventCancelled } from './eventCancelled.js';
import { organizerPayout } from './organizerPayout.js';

export const TEMPLATES = Object.freeze({
  [NOTIFICATION_TEMPLATES.ORGANIZER_APPLICATION_RECEIVED_ADMIN]: organizerApplicationAdmin,
  [NOTIFICATION_TEMPLATES.ORGANIZER_APPROVED]: organizerApproved,
  [NOTIFICATION_TEMPLATES.ORGANIZER_REJECTED]: organizerRejected,
  [NOTIFICATION_TEMPLATES.EVENT_CREATED]: eventCreated,
  [NOTIFICATION_TEMPLATES.ORDER_CONFIRMATION]: orderConfirmation,
  [NOTIFICATION_TEMPLATES.TICKET_EMAIL]: ticketEmail,
  [NOTIFICATION_TEMPLATES.REFUND_STATUS]: refundStatus,
  [NOTIFICATION_TEMPLATES.WAITLIST_AVAILABLE]: waitlistAvailable,
  [NOTIFICATION_TEMPLATES.EVENT_REMINDER]: eventReminder,
  [NOTIFICATION_TEMPLATES.EVENT_CANCELLED]: eventCancelled,
  [NOTIFICATION_TEMPLATES.ORGANIZER_PAYOUT]: organizerPayout,
});

export {
  organizerApplicationAdmin,
  organizerApproved,
  organizerRejected,
  eventCreated,
  orderConfirmation,
  ticketEmail,
  refundStatus,
  waitlistAvailable,
  eventReminder,
  eventCancelled,
  organizerPayout,
};
