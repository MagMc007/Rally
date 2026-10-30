import { describe, it, expect, vi } from 'vitest';
import * as inventory from '../src/modules/orders/inventory.js';
import { AppError } from '../src/utils/errors.js';

describe('Inventory Hold and Release Primitives', () => {
  const mockTx = {
    ticketType: {
      update: vi.fn(),
      updateMany: vi.fn(),
    },
  };

  it('reserve should increment soldQuantity when valid quantity is provided', async () => {
    mockTx.ticketType.update.mockResolvedValue({
      id: 'tier-1',
      soldQuantity: 5,
    });

    const result = await inventory.reserve(mockTx, 'tier-1', 2);
    expect(mockTx.ticketType.update).toHaveBeenCalledWith({
      where: { id: 'tier-1' },
      data: { soldQuantity: { increment: 2 } },
    });
    expect(result.soldQuantity).toBe(5);
  });

  it('reserve should throw AppError if quantity is 0 or negative', async () => {
    await expect(inventory.reserve(mockTx, 'tier-1', 0)).rejects.toThrow(AppError);
    await expect(inventory.reserve(mockTx, 'tier-1', -1)).rejects.toThrow(AppError);
  });

  it('release should decrement soldQuantity using guarded updateMany', async () => {
    mockTx.ticketType.updateMany.mockResolvedValue({ count: 1 });

    const result = await inventory.release(mockTx, 'tier-1', 3);
    expect(mockTx.ticketType.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'tier-1',
        soldQuantity: { gte: 3 },
      },
      data: {
        soldQuantity: { decrement: 3 },
      },
    });
    expect(result).toBe(true);
  });

  it('release should throw AppError if updateMany updates 0 rows', async () => {
    mockTx.ticketType.updateMany.mockResolvedValue({ count: 0 });

    await expect(inventory.release(mockTx, 'tier-1', 10)).rejects.toThrow(AppError);
  });

  it('release should return true immediately without query if quantity is 0 or negative', async () => {
    mockTx.ticketType.updateMany.mockClear();
    const result = await inventory.release(mockTx, 'tier-1', 0);
    expect(result).toBe(true);
    expect(mockTx.ticketType.updateMany).not.toHaveBeenCalled();
  });
});
