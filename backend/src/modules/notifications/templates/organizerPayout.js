/**
 * Transactional email template for organizer payout disbursements.
 */
export const organizerPayout = {
  subject: (data) =>
    `Payout ${data.status === 'FAILED' ? 'Failed' : 'Confirmation'}: ${data.currency || 'ETB'} ${Number(data.amount || 0).toFixed(2)} (Ref #${data.payoutReference})`,

  html: (data) => {
    const isCompleted = String(data.status).toUpperCase() === 'COMPLETED';
    const isFailed = String(data.status).toUpperCase() === 'FAILED';

    const statusBg = isCompleted ? '#F0FDF4' : isFailed ? '#FEF2F2' : '#EFF6FF';
    const statusBorder = isCompleted ? '#BBF7D0' : isFailed ? '#FECACA' : '#BFDBFE';
    const statusColor = isCompleted ? '#166534' : isFailed ? '#991B1B' : '#1D4ED8';
    const displayStatus = isCompleted ? 'Completed' : isFailed ? 'Failed' : 'Processing';

    return `
      <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
        Payout Disbursement ${displayStatus}
      </h2>
      <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 24px; color: #334155;">
        Hello <strong>${data.organizerName || 'Organizer'}</strong>, this is an official notification regarding your settlement payout disbursement request.
      </p>

      <div style="background-color: ${statusBg}; border: 1px solid ${statusBorder}; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
        <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: ${statusColor};">
          Status: ${displayStatus.toUpperCase()}
        </p>
        <p style="margin: 0 0 8px 0; font-size: 22px; font-weight: 700; color: #0F172A;">
          ${data.currency || 'ETB'} ${Number(data.amount || 0).toFixed(2)}
        </p>
        <p style="margin: 0; font-size: 13px; color: #64748B;">
          Payout Reference: <strong>${data.payoutReference}</strong>
        </p>
      </div>

      <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
        <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: 600; color: #475569; text-transform: uppercase; letter-spacing: 0.5px;">
          Disbursement Account Details
        </p>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 4px 0; color: #64748B;">Bank / Provider:</td>
            <td style="padding: 4px 0; color: #0F172A; font-weight: 600; text-align: right;">${data.bankName || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #64748B;">Account Number:</td>
            <td style="padding: 4px 0; color: #0F172A; font-weight: 600; text-align: right;">${data.accountNumber || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #64748B;">Account Holder:</td>
            <td style="padding: 4px 0; color: #0F172A; font-weight: 600; text-align: right;">${data.accountName || 'N/A'}</td>
          </tr>
          ${data.processedAt ? `
          <tr>
            <td style="padding: 4px 0; color: #64748B;">Processed At:</td>
            <td style="padding: 4px 0; color: #0F172A; text-align: right;">${new Date(data.processedAt).toUTCString()}</td>
          </tr>
          ` : ''}
        </table>
      </div>

      ${data.failureReason ? `
      <div style="background-color: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 14px 18px; margin-bottom: 24px;">
        <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: #991B1B;">Failure Reason:</p>
        <p style="margin: 0; font-size: 14px; color: #7F1D1D;">${data.failureReason}</p>
      </div>
      ` : ''}

      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #64748B;">
        ${isCompleted
          ? 'Funds have been disbursed to your designated account. Depending on your financial institution, funds typically reflect in your balance immediately or within 1 business day.'
          : isFailed
          ? 'The payout transaction could not be completed. Your settlement balance has been restored. Please verify your banking details or contact support for assistance.'
          : 'Your payout request is currently being processed by the payment network. You will receive an update once finalized.'}
      </p>
    `;
  },

  text: (data) =>
    `Payout ${data.status === 'FAILED' ? 'Failed' : 'Confirmation'}: ${data.currency || 'ETB'} ${Number(data.amount || 0).toFixed(2)}\n\n` +
    `Hello ${data.organizerName || 'Organizer'},\n\n` +
    `Status: ${String(data.status).toUpperCase()}\n` +
    `Amount: ${data.currency || 'ETB'} ${Number(data.amount || 0).toFixed(2)}\n` +
    `Reference: ${data.payoutReference}\n` +
    `Bank: ${data.bankName || 'N/A'}\n` +
    `Account Number: ${data.accountNumber || 'N/A'}\n` +
    `Account Holder: ${data.accountName || 'N/A'}\n` +
    (data.processedAt ? `Processed At: ${new Date(data.processedAt).toUTCString()}\n` : '') +
    (data.failureReason ? `Failure Reason: ${data.failureReason}\n\n` : '\n') +
    `View Payout History: ${data.payoutUrl || ''}`,

  actionUrl: (data) => data.payoutUrl,
  actionText: () => 'View Payout History',
};

export default organizerPayout;

