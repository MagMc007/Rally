export const organizerApplicationAdmin = {
  subject: (data) => `New Organizer Application: ${data.businessName || data.applicantName}`,
  html: (data) => `
    <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
      New Organizer Verification Request
    </h2>
    <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 24px; color: #334155;">
      A user has submitted an application for organizer verification on Rally.
    </p>
    <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
      <p style="margin: 0 0 8px 0; font-size: 14px; color: #475569;">
        <strong style="color: #0F172A;">Applicant:</strong> ${data.applicantName} (${data.applicantEmail})
      </p>
      <p style="margin: 0 0 8px 0; font-size: 14px; color: #475569;">
        <strong style="color: #0F172A;">Organization / Business:</strong> ${data.businessName || 'N/A'}
      </p>
      <p style="margin: 0; font-size: 14px; color: #475569;">
        <strong style="color: #0F172A;">Submitted At:</strong> ${data.submittedAt || new Date().toISOString()}
      </p>
    </div>
  `,
  text: (data) => `New Organizer Application Received\n\nApplicant: ${data.applicantName} (${data.applicantEmail})\nBusiness: ${data.businessName || 'N/A'}\nSubmitted: ${data.submittedAt || new Date().toISOString()}\nReview application: ${data.reviewUrl || ''}`,
  actionUrl: (data) => data.reviewUrl,
  actionText: () => 'Review Application',
};
