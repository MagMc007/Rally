import { env } from '../../../config/env.js';

/**
 * Wraps dynamic email content inside the standard Rally responsive email shell.
 *
 * @param {Object} options
 * @param {string} options.title - Document title / preheader text
 * @param {string} options.content - Inner HTML content of the notification
 * @param {string} [options.actionUrl] - Optional primary CTA URL
 * @param {string} [options.actionText] - Optional primary CTA button label
 * @returns {string} Fully structured HTML document
 */
export function wrapInLayout({ title, content, actionUrl, actionText }) {
  const currentYear = new Date().getFullYear();
  const frontendUrl = env.FRONTEND_URL || 'https://rally.events';

  const actionButtonHtml = actionUrl && actionText ? `
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top: 32px; margin-bottom: 16px;">
      <tr>
        <td align="center">
          <table border="0" cellpadding="0" cellspacing="0">
            <tr>
              <td align="center" style="border-radius: 8px; background-color: #4F46E5;">
                <a href="${actionUrl}" target="_blank" style="font-size: 15px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-weight: 600; color: #ffffff; text-decoration: none; display: inline-block; padding: 12px 28px; border-radius: 8px; border: 1px solid #4F46E5;">
                  ${actionText}
                </a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  ` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${title}</title>
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
    body { height: 100% !important; margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #F8FAFC; }
    @media screen and (max-width: 600px) {
      .email-container { width: 100% !important; max-width: 100% !important; padding: 16px !important; }
      .content-cell { padding: 24px 20px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F8FAFC; padding: 32px 0;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table border="0" cellpadding="0" cellspacing="0" width="100%" class="email-container" style="max-width: 580px; margin: 0 auto;">
          <!-- Header / Brand -->
          <tr>
            <td align="center" style="padding-bottom: 24px;">
              <a href="${frontendUrl}" target="_blank" style="text-decoration: none; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; color: #1E293B;">
                RALLY<span style="color: #4F46E5;">.</span>
              </a>
            </td>
          </tr>

          <!-- Content Card -->
          <tr>
            <td class="content-cell" style="background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 36px 32px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
              ${content}
              ${actionButtonHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="padding-top: 28px; padding-bottom: 12px; font-size: 13px; color: #64748B; line-height: 20px;">
              <p style="margin: 0 0 8px 0;">Rally &bull; Smart Event Management & Ticketing</p>
              <p style="margin: 0;">&copy; ${currentYear} Rally Events. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
