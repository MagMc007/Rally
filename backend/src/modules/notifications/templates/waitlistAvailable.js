export const waitlistAvailable = {
  subject: (data) => `Tickets Available: ${data.eventTitle} - Claim Your Spot!`,
  html: (data) => `
    <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
      Good News, ${data.userName}!
    </h2>
    <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 24px; color: #334155;">
      A spot has opened up for you on the waitlist for <strong>${data.eventTitle}</strong> (${data.ticketType || 'General Admission'}).
    </p>
    <div style="background-color: #FEF3C7; border: 1px solid #FCD34D; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
      <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #92400E;">
        Limited Reservation Window
      </p>
      <p style="margin: 0; font-size: 14px; color: #78350F;">
        Your priority access reservation expires at: <strong>${data.expiresAt || '30 minutes'}</strong>. After this time, the ticket will be released to the next person in line.
      </p>
    </div>
    <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 24px; color: #334155;">
      Click the button below to complete your checkout and secure your ticket before the reservation window closes.
    </p>
  `,
  text: (data) => `Tickets Available: ${data.eventTitle}\n\nA spot opened up for you on the waitlist (${data.ticketType || 'General Admission'}).\n\nYour reservation expires at: ${data.expiresAt || '30 minutes'}.\n\nClaim your ticket now: ${data.claimUrl || ''}`,
  actionUrl: (data) => data.claimUrl,
  actionText: () => 'Claim Ticket Now',
};
