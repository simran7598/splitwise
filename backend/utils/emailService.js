const nodemailer = require('nodemailer');
const logger = require('./logger');

let transporter;

const getTransporter = () => {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
};

const sendEmail = async ({ to, subject, html }) => {
  try {
    const info = await getTransporter().sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html,
    });
    logger.info(`Email sent to ${to} | messageId: ${info.messageId}`);
    return info;
  } catch (error) {
    logger.error(`Failed to send email to ${to}: ${error.message}`);
    throw error;
  }
};

const baseTemplate = (title, bodyHtml) => `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px; background:#f7f8fa;">
    <div style="background:#ffffff; border-radius: 12px; padding: 32px; box-shadow: 0 1px 4px rgba(0,0,0,0.08);">
      <h2 style="color:#1a73e8; margin-bottom: 8px;">SplitWise++ Enterprise</h2>
      <h3 style="color:#111827;">${title}</h3>
      ${bodyHtml}
      <p style="margin-top:32px; font-size:12px; color:#9ca3af;">If you did not request this, you can safely ignore this email.</p>
    </div>
  </div>
`;

const sendOtpEmail = async (to, otp, name = '') => {
  const html = baseTemplate(
    'Verify your email address',
    `<p>Hi ${name || ''},</p>
     <p>Your One-Time Password (OTP) for email verification is:</p>
     <p style="font-size: 32px; font-weight: 700; letter-spacing: 6px; color:#111827;">${otp}</p>
     <p>This code will expire in 10 minutes.</p>`
  );
  return sendEmail({ to, subject: 'Verify your email - SplitWise++ Enterprise', html });
};

const sendResetPasswordEmail = async (to, resetUrl, name = '') => {
  const html = baseTemplate(
    'Reset your password',
    `<p>Hi ${name || ''},</p>
     <p>We received a request to reset your password. Click the button below to proceed. This link expires in 15 minutes.</p>
     <a href="${resetUrl}" style="display:inline-block; margin-top:16px; padding:12px 24px; background:#1a73e8; color:#fff; text-decoration:none; border-radius:8px;">Reset Password</a>
     <p style="margin-top:16px; word-break:break-all; font-size:12px; color:#6b7280;">${resetUrl}</p>`
  );
  return sendEmail({ to, subject: 'Reset your password - SplitWise++ Enterprise', html });
};

const sendWelcomeEmail = async (to, name = '') => {
  const html = baseTemplate(
    'Welcome to SplitWise++ Enterprise 🎉',
    `<p>Hi ${name || ''},</p>
     <p>Your email has been verified successfully. You're all set to start splitting expenses, managing group wallets, and tracking your spending smartly.</p>`
  );
  return sendEmail({ to, subject: 'Welcome to SplitWise++ Enterprise', html });
};

module.exports = {
  sendEmail,
  sendOtpEmail,
  sendResetPasswordEmail,
  sendWelcomeEmail,
};
