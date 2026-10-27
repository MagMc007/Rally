export const organizerApproved = {
  subject: () => 'Your Rally Organizer Application Has Been Approved!',
  html: (data) => `
    <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
      Congratulations, ${data.userName}!
    </h2>
    <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 24px; color: #334155;">
      Your organizer verification application has been reviewed and <strong>approved</strong> by our team.
    </p>
    <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 24px; color: #334155;">
      You now have full access to create events, configure ticket tiers, monitor live ticket sales, and manage attendee check-ins through your Organizer Dashboard.
    </p>
    <div style="background-color: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
      <p style="margin: 0; font-size: 14px; font-weight: 600; color: #166534;">
        ✓ Your account status is now updated to ORGANIZER
      </p>
    </div>
  `,
  text: (data) => `Congratulations, ${data.userName}!\n\nYour organizer application has been approved. You now have full organizer privileges to publish events and sell tickets.\n\nAccess your dashboard: ${data.dashboardUrl || ''}`,
  actionUrl: (data) => data.dashboardUrl,
  actionText: () => 'Open Organizer Dashboard',
};
