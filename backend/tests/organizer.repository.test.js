import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as organizerRepository from '../src/modules/organizer/repository.js';
import { prisma } from '../src/database/client.js';

describe('Organizer Verification Repository', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('findByUserId', () => {
    it('should query organizerVerification.findUnique with userId and reviewer select', async () => {
      const mockVerification = {
        id: 'v-1',
        userId: 'u-1',
        businessName: 'Acme Events',
        status: 'PENDING',
      };

      vi.spyOn(prisma.organizerVerification, 'findUnique').mockResolvedValueOnce(mockVerification);

      const result = await organizerRepository.findByUserId('u-1');

      expect(prisma.organizerVerification.findUnique).toHaveBeenCalledWith({
        where: { userId: 'u-1' },
        include: {
          reviewer: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
        },
      });
      expect(result).toEqual(mockVerification);
    });

    it('should support passing a custom transaction client', async () => {
      const mockTx = {
        organizerVerification: {
          findUnique: vi.fn().mockResolvedValueOnce({ id: 'v-1' }),
        },
      };

      const result = await organizerRepository.findByUserId('u-1', mockTx);

      expect(mockTx.organizerVerification.findUnique).toHaveBeenCalledWith({
        where: { userId: 'u-1' },
        include: expect.any(Object),
      });
      expect(result).toEqual({ id: 'v-1' });
    });
  });

  describe('findById', () => {
    it('should query organizerVerification.findUnique with id and relations', async () => {
      const mockRecord = {
        id: 'v-123',
        userId: 'u-123',
        businessName: 'Global Summit',
      };

      vi.spyOn(prisma.organizerVerification, 'findUnique').mockResolvedValueOnce(mockRecord);

      const result = await organizerRepository.findById('v-123');

      expect(prisma.organizerVerification.findUnique).toHaveBeenCalledWith({
        where: { id: 'v-123' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              role: true,
              createdAt: true,
            },
          },
          reviewer: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
        },
      });
      expect(result).toEqual(mockRecord);
    });
  });

  describe('create', () => {
    it('should create an application record with default PENDING status', async () => {
      const createData = {
        userId: 'u-1',
        applicantEmail: 'test@example.com',
        businessName: 'Festival Productions',
        phone: '+251911223344',
        description: 'Music event organizers',
        documentUrl: 'https://example.com/license.pdf',
      };

      const mockCreated = { id: 'v-new', ...createData, status: 'PENDING' };
      vi.spyOn(prisma.organizerVerification, 'create').mockResolvedValueOnce(mockCreated);

      const result = await organizerRepository.create(createData);

      expect(prisma.organizerVerification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'u-1',
          applicantEmail: 'test@example.com',
          businessName: 'Festival Productions',
          phone: '+251911223344',
          description: 'Music event organizers',
          documentUrl: 'https://example.com/license.pdf',
          status: 'PENDING',
          submittedAt: expect.any(Date),
        }),
      });
      expect(result).toEqual(mockCreated);
    });
  });

  describe('updateByUserId', () => {
    it('should update verification fields for a given user ID', async () => {
      const updateData = {
        status: 'PENDING',
        businessName: 'Updated Name',
        rejectionReason: null,
      };

      const mockUpdated = { id: 'v-1', ...updateData };
      vi.spyOn(prisma.organizerVerification, 'update').mockResolvedValueOnce(mockUpdated);

      const result = await organizerRepository.updateByUserId('u-1', updateData);

      expect(prisma.organizerVerification.update).toHaveBeenCalledWith({
        where: { userId: 'u-1' },
        data: updateData,
      });
      expect(result).toEqual(mockUpdated);
    });
  });

  describe('list', () => {
    it('should list applications with pagination and status filter', async () => {
      const mockList = [{ id: 'v-1', status: 'PENDING' }];
      vi.spyOn(prisma.organizerVerification, 'findMany').mockResolvedValueOnce(mockList);
      vi.spyOn(prisma.organizerVerification, 'count').mockResolvedValueOnce(1);

      const result = await organizerRepository.list({ status: 'PENDING', limit: 10, offset: 0 });

      expect(prisma.organizerVerification.findMany).toHaveBeenCalledWith({
        where: { status: 'PENDING' },
        take: 10,
        skip: 0,
        orderBy: { submittedAt: 'desc' },
        include: expect.any(Object),
      });
      expect(prisma.organizerVerification.count).toHaveBeenCalledWith({
        where: { status: 'PENDING' },
      });
      expect(result).toEqual({ applications: mockList, total: 1 });
    });
  });

  describe('atomicUpdateStatus', () => {
    it('should execute updateMany with id and expectedStatus', async () => {
      vi.spyOn(prisma.organizerVerification, 'updateMany').mockResolvedValueOnce({ count: 1 });

      const result = await organizerRepository.atomicUpdateStatus({
        id: 'v-1',
        expectedStatus: 'PENDING',
        data: {
          status: 'APPROVED',
          reviewedBy: 'admin-uuid',
        },
      });

      expect(prisma.organizerVerification.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'v-1',
          status: 'PENDING',
        },
        data: {
          status: 'APPROVED',
          reviewedBy: 'admin-uuid',
        },
      });
      expect(result).toEqual({ count: 1 });
    });
  });
});
