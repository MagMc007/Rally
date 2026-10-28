import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import * as organizerService from '../src/modules/organizer/service.js';
import * as organizerRepository from '../src/modules/organizer/repository.js';
import * as usersRepository from '../src/modules/users/repository.js';
import * as auditService from '../src/modules/audit/service.js';
import { notify } from '../src/modules/notifications/service.js';
import { ConflictError, NotFoundError } from '../src/utils/errors.js';
import { VERIFICATION_STATUS } from '../src/modules/organizer/constants.js';

describe('Organizer Verification Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('apply', () => {
    const validPayload = {
      businessName: 'Apex Concerts',
      phone: '+251911000000',
      description: 'Music event organizers',
      documentUrl: 'https://example.com/doc.pdf',
    };

    it('should reject non-USER roles with ConflictError', async () => {
      await expect(
        organizerService.apply({
          userId: crypto.randomUUID(),
          email: 'org@example.com',
          userRole: 'ORGANIZER',
          data: validPayload,
        })
      ).rejects.toThrow(ConflictError);

      await expect(
        organizerService.apply({
          userId: crypto.randomUUID(),
          email: 'admin@example.com',
          userRole: 'ADMIN',
          data: validPayload,
        })
      ).rejects.toThrow(ConflictError);
    });

    it('should throw ConflictError if user already has a PENDING application', async () => {
      const userId = crypto.randomUUID();
      vi.spyOn(organizerRepository, 'findByUserId').mockResolvedValueOnce({
        id: crypto.randomUUID(),
        userId,
        status: VERIFICATION_STATUS.PENDING,
      });

      await expect(
        organizerService.apply({
          userId,
          email: 'user@example.com',
          userRole: 'USER',
          data: validPayload,
        })
      ).rejects.toThrow('An organizer verification application is already pending review');
    });

    it('should throw ConflictError if user already has an APPROVED application', async () => {
      const userId = crypto.randomUUID();
      vi.spyOn(organizerRepository, 'findByUserId').mockResolvedValueOnce({
        id: crypto.randomUUID(),
        userId,
        status: VERIFICATION_STATUS.APPROVED,
      });

      await expect(
        organizerService.apply({
          userId,
          email: 'user@example.com',
          userRole: 'USER',
          data: validPayload,
        })
      ).rejects.toThrow('User is already an approved organizer');
    });

    it('should allow re-application when previously REJECTED and reset review fields', async () => {
      const userId = crypto.randomUUID();
      const existingId = crypto.randomUUID();
      vi.spyOn(organizerRepository, 'findByUserId').mockResolvedValueOnce({
        id: existingId,
        userId,
        status: VERIFICATION_STATUS.REJECTED,
      });

      const updatedRecord = {
        id: existingId,
        userId,
        applicantEmail: 'user@example.com',
        businessName: validPayload.businessName,
        status: VERIFICATION_STATUS.PENDING,
        submittedAt: new Date(),
        reviewedAt: null,
        reviewedBy: null,
        rejectionReason: null,
      };

      const updateSpy = vi.spyOn(organizerRepository, 'updateByUserId').mockResolvedValueOnce(updatedRecord);
      const auditSpy = vi.spyOn(auditService, 'log').mockResolvedValueOnce({});
      const notifySpy = vi.spyOn(notify, 'organizerApplicationReceivedAdmin').mockResolvedValueOnce({ enqueued: true });

      const result = await organizerService.apply({
        userId,
        email: 'user@example.com',
        userRole: 'USER',
        data: validPayload,
      });

      expect(updateSpy).toHaveBeenCalledWith(
        userId,
        expect.objectContaining({
          status: VERIFICATION_STATUS.PENDING,
          businessName: validPayload.businessName,
          reviewedAt: null,
          reviewedBy: null,
          rejectionReason: null,
        })
      );
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ORGANIZER_APPLIED',
          entityId: existingId,
          metadata: expect.objectContaining({ isReapply: true }),
        })
      );
      expect(notifySpy).toHaveBeenCalled();
      expect(result.status).toBe(VERIFICATION_STATUS.PENDING);
    });

    it('should create a fresh application when user has no prior submission', async () => {
      const userId = crypto.randomUUID();
      const appId = crypto.randomUUID();
      vi.spyOn(organizerRepository, 'findByUserId').mockResolvedValueOnce(null);

      const createdRecord = {
        id: appId,
        userId,
        applicantEmail: 'newuser@example.com',
        businessName: validPayload.businessName,
        status: VERIFICATION_STATUS.PENDING,
        submittedAt: new Date(),
      };

      const createSpy = vi.spyOn(organizerRepository, 'create').mockResolvedValueOnce(createdRecord);
      const auditSpy = vi.spyOn(auditService, 'log').mockResolvedValueOnce({});
      const notifySpy = vi.spyOn(notify, 'organizerApplicationReceivedAdmin').mockResolvedValueOnce({ enqueued: true });
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({ name: 'Jane Doe' });

      const result = await organizerService.apply({
        userId,
        email: 'newuser@example.com',
        userRole: 'USER',
        data: validPayload,
      });

      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId,
          applicantEmail: 'newuser@example.com',
          businessName: validPayload.businessName,
        })
      );
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ORGANIZER_APPLIED',
          entityId: appId,
        })
      );
      expect(notifySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          applicantName: 'Jane Doe',
          applicantEmail: 'newuser@example.com',
          businessName: validPayload.businessName,
          applicationId: appId,
        })
      );
      expect(result.id).toBe(appId);
    });
  });

  describe('getOwnApplication', () => {
    it('should return the user application DTO', async () => {
      const userId = crypto.randomUUID();
      const mockRecord = {
        id: crypto.randomUUID(),
        userId,
        businessName: 'Music House',
        status: VERIFICATION_STATUS.PENDING,
      };

      vi.spyOn(organizerRepository, 'findByUserId').mockResolvedValueOnce(mockRecord);

      const result = await organizerService.getOwnApplication(userId);
      expect(result.businessName).toBe('Music House');
      expect(result.status).toBe(VERIFICATION_STATUS.PENDING);
    });

    it('should throw NotFoundError if no application exists', async () => {
      vi.spyOn(organizerRepository, 'findByUserId').mockResolvedValueOnce(null);

      await expect(organizerService.getOwnApplication(crypto.randomUUID())).rejects.toThrow(NotFoundError);
    });
  });

  describe('listApplications', () => {
    it('should return paginated application list and metadata', async () => {
      const mockList = [
        { id: 'v-1', businessName: 'Biz 1', status: VERIFICATION_STATUS.PENDING },
        { id: 'v-2', businessName: 'Biz 2', status: VERIFICATION_STATUS.PENDING },
      ];

      vi.spyOn(organizerRepository, 'list').mockResolvedValueOnce({
        applications: mockList,
        total: 2,
      });

      const result = await organizerService.listApplications({ page: 1, limit: 10 });
      expect(result.applications).toHaveLength(2);
      expect(result.meta.total).toBe(2);
      expect(result.meta.page).toBe(1);
    });
  });

  describe('getApplicationById', () => {
    it('should return application details by ID', async () => {
      const appId = crypto.randomUUID();
      const mockRecord = {
        id: appId,
        businessName: 'Biz Pro',
        user: { id: 'u-1', name: 'Alice' },
      };

      vi.spyOn(organizerRepository, 'findById').mockResolvedValueOnce(mockRecord);

      const result = await organizerService.getApplicationById(appId);
      expect(result.id).toBe(appId);
      expect(result.user.name).toBe('Alice');
    });

    it('should throw NotFoundError if application ID does not exist', async () => {
      vi.spyOn(organizerRepository, 'findById').mockResolvedValueOnce(null);

      await expect(organizerService.getApplicationById(crypto.randomUUID())).rejects.toThrow(NotFoundError);
    });
  });

  describe('approveApplication', () => {
    it('should atomically approve, promote user role, record audit, and dispatch approval notification', async () => {
      const appId = crypto.randomUUID();
      const adminId = crypto.randomUUID();
      const applicantId = crypto.randomUUID();

      const existingRecord = {
        id: appId,
        userId: applicantId,
        applicantEmail: 'applicant@example.com',
        status: VERIFICATION_STATUS.PENDING,
        user: { id: applicantId, name: 'Applicant One' },
      };

      const approvedRecord = {
        ...existingRecord,
        status: VERIFICATION_STATUS.APPROVED,
        reviewedBy: adminId,
        reviewedAt: new Date(),
      };

      vi.spyOn(organizerRepository, 'findById')
        .mockResolvedValueOnce(existingRecord) // initial check
        .mockResolvedValueOnce(approvedRecord); // inside transaction final return

      const atomicSpy = vi.spyOn(organizerRepository, 'atomicUpdateStatus').mockResolvedValueOnce({ count: 1 });
      const updateRoleSpy = vi.spyOn(usersRepository, 'updateRole').mockResolvedValueOnce({});
      const auditSpy = vi.spyOn(auditService, 'log').mockResolvedValueOnce({});
      const notifySpy = vi.spyOn(notify, 'organizerApproved').mockResolvedValueOnce({ enqueued: true });

      const result = await organizerService.approveApplication(appId, adminId, { ip: '127.0.0.1' });

      expect(atomicSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: appId,
          expectedStatus: VERIFICATION_STATUS.PENDING,
          data: expect.objectContaining({ status: VERIFICATION_STATUS.APPROVED }),
        }),
        expect.anything()
      );
      expect(updateRoleSpy).toHaveBeenCalledWith(applicantId, 'ORGANIZER', expect.anything());
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ORGANIZER_APPROVED',
          entityId: appId,
          userId: adminId,
        }),
        expect.anything()
      );
      expect(notifySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'applicant@example.com',
          userId: applicantId,
          userName: 'Applicant One',
        })
      );
      expect(result.status).toBe(VERIFICATION_STATUS.APPROVED);
    });

    it('should throw ConflictError if application status is not PENDING', async () => {
      const appId = crypto.randomUUID();
      vi.spyOn(organizerRepository, 'findById').mockResolvedValueOnce({
        id: appId,
        status: VERIFICATION_STATUS.APPROVED,
      });

      await expect(organizerService.approveApplication(appId, 'admin-1')).rejects.toThrow(ConflictError);
    });

    it('should throw ConflictError if concurrency race condition occurs (count === 0)', async () => {
      const appId = crypto.randomUUID();
      vi.spyOn(organizerRepository, 'findById').mockResolvedValueOnce({
        id: appId,
        userId: 'u-1',
        status: VERIFICATION_STATUS.PENDING,
      });

      vi.spyOn(organizerRepository, 'atomicUpdateStatus').mockResolvedValueOnce({ count: 0 });

      await expect(organizerService.approveApplication(appId, 'admin-1')).rejects.toThrow(
        'Application has already been reviewed or status has changed'
      );
    });
  });

  describe('rejectApplication', () => {
    it('should atomically reject with reason, record audit, and dispatch rejection notification', async () => {
      const appId = crypto.randomUUID();
      const adminId = crypto.randomUUID();
      const applicantId = crypto.randomUUID();

      const existingRecord = {
        id: appId,
        userId: applicantId,
        applicantEmail: 'applicant@example.com',
        status: VERIFICATION_STATUS.PENDING,
        user: { id: applicantId, name: 'Applicant Two' },
      };

      const rejectedRecord = {
        ...existingRecord,
        status: VERIFICATION_STATUS.REJECTED,
        reviewedBy: adminId,
        reviewedAt: new Date(),
        rejectionReason: 'Invalid documentation provided',
      };

      vi.spyOn(organizerRepository, 'findById')
        .mockResolvedValueOnce(existingRecord)
        .mockResolvedValueOnce(rejectedRecord);

      const atomicSpy = vi.spyOn(organizerRepository, 'atomicUpdateStatus').mockResolvedValueOnce({ count: 1 });
      const auditSpy = vi.spyOn(auditService, 'log').mockResolvedValueOnce({});
      const notifySpy = vi.spyOn(notify, 'organizerRejected').mockResolvedValueOnce({ enqueued: true });

      const result = await organizerService.rejectApplication(
        appId,
        adminId,
        'Invalid documentation provided',
        { ip: '127.0.0.1' }
      );

      expect(atomicSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: appId,
          expectedStatus: VERIFICATION_STATUS.PENDING,
          data: expect.objectContaining({
            status: VERIFICATION_STATUS.REJECTED,
            rejectionReason: 'Invalid documentation provided',
          }),
        }),
        expect.anything()
      );
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ORGANIZER_REJECTED',
          entityId: appId,
          userId: adminId,
        }),
        expect.anything()
      );
      expect(notifySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'applicant@example.com',
          reason: 'Invalid documentation provided',
        })
      );
      expect(result.status).toBe(VERIFICATION_STATUS.REJECTED);
    });

    it('should throw ConflictError if application status is already REJECTED', async () => {
      const appId = crypto.randomUUID();
      vi.spyOn(organizerRepository, 'findById').mockResolvedValueOnce({
        id: appId,
        status: VERIFICATION_STATUS.REJECTED,
      });

      await expect(
        organizerService.rejectApplication(appId, 'admin-1', 'Reason here')
      ).rejects.toThrow(ConflictError);
    });
  });
});
