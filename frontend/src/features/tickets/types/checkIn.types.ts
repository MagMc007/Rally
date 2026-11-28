/**
 * Payload accepted by the gate check-in endpoint.
 *
 * @property {string} qrToken Signed QR token decoded from an attendee pass
 * @property {string} eventId UUID of the event where admission is taking place
 */
export interface CheckInRequest {
  qrToken: string;
  eventId: string;
}

/**
 * Confirmation returned after the backend redeems an admission pass.
 * Mirrors the `TicketCheckInResult` DTO published in the API documentation.
 *
 * @property {string} ticketId UUID of the redeemed pass
 * @property {string} ticketCode Human-readable code printed on the pass
 * @property {'USED'} status Terminal status assigned by the backend
 * @property {string} checkedInAt Server timestamp of the redemption
 * @property {string} attendeeName Display name shown to door staff
 * @property {string} ticketTypeName Name of the purchased tier
 * @property {string} eventTitle Title of the event being checked in
 */
export interface CheckInResult {
  ticketId: string;
  ticketCode: string;
  status: 'USED';
  checkedInAt: string;
  attendeeName: string;
  ticketTypeName: string;
  eventTitle: string;
}

/**
 * Presentation outcome of a single scan attempt.
 * Each variant carries the copy needed to render one result panel; the
 * backend alone decides whether a pass is admitted.
 */
export type CheckInOutcome =
  | { kind: 'idle' }
  | { kind: 'success'; result: CheckInResult }
  | { kind: 'already-used'; checkedInAt: string | null; message: string }
  | { kind: 'invalid-qr'; message: string }
  | { kind: 'wrong-event'; message: string }
  | { kind: 'not-found'; message: string }
  | { kind: 'forbidden'; message: string }
  | { kind: 'cancelled'; message: string }
  | { kind: 'rate-limited'; message: string }
  | { kind: 'error'; message: string };

/**
 * Lifecycle of the optical scanner, including every camera failure mode that
 * needs its own guidance in the viewfinder.
 */
export type CameraState =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'denied'
  | 'no-camera'
  | 'insecure-context'
  | 'unsupported'
  | 'error';
