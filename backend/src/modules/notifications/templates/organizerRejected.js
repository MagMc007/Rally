export const organizerRejected = {
  subject: () => 'Update on Your Rally Organizer Application',
  html: (data) => `
    <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
      Hello ${data.userName},
    </h2>
    <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 24px; color: #334155;">
      Thank you for your interest in organizing events on Rally. After reviewing your verification application, we were unable to approve your organizer account at this time.
    </p>
    ${data.reason ? `
      <div style="background-color: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
        <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: #991B1B;">Reason provided by moderation team:</p>
        <p style="margin: 0; font-size: 14px; color: #7F1D1D;">${data.reason}</p>
      </div>
    ` : ''}
    <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 24px; color: #334155;">
      If you believe this decision was made in error or if you have additional business documentation to provide, please contact our support team.
    </p>
  `,
  text: (data) => `Hello ${data.userName},\n\nThank you for your interest in organizing events on Rally. After reviewing your verification application, we were unable to approve your organizer account at this time.\n\n${data.reason ? `Reason: ${data.reason}\n\n` : ''}If you have questions, please contact support: ${data.supportUrl || ''}`,
  actionUrl: (data) => data.supportUrl,
  actionText: () => 'Contact Support',
};
