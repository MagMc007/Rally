import type { CheckInOutcome } from '../types/checkIn.types';

/** Maximum number of scan records kept visible for the current door session. */
export const SCAN_HISTORY_LIMIT = 10;

/**
 * One scan attempt recorded for the current session.
 *
 * @property {string} token Token submitted for the attempt
 * @property {CheckInOutcome} outcome Outcome that was shown to door staff
 * @property {string} recordedAt ISO timestamp of the local recording
 */
export interface ScanHistoryEntry {
  token: string;
  outcome: CheckInOutcome;
  recordedAt: string;
}

/**
 * Session history with counters spanning every recorded attempt.
 * Counters are not derived from the capped list, so trimming old entries
 * never changes the session totals.
 */
export interface ScanHistoryState {
  entries: ScanHistoryEntry[];
  successCount: number;
  rejectedCount: number;
}

/** Instructions accepted by the scan history reducer. */
export type ScanHistoryAction =
  | {
      type: 'record';
      token: string;
      outcome: CheckInOutcome;
      recordedAt: string;
    }
  | { type: 'reset' };

/** Empty history for a freshly opened scanner. */
export const initialScanHistoryState: ScanHistoryState = {
  entries: [],
  successCount: 0,
  rejectedCount: 0,
};

/**
 * Appends a scan attempt to the session history, keeping the newest entries first.
 * Idle outcomes carry nothing to display and are ignored.
 *
 * @param {ScanHistoryState} state Current session history
 * @param {ScanHistoryAction} action Record or reset instruction
 * @returns {ScanHistoryState} Next history state
 */
export function scanHistoryReducer(
  state: ScanHistoryState,
  action: ScanHistoryAction
): ScanHistoryState {
  if (action.type === 'reset') {
    return initialScanHistoryState;
  }

  if (action.outcome.kind === 'idle') {
    return state;
  }

  const entry: ScanHistoryEntry = {
    token: action.token,
    outcome: action.outcome,
    recordedAt: action.recordedAt,
  };
  const isSuccess = action.outcome.kind === 'success';

  return {
    entries: [entry, ...state.entries].slice(0, SCAN_HISTORY_LIMIT),
    successCount: state.successCount + (isSuccess ? 1 : 0),
    rejectedCount: state.rejectedCount + (isSuccess ? 0 : 1),
  };
}
