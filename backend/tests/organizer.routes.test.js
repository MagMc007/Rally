import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import * as usersRepoModule from '../src/modules/users/repository.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as organizerRepository from '../src/modules/organizer/repository.js';
import * as auditService from '../src/modules/audit/service.js';
import { notify } from '../src/modules/notifications/service.js';
import { VERIFICATION_STATUS } from '../src/modules/organizer/constants.js';

describe('Organizer Verification Routes Integration Tests', () => {
  const adminId = '11111111-1111-1111-1111-111111111111';
  const organizerId = '22222222-2222-2222-2222-222222222222';
  const userId = '33333333-3333-3333-3333-333333333333';
  const appId = '55555555-5555-5555-5555-555555555555';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockAuthAs(user) {
    vi.spyOn(supabase.auth, 'getUser').mockResolvedValue({
      data: {
        user: {
          id: user.id,
          email: user.email || `${user.username || 'user'}@example.com`,
          user_metadata: { full_name: user.name },
        },
      },
      error: null,
    });

    vi.spyOn(usersRepository, 'findById').mockImplementation(async (id) => {
      if (id === user.id) return user;
      return null;
    });
    vi.spyOn(usersRepoModule, 'findById').mockImplementation(async (id) => {
      if (id === user.id) return user;
      return null;
    });
  }

  describe('POST /api/organizers/apply', () => {
    const validBody = {
      businessName: 'Addis Live Events',
      phone: '+251911223344',
      description: 'Concert and festival production',
      documentUrl: 'https://example.com/license.pdf',
    };

    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).post('/api/organizers/apply').send(validBody);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 400 if validation fails (e.g. empty businessName)', async () => {
      mockAuthAs({ id: userId, name: 'Normal User', role: 'USER' });

      const res = await request(app)
        .post('/api/organizers/apply')
        .set('Authorization', 'Bearer valid-token')
        .send({ businessName: '' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 409 if user already has ORGANIZER role', async () => {
      mockAuthAs({ id: organizerId, name: 'Existing Org', role: 'ORGANIZER' });

      const res = await request(app)
        .post('/api/organizers/apply')
        .set('Authorization', 'Bearer valid-token')
        .send(validBody);

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('should return 201 when USER submits application successfully', async () => {
      mockAuthAs({ id: userId, name: 'Normal User', role: 'USER', email: 'user@example.com' });
      vi.spyOn(organizerRepository, 'findByUserId').mockResolvedValueOnce(null);
      vi.spyOn(organizerRepository, 'create').mockResolvedValueOnce({
        id: appId,
        userId,
        applicantEmail: 'user@example.com',
        businessName: validBody.businessName,
        phone: validBody.phone,
        description: validBody.description,
        documentUrl: validBody.documentUrl,
        status: VERIFICATION_STATUS.PENDING,
        submittedAt: new Date(),
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});
      vi.spyOn(notify, 'organizerApplicationReceivedAdmin').mockResolvedValueOnce({ enqueued: true });

      const res = await request(app)
        .post('/api/organizers/apply')
        .set('Authorization', 'Bearer valid-token')
        .send(validBody);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(appId);
      expect(res.body.data.status).toBe(VERIFICATION_STATUS.PENDING);
    });
  });

  describe('GET /api/organizers/application', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).get('/api/organizers/application');
      expect(res.status).toBe(401);
    });

    it('should return 404 if user has no application', async () => {
      mockAuthAs({ id: userId, name: 'Normal User', role: 'USER' });
      vi.spyOn(organizerRepository, 'findByUserId').mockResolvedValueOnce(null);

      const res = await request(app)
        .get('/api/organizers/application')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 200 with application details', async () => {
      mockAuthAs({ id: userId, name: 'Normal User', role: 'USER' });
      vi.spyOn(organizerRepository, 'findByUserId').mockResolvedValueOnce({
        id: appId,
        userId,
        businessName: 'My Event Hub',
        status: VERIFICATION_STATUS.PENDING,
      });

      const res = await request(app)
        .get('/api/organizers/application')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.businessName).toBe('My Event Hub');
    });
  });

  describe('GET /api/organizers/applications', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).get('/api/organizers/applications');
      expect(res.status).toBe(401);
    });

    it('should return 403 if user is not an ADMIN', async () => {
      mockAuthAs({ id: userId, name: 'Normal User', role: 'USER' });

      const res = await request(app)
        .get('/api/organizers/applications')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should return 200 with paginated applications for ADMIN', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });
      vi.spyOn(organizerRepository, 'list').mockResolvedValueOnce({
        applications: [{ id: appId, businessName: 'Fest Ltd', status: VERIFICATION_STATUS.PENDING }],
        total: 1,
      });

      const res = await request(app)
        .get('/api/organizers/applications?page=1&limit=10&status=PENDING')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe('GET /api/organizers/applications/:id', () => {
    it('should return 400 for malformed UUID param', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      const res = await request(app)
        .get('/api/organizers/applications/not-a-uuid')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 if application not found', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });
      vi.spyOn(organizerRepository, 'findById').mockResolvedValueOnce(null);

      const res = await request(app)
        .get(`/api/organizers/applications/${appId}`)
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 200 with application details for ADMIN', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });
      vi.spyOn(organizerRepository, 'findById').mockResolvedValueOnce({
        id: appId,
        businessName: 'Addis Live',
        status: VERIFICATION_STATUS.PENDING,
        user: { id: userId, name: 'John Doe', role: 'USER' },
      });

      const res = await request(app)
        .get(`/api/organizers/applications/${appId}`)
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(appId);
      expect(res.body.data.user.name).toBe('John Doe');
    });
  });

  describe('PATCH /api/organizers/applications/:id/approve', () => {
    it('should return 403 if non-admin attempts approval', async () => {
      mockAuthAs({ id: userId, name: 'Normal User', role: 'USER' });

      const res = await request(app)
        .patch(`/api/organizers/applications/${appId}/approve`)
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(403);
    });

    it('should return 409 if application is already APPROVED', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });
      vi.spyOn(organizerRepository, 'findById').mockResolvedValueOnce({
        id: appId,
        status: VERIFICATION_STATUS.APPROVED,
      });

      const res = await request(app)
        .patch(`/api/organizers/applications/${appId}/approve`)
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('should return 200 and promote user role when approved by ADMIN', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      const pendingRecord = {
        id: appId,
        userId,
        applicantEmail: 'applicant@example.com',
        status: VERIFICATION_STATUS.PENDING,
        user: { id: userId, name: 'Applicant' },
      };

      const approvedRecord = {
        ...pendingRecord,
        status: VERIFICATION_STATUS.APPROVED,
        reviewedBy: adminId,
        reviewedAt: new Date(),
      };

      vi.spyOn(organizerRepository, 'findById')
        .mockResolvedValueOnce(pendingRecord)
        .mockResolvedValueOnce(approvedRecord);

      vi.spyOn(organizerRepository, 'atomicUpdateStatus').mockResolvedValueOnce({ count: 1 });
      vi.spyOn(usersRepository, 'updateRole').mockResolvedValueOnce({});
      vi.spyOn(usersRepoModule, 'updateRole').mockResolvedValueOnce({});
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});
      vi.spyOn(notify, 'organizerApproved').mockResolvedValueOnce({ enqueued: true });

      const res = await request(app)
        .patch(`/api/organizers/applications/${appId}/approve`)
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(VERIFICATION_STATUS.APPROVED);
    });
  });

  describe('PATCH /api/organizers/applications/:id/reject', () => {
    it('should return 400 if rejectionReason is missing or too short', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      const res = await request(app)
        .patch(`/api/organizers/applications/${appId}/reject`)
        .set('Authorization', 'Bearer valid-token')
        .send({ rejectionReason: 'Bad' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 200 and record rejection when rejected by ADMIN', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      const pendingRecord = {
        id: appId,
        userId,
        applicantEmail: 'applicant@example.com',
        status: VERIFICATION_STATUS.PENDING,
        user: { id: userId, name: 'Applicant' },
      };

      const rejectedRecord = {
        ...pendingRecord,
        status: VERIFICATION_STATUS.REJECTED,
        reviewedBy: adminId,
        reviewedAt: new Date(),
        rejectionReason: 'Legitimate business documentation required',
      };

      vi.spyOn(organizerRepository, 'findById')
        .mockResolvedValueOnce(pendingRecord)
        .mockResolvedValueOnce(rejectedRecord);

      vi.spyOn(organizerRepository, 'atomicUpdateStatus').mockResolvedValueOnce({ count: 1 });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});
      vi.spyOn(notify, 'organizerRejected').mockResolvedValueOnce({ enqueued: true });

      const res = await request(app)
        .patch(`/api/organizers/applications/${appId}/reject`)
        .set('Authorization', 'Bearer valid-token')
        .send({ rejectionReason: 'Legitimate business documentation required' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(VERIFICATION_STATUS.REJECTED);
      expect(res.body.data.rejectionReason).toBe('Legitimate business documentation required');
    });
  });
});
