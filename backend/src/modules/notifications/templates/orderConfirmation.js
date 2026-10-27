export const orderConfirmation = {
  subject: (data) => `Order Confirmation: ${data.orderNumber} - ${data.eventTitle}`,
  html: (data) => {
    const itemsHtml = Array.isArray(data.items) && data.items.length > 0
      ? data.items.map((item) => `
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #E2E8F0; font-size: 14px; color: #334155;">
            ${item.name || item.ticketType || 'General Admission'} &times; ${item.quantity || 1}
          </td>
          <td align="right" style="padding: 10px 0; border-bottom: 1px solid #E2E8F0; font-size: 14px; font-weight: 600; color: #0F172A;">
            ${data.currency || 'ETB'} ${Number(item.price || 0).toFixed(2)}
          </td>
        </tr>
      `).join('')
      : `
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #E2E8F0; font-size: 14px; color: #334155;">
            Tickets for ${data.eventTitle}
          </td>
          <td align="right" style="padding: 10px 0; border-bottom: 1px solid #E2E8F0; font-size: 14px; font-weight: 600; color: #0F172A;">
            ${data.currency || 'ETB'} ${Number(data.totalAmount || 0).toFixed(2)}
          </td>
        </tr>
      `;

    return `
      <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
        Thank You for Your Order!
      </h2>
      <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 24px; color: #334155;">
        Hi ${data.customerName}, your payment has been processed and your tickets are confirmed for <strong>${data.eventTitle}</strong>.
      </p>
      <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td style="padding-bottom: 12px; font-size: 14px; color: #64748B;">Order Reference:</td>
            <td align="right" style="padding-bottom: 12px; font-size: 14px; font-weight: 700; color: #0F172A;">#${data.orderNumber}</td>
          </tr>
          ${itemsHtml}
          <tr>
            <td style="padding-top: 14px; font-size: 15px; font-weight: 700; color: #0F172A;">Total Paid:</td>
            <td align="right" style="padding-top: 14px; font-size: 16px; font-weight: 800; color: #4F46E5;">
              ${data.currency || 'ETB'} ${Number(data.totalAmount || 0).toFixed(2)}
            </td>
          </tr>
        </table>
      </div>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #64748B;">
        Your digital tickets with scannable check-in QR codes have been issued and can be accessed directly from your order page.
      </p>
    `;
  },
  text: (data) => `Thank You for Your Order!\n\nOrder #${data.orderNumber} for ${data.eventTitle}\nCustomer: ${data.customerName}\nTotal Paid: ${data.currency || 'ETB'} ${Number(data.totalAmount || 0).toFixed(2)}\n\nView your order and tickets: ${data.orderUrl || ''}`,
  actionUrl: (data) => data.orderUrl,
  actionText: () => 'View Order & Tickets',
};
