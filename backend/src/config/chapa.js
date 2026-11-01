import { env } from './env.js';

export const CHAPA_BASE_URL = 'https://api.chapa.global/v2/payments/hosted';

export const chapaConfig = {
  baseUrl: CHAPA_BASE_URL,
  secretKey: env.CHAPA_SECRET_KEY,
  webhookSecret: env.CHAPA_WEBHOOK_SECRET,
  callbackUrl: env.CHAPA_CALLBACK_URL,
  returnUrl: env.CHAPA_RETURN_URL,
  getHeaders() {
    return {
      Authorization: `Bearer ${this.secretKey}`,
      'Content-Type': 'application/json',
    };
  },
};

export default chapaConfig;
