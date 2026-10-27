export const eventCreated = {
  subject: (data) => `Event Created: ${data.eventTitle}`,
  html: (data) => `
    <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
      Your Event Has Been Created!
    </h2>
    <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 24px; color: #334155;">
      Hello ${data.organizerName}, your event <strong>${data.eventTitle}</strong> is now saved on Rally.
    </p>
    <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
      <p style="margin: 0 0 8px 0; font-size: 14px; color: #475569;">
        <strong style="color: #0F172A;">Event:</strong> ${data.eventTitle}
      </p>
      <p style="margin: 0 0 8px 0; font-size: 14px; color: #475569;">
        <strong style="color: #0F172A;">Date & Time:</strong> ${data.eventDate || 'TBD'}
      </p>
      <p style="margin: 0; font-size: 14px; color: #475569;">
        <strong style="color: #0F172A;">Location:</strong> ${data.eventLocation || 'TBD'}
      </p>
    </div>
    <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 24px; color: #334155;">
      You can configure ticket tiers, set capacity limits, and publish your event whenever you are ready.
    </p>
  `,
  text: (data) => `Your event has been created!\n\nEvent: ${data.eventTitle}\nDate: ${data.eventDate || 'TBD'}\nLocation: ${data.eventLocation || 'TBD'}\n\nManage your event: ${data.manageUrl || ''}`,
  actionUrl: (data) => data.manageUrl,
  actionText: () => 'Manage Event',
};
