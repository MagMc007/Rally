import { z } from 'zod';
import { NOTIFICATION_TEMPLATES } from './constants.js';

const validTemplateValues = Object.values(NOTIFICATION_TEMPLATES);

export const sendTestNotificationSchema = z.object({
  to: z.string().trim().email('Valid email address is required'),
  template: z
    .enum(validTemplateValues, {
      errorMap: () => ({
        message: `Template must be one of: ${validTemplateValues.join(', ')}`,
      }),
    })
    .default(NOTIFICATION_TEMPLATES.ORGANIZER_APPLICATION_RECEIVED_ADMIN),
  data: z.record(z.any()).optional().default({}),
});
