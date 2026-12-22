const { transporter } = require('../config/mailer');
const { OTP_EXPIRY_MINUTES } = require('../config/constants');

async function send({ to, subject, text, html }) {
  if (!process.env.SMTP_HOST) {
    console.log(`\n[DEV MAIL] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }

  await transporter.sendMail({
    from: process.env.FROM_EMAIL,
    to,
    subject,
    text,
    html,
  });
}

async function sendVerificationEmail(email, code) {
  const text = `Your DevTrack verification code is ${code}. It expires in ${OTP_EXPIRY_MINUTES} minutes.`;
  const html = `<p>Your DevTrack verification code is:</p><h2 style="letter-spacing:4px">${code}</h2><p>It expires in ${OTP_EXPIRY_MINUTES} minutes.</p>`;
  await send({ to: email, subject: 'Verify your DevTrack account', text, html });
}

async function sendInviteEmail(email, workspaceName, link) {
  const text = `You have been invited to join "${workspaceName}" on DevTrack. Accept here: ${link}`;
  const html = `<p>You have been invited to join <strong>${workspaceName}</strong> on DevTrack.</p><p><a href="${link}">Accept the invite</a></p>`;
  await send({ to: email, subject: `Invitation to ${workspaceName} on DevTrack`, text, html });
}

module.exports = { sendVerificationEmail, sendInviteEmail };
