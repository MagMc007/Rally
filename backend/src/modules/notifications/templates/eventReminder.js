export const eventReminder = {
  subject: (data) => `Reminder: ${data.eventTitle} is happening soon!`,
  html: (data) => `
    <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
      Get Ready for ${data.eventTitle}!
    </h2>
    <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 24px; color: #334155;">
      Hello ${data.attendeeName}, this is a friendly reminder that you have upcoming tickets for <strong>${data.eventTitle}</strong>.
    </p>
    <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
      <p style="margin: 0 0 8px 0; font-size: 14px; color: #475569;">
        <strong style="color: #0F172A;">Date:</strong> ${data.eventDate || 'See event page'}
      </p>
      ${data.eventTime ? `
        <p style="margin: 0 0 8px 0; font-size: 14px; color: #475569;">
          <strong style="color: #0F172A;">Time:</strong> ${data.eventTime}
        </p>
      ` : ''}
      <p style="margin: 0; font-size: 14px; color: #475569;">
        <strong style="color: #0F172A;">Venue:</strong> ${data.eventLocation || 'See event page'}
      </p>
    </div>
    <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #64748B;">
      Please have your digital ticket and QR code ready on your phone upon arrival to ensure fast, hassle-free check-in.
    </p>
  `,
  text: (data) => `Reminder: ${data.eventTitle} is coming up!\n\nAttendee: ${data.attendeeName}\nDate: ${data.eventDate || 'See event page'}\nTime: ${data.eventTime || ''}\nVenue: ${data.eventLocation || 'See event page'}\n\nAccess your digital ticket: ${data.ticketUrl || ''}`,
  actionUrl: (data) => data.ticketUrl,
  actionText: () => 'Open My Ticket',
};
