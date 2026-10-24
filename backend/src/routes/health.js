import { Router } from 'express';
import { prisma } from '../database/client.js';

export const healthRouter = Router();

healthRouter.get('/health', async (req, res, next) => {
  try {
    // DB ping as required by M1 specification (raw SELECT 1 via tagged template)
    await prisma.$queryRaw`SELECT 1 as alive`;

    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        timestamp: new Date().toISOString(),
        database: 'connected',
      },
    });
  } catch (err) {
    next(err);
  }
});

export default healthRouter;
