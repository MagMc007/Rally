import { env } from '../../config/env.js';
import { ForbiddenError } from '../../utils/errors.js';
import { enqueueNotification } from './service.js';

export const notificationsController = {
  /**
   * Enqueues a test transactional email notification.
   * Accessible only to administrators in non-production environments.
   *
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @param {import('express').NextFunction} next
   */
  async sendTest(req, res, next) {
    try {
      if (env.NODE_ENV === 'production') {
        throw new ForbiddenError('Test notification endpoint is disabled in production environments');
      }

      const { to, template, data } = req.body;

      const result = await enqueueNotification({
        to,
        template,
        data,
        type: 'TEST_NOTIFICATION',
        userId: req.user?.id || null,
      });

      return res.status(200).json({
        success: true,
        message: 'Test notification enqueued successfully',
        data: {
          jobId: result.jobId,
          notificationLogId: result.notificationLogId,
          recipient: to,
          template,
        },
      });
    } catch (error) {
      next(error);
    }
  },
};
