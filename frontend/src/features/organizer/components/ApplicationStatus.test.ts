import { describe, it, expect } from 'vitest';
import type { OrganizerApplication, OrganizerVerificationStatus } from '../types/organizer.types';
import type { UserRole } from '@/types/common';

describe('Organizer Application State Transitions & Contracts', () => {
  const pendingApplication: OrganizerApplication = {
    id: 'app-001',
    userId: 'user-001',
    applicantEmail: 'selam@example.com',
    businessName: 'Addis Live Entertainment',
    phone: '+251 91 142 8890',
    description: 'Premier concert promoter in Addis Ababa',
    documentUrl: 'https://example.com/license.pdf',
    status: 'PENDING',
    submittedAt: '2026-11-17T10:00:00Z',
    createdAt: '2026-11-17T10:00:00Z',
    updatedAt: '2026-11-17T10:00:00Z',
  };

  const approvedApplication: OrganizerApplication = {
    ...pendingApplication,
    id: 'app-002',
    status: 'APPROVED',
    reviewedAt: '2026-11-17T12:00:00Z',
    reviewedBy: 'admin-001',
  };

  const rejectedApplication: OrganizerApplication = {
    ...pendingApplication,
    id: 'app-003',
    status: 'REJECTED',
    reviewedAt: '2026-11-17T14:00:00Z',
    reviewedBy: 'admin-001',
    rejectionReason: 'Trade license documentation could not be verified with municipal registry.',
  };

  it('determines if an application is currently under review', () => {
    const isPending = (app: OrganizerApplication) => app.status === 'PENDING';
    expect(isPending(pendingApplication)).toBe(true);
    expect(isPending(approvedApplication)).toBe(false);
    expect(isPending(rejectedApplication)).toBe(false);
  });

  it('determines if an applicant is eligible to reapply', () => {
    const canReapply = (app: OrganizerApplication | null) => {
      if (!app) return true; // Initial apply
      return app.status === 'REJECTED';
    };

    expect(canReapply(null)).toBe(true);
    expect(canReapply(rejectedApplication)).toBe(true);
    expect(canReapply(pendingApplication)).toBe(false);
    expect(canReapply(approvedApplication)).toBe(false);
  });

  it('correctly extracts compliance rejection reasons for rejected applications', () => {
    const getRejectionFeedback = (app: OrganizerApplication) => {
      if (app.status === 'REJECTED') {
        return app.rejectionReason || 'Application could not be approved.';
      }
      return null;
    };

    expect(getRejectionFeedback(rejectedApplication)).toBe(
      'Trade license documentation could not be verified with municipal registry.'
    );
    expect(getRejectionFeedback(pendingApplication)).toBeNull();
    expect(getRejectionFeedback(approvedApplication)).toBeNull();
  });

  it('evaluates whether role promotion should be triggered after approval', () => {
    const shouldRefreshRole = (currentRole: UserRole, status: OrganizerVerificationStatus | undefined) => {
      return currentRole === 'USER' && status === 'APPROVED';
    };

    expect(shouldRefreshRole('USER', 'APPROVED')).toBe(true);
    expect(shouldRefreshRole('USER', 'PENDING')).toBe(false);
    expect(shouldRefreshRole('USER', 'REJECTED')).toBe(false);
    expect(shouldRefreshRole('ORGANIZER', 'APPROVED')).toBe(false);
  });

  it('simulates the complete reapply state progression', () => {
    // 1. Initial State: Rejected application
    let app: OrganizerApplication = { ...rejectedApplication };
    expect(app.status).toBe('REJECTED');
    expect(app.rejectionReason).toBeTruthy();

    // 2. Reapply payload submitted
    const reapplyPayload = {
      businessName: 'Addis Live Entertainment PLC',
      phone: '+251 91 142 8890',
      description: 'Updated with municipal trade registry number 994821.',
      documentUrl: 'https://example.com/verified-license.pdf',
    };

    // 3. Post-reapply state returned by backend
    app = {
      ...app,
      businessName: reapplyPayload.businessName,
      phone: reapplyPayload.phone,
      description: reapplyPayload.description,
      documentUrl: reapplyPayload.documentUrl,
      status: 'PENDING',
      rejectionReason: null,
      reviewedAt: null,
      reviewedBy: null,
      submittedAt: '2026-11-17T15:00:00Z',
    };

    expect(app.status).toBe('PENDING');
    expect(app.rejectionReason).toBeNull();
    expect(app.reviewedBy).toBeNull();
  });
});
