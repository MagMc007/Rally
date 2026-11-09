import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  sanitizeTemplateData,
  stripHtml,
  renderEmail,
} from '../src/modules/notifications/renderer.js';
import { NOTIFICATION_TEMPLATES } from '../src/modules/notifications/constants.js';

describe('Notification Template Engine & Renderer', () => {
  describe('HTML Escaping & Sanitization', () => {
    it('should correctly escape unsafe HTML characters', () => {
      expect(escapeHtml('<script>alert("xss")</script>')).toBe(
        '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
      );
      expect(escapeHtml("Event 'O'Reilly' & \"Rock\"")).toBe(
        'Event &#39;O&#39;Reilly&#39; &amp; &quot;Rock&quot;'
      );
    });

    it('should safely handle null and undefined values', () => {
      expect(escapeHtml(null)).toBe('');
      expect(escapeHtml(undefined)).toBe('');
    });

    it('should recursively escape nested objects and arrays', () => {
      const maliciousPayload = {
        title: '<img src=x onerror=alert(1)>',
        items: [
          { name: '<b>VIP</b>', price: 100 },
          { name: '<script>hack()</script>', price: 50 },
        ],
        metadata: {
          note: '"quoted" & bold',
        },
      };

      const sanitized = sanitizeTemplateData(maliciousPayload);

      expect(sanitized.title).toBe('&lt;img src=x onerror=alert(1)&gt;');
      expect(sanitized.items[0].name).toBe('&lt;b&gt;VIP&lt;/b&gt;');
      expect(sanitized.items[1].name).toBe('&lt;script&gt;hack()&lt;/script&gt;');
      expect(sanitized.items[0].price).toBe(100);
      expect(sanitized.metadata.note).toBe('&quot;quoted&quot; &amp; bold');
    });

    it('should strip HTML tags and normalize whitespace for plain text', () => {
      const html = `
        <h2>Title</h2>
        <p>Hello world!</p>
        <br />
        <div>Footer &amp; &copy; 2026</div>
      `;
      const text = stripHtml(html);
      expect(text).toContain('Title');
      expect(text).toContain('Hello world!');
      expect(text).toContain('Footer & © 2026');
      expect(text).not.toContain('<p>');
      expect(text).not.toContain('</h2>');
    });
  });

  describe('Template Catalog Rendering', () => {
    it('should render organizer_application_received_admin template', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.ORGANIZER_APPLICATION_RECEIVED_ADMIN, {
        applicantName: 'Jane Doe',
        applicantEmail: 'jane@example.com',
        businessName: 'Jane Events LLC',
        reviewUrl: 'https://rally.events/admin/verifications/123',
      });

      expect(result.subject).toContain('Jane Events LLC');
      expect(result.html).toContain('Jane Doe');
      expect(result.html).toContain('Review Application');
      expect(result.text).toContain('Review application: https://rally.events/admin/verifications/123');
    });

    it('should render organizer_approved template', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.ORGANIZER_APPROVED, {
        userName: 'Alex Smith',
        dashboardUrl: 'https://rally.events/organizer',
      });

      expect(result.subject).toBe('Your Rally Organizer Application Has Been Approved!');
      expect(result.html).toContain('Alex Smith');
      expect(result.html).toContain('Open Organizer Dashboard');
      expect(result.text).toContain('https://rally.events/organizer');
    });

    it('should render organizer_rejected template with reason', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.ORGANIZER_REJECTED, {
        userName: 'Alex Smith',
        reason: 'Incomplete business registration documentation',
        supportUrl: 'https://rally.events/support',
      });

      expect(result.subject).toBe('Update on Your Rally Organizer Application');
      expect(result.html).toContain('Incomplete business registration documentation');
      expect(result.text).toContain('Incomplete business registration documentation');
    });

    it('should render event_created template', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.EVENT_CREATED, {
        organizerName: 'Peak Entertainment',
        eventTitle: 'Addis Music Fest 2026',
        eventDate: 'Nov 15, 2026',
        eventLocation: 'Millennium Hall, Addis Ababa',
        manageUrl: 'https://rally.events/organizer/events/1',
      });

      expect(result.subject).toBe('Event Created: Addis Music Fest 2026');
      expect(result.html).toContain('Addis Music Fest 2026');
      expect(result.html).toContain('Millennium Hall');
    });

    it('should render order_confirmation template with items table', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.ORDER_CONFIRMATION, {
        customerName: 'Sam Taylor',
        orderNumber: 'ORD-98765',
        eventTitle: 'Tech Summit',
        totalAmount: 1500,
        currency: 'ETB',
        items: [
          { name: 'VIP Pass', quantity: 2, price: 1500 },
        ],
        orderUrl: 'https://rally.events/orders/ORD-98765',
      });

      expect(result.subject).toContain('ORD-98765');
      expect(result.html).toContain('VIP Pass');
      expect(result.html).toContain('1500.00');
      expect(result.text).toContain('ORD-98765');
    });

    it('should render ticket_email template with QR code', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.TICKET_EMAIL, {
        attendeeName: 'Jordan Lee',
        eventTitle: 'Afro Beats Night',
        ticketNumber: 'TKT-001',
        ticketType: 'Early Bird',
        eventDate: 'Dec 1, 2026',
        eventLocation: 'Skylight Hotel',
        qrCodeUrl: 'https://rally.events/api/qr/TKT-001.png',
        viewTicketUrl: 'https://rally.events/tickets/TKT-001',
      });

      expect(result.subject).toContain('Afro Beats Night');
      expect(result.html).toContain('Jordan Lee');
      expect(result.html).toContain('TKT-001');
      expect(result.html).toContain('https://rally.events/api/qr/TKT-001.png');
      expect(result.text).toContain('TKT-001');
    });

    it('should render refund_status template', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.REFUND_STATUS, {
        customerName: 'Sam Taylor',
        orderNumber: 'ORD-123',
        eventTitle: 'Jazz Festival',
        refundStatus: 'APPROVED',
        amount: 500,
        currency: 'ETB',
        reason: 'Event rescheduled',
        orderUrl: 'https://rally.events/orders/ORD-123',
      });

      expect(result.subject).toContain('Jazz Festival');
      expect(result.html).toContain('APPROVED');
      expect(result.html).toContain('Event rescheduled');
    });

    it('should render waitlist_available template with expiration countdown', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.WAITLIST_AVAILABLE, {
        userName: 'Elena Rostova',
        eventTitle: 'Exclusive Gala Dinner',
        ticketType: 'VIP Table',
        expiresAt: '2026-10-27T18:00:00Z',
        claimUrl: 'https://rally.events/waitlist/claim/xyz',
      });

      expect(result.subject).toContain('Exclusive Gala Dinner');
      expect(result.html).toContain('Exclusive Gala Dinner');
      expect(result.html).toContain('2026-10-27T18:00:00Z');
      expect(result.text).toContain('https://rally.events/waitlist/claim/xyz');
    });

    it('should render event_reminder template', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.EVENT_REMINDER, {
        attendeeName: 'Marcus Vance',
        eventTitle: 'Startup Pitch Night',
        eventDate: 'Tomorrow at 6:00 PM',
        eventLocation: 'Venture Hub',
        ticketUrl: 'https://rally.events/tickets/pitch-123',
      });

      expect(result.subject).toBe('Reminder: Startup Pitch Night is happening soon!');
      expect(result.html).toContain('Startup Pitch Night');
      expect(result.html).toContain('Tomorrow at 6:00 PM');
    });

    it('should render event_cancelled template', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.EVENT_CANCELLED, {
        attendeeName: 'Marcus Vance',
        eventTitle: 'Outdoor Marathon',
        cancellationReason: 'Adverse weather conditions',
        refundNotice: 'Full refund initiated to your bank account',
        supportUrl: 'https://rally.events/support',
      });

      expect(result.subject).toContain('Outdoor Marathon Has Been Cancelled');
      expect(result.html).toContain('Adverse weather conditions');
      expect(result.html).toContain('Full refund initiated');
    });

    it('should render organizer_payout template', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.ORGANIZER_PAYOUT, {
        organizerName: 'Harmonic Sounds',
        amount: 25000,
        currency: 'ETB',
        payoutReference: 'PO-20261109-XYZ',
        status: 'COMPLETED',
        bankName: 'Commercial Bank of Ethiopia',
        accountNumber: '1000123456789',
        accountName: 'Harmonic Sounds LLC',
        processedAt: '2026-11-09T12:00:00Z',
        payoutUrl: 'https://rally.events/organizer/payouts/1',
      });

      expect(result.subject).toContain('Payout Confirmation: ETB 25000.00 (Ref #PO-20261109-XYZ)');
      expect(result.html).toContain('Harmonic Sounds');
      expect(result.html).toContain('25000.00');
      expect(result.html).toContain('Commercial Bank of Ethiopia');
      expect(result.html).toContain('1000123456789');
      expect(result.text).toContain('PO-20261109-XYZ');
    });

    it('should throw an error for unregistered templates', () => {
      expect(() => renderEmail('invalid_template_name', {})).toThrow(
        "Email template 'invalid_template_name' is not registered"
      );
    });

    it('should prevent XSS attacks when user data contains HTML injection', () => {
      const result = renderEmail(NOTIFICATION_TEMPLATES.EVENT_CREATED, {
        organizerName: '<script>alert("attacker")</script>',
        eventTitle: '<b onmouseover=evil()>Dangerous Concert</b>',
        eventDate: 'Today',
        eventLocation: '<iframe src="malicious.site"></iframe>',
        manageUrl: 'https://rally.events/organizer/1',
      });

      expect(result.html).not.toContain('<script>');
      expect(result.html).toContain('&lt;script&gt;alert(&quot;attacker&quot;)&lt;/script&gt;');
      expect(result.html).toContain('&lt;b onmouseover=evil()&gt;Dangerous Concert&lt;/b&gt;');
      expect(result.html).toContain('&lt;iframe src=&quot;malicious.site&quot;&gt;&lt;/iframe&gt;');
    });
  });
});
