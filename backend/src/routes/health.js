import { Router } from 'express';
import { prisma } from '../database/client.js';

export const healthRouter = Router();

healthRouter.get('/health', async (req, res, next) => {
  try {
    // DB ping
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
