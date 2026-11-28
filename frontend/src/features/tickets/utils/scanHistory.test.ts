import { describe, it, expect } from 'vitest';
import type { CheckInResult, CheckInOutcome } from '../types/checkIn.types';
import {
  initialScanHistoryState,
  SCAN_HISTORY_LIMIT,
  scanHistoryReducer,
} from './scanHistory';

const RECORDED_AT = '2026-11-24T16:30:00.000Z';

function buildSuccess(): CheckInOutcome {
  const result: CheckInResult = {
    ticketId: 'ticket-uuid-1',
    ticketCode: 'RLY-A3X9K7M2',
    status: 'USED',
    checkedInAt: RECORDED_AT,
    attendeeName: 'Abebe Bikila',
    ticketTypeName: 'VIP Pass',
    eventTitle: 'Addis Tech Summit 2026',
  };
  return { kind: 'success', result };
}

function record(outcome: CheckInOutcome, token = 'signed-token-1') {
  return {
    type: 'record' as const,
    token,
    outcome,
    recordedAt: RECORDED_AT,
  };
}

describe('scanHistoryReducer', () => {
  it('records a successful scan as the newest entry and increments successes', () => {
    const state = scanHistoryReducer(initialScanHistoryState, record(buildSuccess()));

    expect(state.successCount).toBe(1);
    expect(state.rejectedCount).toBe(0);
    expect(state.entries).toHaveLength(1);
    expect(state.entries[0]).toMatchObject({
      token: 'signed-token-1',
      recordedAt: RECORDED_AT,
      outcome: { kind: 'success' },
    });
  });

  it('increments rejections for failed result outcomes', () => {
    const state = scanHistoryReducer(
      initialScanHistoryState,
      record({ kind: 'wrong-event', message: 'Wrong event' })
    );

    expect(state.successCount).toBe(0);
    expect(state.rejectedCount).toBe(1);
    expect(state.entries[0].outcome.kind).toBe('wrong-event');
  });

  it('keeps only the newest entries while counters cover the whole session', () => {
    let state = initialScanHistoryState;
    const total = SCAN_HISTORY_LIMIT + 2;

    for (let index = 0; index < total; index += 1) {
      const rejected: CheckInOutcome = { kind: 'invalid-qr', message: 'Invalid' };
      const outcome = index % 2 === 0 ? buildSuccess() : rejected;
      state = scanHistoryReducer(state, record(outcome, `token-${index}`));
    }

    expect(state.entries).toHaveLength(SCAN_HISTORY_LIMIT);
    expect(state.entries[0].token).toBe(`token-${total - 1}`);
    expect(state.successCount + state.rejectedCount).toBe(total);
    expect(state.successCount).toBe(total / 2);
    expect(state.rejectedCount).toBe(total / 2);
  });

  it('ignores idle outcomes', () => {
    const state = scanHistoryReducer(initialScanHistoryState, record({ kind: 'idle' }));

    expect(state).toBe(initialScanHistoryState);
  });

  it('clears entries and counters on reset', () => {
    const populated = scanHistoryReducer(initialScanHistoryState, record(buildSuccess()));

    expect(scanHistoryReducer(populated, { type: 'reset' })).toEqual(
      initialScanHistoryState
    );
  });
});
