const { OTP_EXPIRY_MINUTES } = require('../config/constants');

// Brevo's HTTPS API, because Render's free tier blocks SMTP ports
async function sendWithBrevo({ to, subject, text, html }) {
  const from = process.env.FROM_EMAIL || '';
  const match = /^(.*)<(.+)>$/.exec(from);
  const sender = match
    ? { name: match[1].trim(), email: match[2].trim() }
    : { name: 'DevTrack', email: from };

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': process.env.BREVO_API_KEY,
      'Content-Type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender,
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Brevo error ${res.status}: ${await res.text()}`);
}

async function send({ to, subject, text, html }) {
  if (process.env.BREVO_API_KEY) {
    await sendWithBrevo({ to, subject, text, html });
    return;
  }
  // No key: print the email while developing, but never log codes on the live server
  if (process.env.NODE_ENV === 'production') throw new Error('BREVO_API_KEY is missing');
  console.log(`[DEV MAIL] To: ${to}\nSubject: ${subject}\n${text}\n`);
}

async function sendVerificationEmail(email, code) {
  const text = `Your DevTrack verification code is ${code}. It expires in ${OTP_EXPIRY_MINUTES} minutes.`;
  const html = `<p>Your DevTrack verification code is:</p><h2 style="letter-spacing:4px">${code}</h2><p>It expires in ${OTP_EXPIRY_MINUTES} minutes.</p>`;
  await send({ to: email, subject: 'Verify your DevTrack account', text, html });
}

async function sendPasswordResetEmail(email, code) {
  const text = `Your DevTrack password reset code is ${code}. It expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not ask for this, ignore this email.`;
  const html = `<p>Your DevTrack password reset code is:</p><h2 style="letter-spacing:4px">${code}</h2><p>It expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not ask for this, ignore this email.</p>`;
  await send({ to: email, subject: 'Reset your DevTrack password', text, html });
}

module.exports = { sendVerificationEmail, sendPasswordResetEmail };
