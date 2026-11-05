import { env } from '../config/env.js';
import { verifySmtpConnection, sendMail } from '../integrations/smtp/client.js';

async function main() {
  console.log('--- Google SMTP Diagnostic Tool ---');
  console.log(`Host:    ${env.EMAIL_HOST}`);
  console.log(`Port:    ${env.EMAIL_PORT} (secure: ${env.EMAIL_SECURE})`);
  console.log(`User:    ${env.EMAIL_USER || '(NOT SET)'}`);
  console.log(`Pass:    ${env.EMAIL_PASS ? '******** (configured)' : '(EMPTY - NOT SET)'}`);
  console.log(`From:    ${env.EMAIL_FROM}`);

  if (!env.EMAIL_USER || !env.EMAIL_PASS) {
    console.error('\n❌ ERROR: EMAIL_USER or EMAIL_PASS is missing in backend/.env.');
    console.error('Please generate a 16-character Google App Password (Google Account -> Security -> 2-Step Verification -> App Passwords) and set EMAIL_PASS in backend/.env.');
    process.exit(1);
  }

  console.log('\n[1/2] Testing SMTP handshake with Google servers...');
  try {
    await verifySmtpConnection();
    console.log('✅ SMTP connection and authentication succeeded!');
  } catch (error) {
    console.error('❌ SMTP connection failed:', error.message);
    process.exit(1);
  }

  console.log('\n[2/2] Sending test email...');
  const recipient = env.ADMIN_NOTIFICATION_EMAIL || env.EMAIL_USER;
  try {
    const result = await sendMail({
      to: recipient,
      subject: 'Rally Google SMTP Test',
      html: '<h1>Google SMTP Connected</h1><p>Your Rally backend is now successfully communicating with Google SMTP.</p>',
      text: 'Google SMTP Connected: Your Rally backend is now successfully communicating with Google SMTP.',
    });
    console.log(`✅ Test email dispatched successfully! Message ID: ${result.id}`);
    console.log(`Delivered to: ${recipient}`);
  } catch (error) {
    console.error('❌ Failed to dispatch test email:', error.message);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Unhandled script error:', err);
  process.exit(1);
});

