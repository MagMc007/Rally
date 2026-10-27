export const refundStatus = {
  subject: (data) => `Refund Update: ${data.eventTitle} (Order #${data.orderNumber})`,
  html: (data) => {
    const isApproved = String(data.refundStatus).toUpperCase() === 'APPROVED';
    const statusBg = isApproved ? '#F0FDF4' : '#FEF2F2';
    const statusBorder = isApproved ? '#BBF7D0' : '#FECACA';
    const statusColor = isApproved ? '#166534' : '#991B1B';

    return `
      <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
        Refund Request ${data.refundStatus || 'Update'}
      </h2>
      <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 24px; color: #334155;">
        Hello ${data.customerName}, this is an update regarding the refund request for your order <strong>#${data.orderNumber}</strong> for <strong>${data.eventTitle}</strong>.
      </p>
      <div style="background-color: ${statusBg}; border: 1px solid ${statusBorder}; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
        <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: ${statusColor};">
          Status: ${data.refundStatus}
        </p>
        <p style="margin: 0; font-size: 15px; font-weight: 700; color: #0F172A;">
          Refund Amount: ${data.currency || 'ETB'} ${Number(data.amount || 0).toFixed(2)}
        </p>
      </div>
      ${data.reason ? `
        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
          <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: #64748B;">Notes / Reason:</p>
          <p style="margin: 0; font-size: 14px; color: #334155;">${data.reason}</p>
        </div>
      ` : ''}
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #64748B;">
        ${isApproved ? 'Approved refunds are credited back to your original payment method. Depending on your financial provider, this may take 3-5 business days.' : 'If you have further questions or dispute this decision, please reach out to customer support.'}
      </p>
    `;
  },
  text: (data) => `Refund Update for ${data.eventTitle} (Order #${data.orderNumber})\n\nStatus: ${data.refundStatus}\nAmount: ${data.currency || 'ETB'} ${Number(data.amount || 0).toFixed(2)}\n${data.reason ? `Notes: ${data.reason}\n\n` : ''}View order: ${data.orderUrl || ''}`,
  actionUrl: (data) => data.orderUrl,
  actionText: () => 'View Order Details',
};
