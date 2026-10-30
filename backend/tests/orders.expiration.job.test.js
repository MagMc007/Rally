import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as orderExpirationJob from '../src/jobs/order-expiration.job.js';
import * as orderRepository from '../src/modules/orders/repository.js';
import * as inventory from '../src/modules/orders/inventory.js';
import * as auditService from '../src/modules/audit/service.js';
import * as dbClient from '../src/database/client.js';

describe('Order Expiration Background Job', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    orderExpirationJob.stopOrderExpirationWorker();
  });

  describe('runOrderExpirationSweep', () => {
    it('should find expired orders, cancel them, release stock, and write audit log', async () => {
      const mockExpiredOrders = [
        {
          id: 'order-1',
          ticketTypeId: 'tier-1',
          quantity: 2,
        },
        {
          id: 'order-2',
          ticketTypeId: 'tier-2',
          quantity: 1,
        },
      ];

      vi.spyOn(dbClient, 'withTransaction').mockImplementation(async (callback) => {
        return callback({});
      });

      vi.spyOn(orderRepository, 'findExpiredPendingOrders').mockResolvedValueOnce(mockExpiredOrders);
      vi.spyOn(orderRepository, 'cancelPendingOrder').mockResolvedValue(1);
      vi.spyOn(inventory, 'release').mockResolvedValue(true);
      vi.spyOn(auditService, 'log').mockResolvedValue({});

      const result = await orderExpirationJob.runOrderExpirationSweep(50);

      expect(orderRepository.findExpiredPendingOrders).toHaveBeenCalledWith(50, expect.anything());
      expect(orderRepository.cancelPendingOrder).toHaveBeenCalledTimes(2);
      expect(inventory.release).toHaveBeenCalledWith(expect.anything(), 'tier-1', 2);
      expect(inventory.release).toHaveBeenCalledWith(expect.anything(), 'tier-2', 1);
      expect(auditService.log).toHaveBeenCalledTimes(2);
      expect(result).toEqual({ expiredCount: 2 });
    });

    it('should handle zero expired orders gracefully', async () => {
      vi.spyOn(dbClient, 'withTransaction').mockImplementation(async (callback) => {
        return callback({});
      });

      vi.spyOn(orderRepository, 'findExpiredPendingOrders').mockResolvedValueOnce([]);
      vi.spyOn(orderRepository, 'cancelPendingOrder');

      const result = await orderExpirationJob.runOrderExpirationSweep(50);

      expect(orderRepository.cancelPendingOrder).not.toHaveBeenCalled();
      expect(result).toEqual({ expiredCount: 0 });
    });

    it('should propagate database transaction errors', async () => {
      vi.spyOn(dbClient, 'withTransaction').mockRejectedValueOnce(
        new Error('Database query failure')
      );

      await expect(orderExpirationJob.runOrderExpirationSweep()).rejects.toThrow(
        'Database query failure'
      );
    });
  });

  describe('processOrderExpirationJob', () => {
    it('should delegate to runOrderExpirationSweep and return sweep result', async () => {
      vi.spyOn(dbClient, 'withTransaction').mockImplementation(async (callback) => {
        return callback({});
      });
      vi.spyOn(orderRepository, 'findExpiredPendingOrders').mockResolvedValueOnce([]);

      const result = await orderExpirationJob.processOrderExpirationJob({ id: 'job-exp-1' });
      expect(result).toEqual({ expiredCount: 0 });
    });
  });
});
