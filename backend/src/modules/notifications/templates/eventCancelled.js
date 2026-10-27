export const eventCancelled = {
  subject: (data) => `Important: ${data.eventTitle} Has Been Cancelled`,
  html: (data) => `
    <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #DC2626;">
      Event Cancellation Notice
    </h2>
    <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 24px; color: #334155;">
      Hello ${data.attendeeName}, we regret to inform you that <strong>${data.eventTitle}</strong> has been cancelled by the event organizer.
    </p>
    ${data.cancellationReason ? `
      <div style="background-color: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
        <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: #991B1B;">Message from the organizer:</p>
        <p style="margin: 0; font-size: 14px; color: #7F1D1D;">${data.cancellationReason}</p>
      </div>
    ` : ''}
    <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
      <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: #0F172A;">Refund Information:</p>
      <p style="margin: 0; font-size: 14px; color: #475569;">
        ${data.refundNotice || 'Automatic full refunds have been initiated for all verified ticket holders. The credit should reflect in your account within 3-7 business days.'}
      </p>
    </div>
    <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #64748B;">
      We sincerely apologize for the inconvenience. If you need any assistance, please contact our support team.
    </p>
  `,
  text: (data) => `Event Cancellation Notice: ${data.eventTitle}\n\nAttendee: ${data.attendeeName}\n\nWe regret to inform you that ${data.eventTitle} has been cancelled.\n${data.cancellationReason ? `Message: ${data.cancellationReason}\n\n` : ''}${data.refundNotice || 'Full refunds have been initiated automatically.'}\n\nSupport: ${data.supportUrl || ''}`,
  actionUrl: (data) => data.supportUrl,
  actionText: () => 'Contact Support',
};
