export const ticketEmail = {
  subject: (data) => `Your Ticket: ${data.eventTitle} (#${data.ticketNumber || 'Ticket'})`,
  html: (data) => `
    <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
      Here is Your Ticket!
    </h2>
    <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 24px; color: #334155;">
      Hi ${data.attendeeName}, your ticket is confirmed for <strong>${data.eventTitle}</strong>. Present the QR code below at the venue entrance for admission.
    </p>

    <!-- Ticket Card -->
    <div style="background-color: #F8FAFC; border: 2px dashed #CBD5E1; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
      <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #4F46E5;">
        ${data.ticketType || 'General Admission'}
      </p>
      <h3 style="margin: 0 0 16px 0; font-size: 18px; font-weight: 700; color: #0F172A;">
        ${data.eventTitle}
      </h3>
      
      <!-- QR Code Section -->
      ${data.qrCodeUrl ? `
        <div style="margin: 16px auto; display: inline-block; padding: 12px; background-color: #FFFFFF; border-radius: 8px; border: 1px solid #E2E8F0;">
          <img src="${data.qrCodeUrl}" alt="Check-in QR Code" width="160" height="160" style="display: block; margin: 0 auto;" />
        </div>
      ` : ''}

      <p style="margin: 8px 0 0 0; font-family: monospace; font-size: 14px; font-weight: 600; color: #64748B;">
        Ticket #${data.ticketNumber || 'N/A'}
      </p>
      <p style="margin: 4px 0 0 0; font-size: 13px; color: #64748B;">
        Attendee: <strong>${data.attendeeName}</strong>
      </p>
    </div>

    <!-- Event Logistics -->
    <div style="background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px 20px; margin-bottom: 20px;">
      <p style="margin: 0 0 8px 0; font-size: 14px; color: #475569;">
        <strong style="color: #0F172A;">Date & Time:</strong> ${data.eventDate || 'See event page'}
      </p>
      <p style="margin: 0; font-size: 14px; color: #475569;">
        <strong style="color: #0F172A;">Venue:</strong> ${data.eventLocation || 'See event page'}
      </p>
    </div>
  `,
  text: (data) => `Here is your ticket for ${data.eventTitle}!\n\nTicket #${data.ticketNumber || 'N/A'} (${data.ticketType || 'General Admission'})\nAttendee: ${data.attendeeName}\nDate: ${data.eventDate || 'See event page'}\nVenue: ${data.eventLocation || 'See event page'}\n\nView digital pass: ${data.viewTicketUrl || ''}`,
  actionUrl: (data) => data.viewTicketUrl,
  actionText: () => 'View Digital Ticket',
};
