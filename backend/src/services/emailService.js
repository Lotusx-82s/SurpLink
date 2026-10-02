const nodemailer = require('nodemailer');

const createTransporter = () => {
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    const cleanPass = process.env.EMAIL_PASS.replace(/\s+/g, '');
    if (process.env.EMAIL_HOST) {
      return nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: parseInt(process.env.EMAIL_PORT, 10) || 587,
        secure: parseInt(process.env.EMAIL_PORT, 10) === 465,
        auth: {
          user: process.env.EMAIL_USER.trim(),
          pass: cleanPass,
        },
        connectionTimeout: 4000,
        greetingTimeout: 4000,
        socketTimeout: 4000,
      });
    }

    // Default to Gmail service if host not explicitly provided
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER.trim(),
        pass: cleanPass,
      },
      connectionTimeout: 4000,
      greetingTimeout: 4000,
      socketTimeout: 4000,
    });
  }
  return null;
};

const sendOtpEmail = async (toEmail, otpCode) => {
  const transporter = createTransporter();
  if (!transporter) {
    console.warn('[EMAIL NOTICE] No email credentials configured. Email dispatch skipped.');
    return { skipped: true };
  }

  const mailOptions = {
    from: `"FoodLink" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: 'Your FoodLink Verification Code',
    text: `Your FoodLink verification code is: ${otpCode}. It will expire in 10 minutes. If you did not request this, please ignore this email.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 8px; background-color: #FFFFFF;">
        <div style="margin-bottom: 20px;">
          <h2 style="color: #047857; margin: 0 0 6px 0; font-size: 20px; font-weight: 700;">FoodLink Verification</h2>
          <p style="color: #475569; font-size: 14px; margin: 0; line-height: 1.5;">Please use the one-time verification code below to verify your email address:</p>
        </div>
        <div style="background-color: #ECFDF5; border: 1px solid #A7F3D0; padding: 18px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #047857; border-radius: 6px; margin: 24px 0;">
          ${otpCode}
        </div>
        <p style="color: #64748B; font-size: 13px; line-height: 1.5; margin: 0 0 16px 0;">
          This code is valid for <strong>10 minutes</strong> and can only be used once. For security reasons, do not share this code with anyone.
        </p>
        <hr style="border: 0; border-top: 1px solid #E2E8F0; margin: 20px 0;" />
        <p style="color: #94A3B8; font-size: 11px; margin: 0; line-height: 1.4;">
          FoodLink &mdash; A platform that connects surplus-food donors with recipient organizations that can utilize the food.
        </p>
      </div>
    `,
  };

  const info = await transporter.sendMail(mailOptions);
  return { success: true, messageId: info.messageId };
};

module.exports = { sendOtpEmail };
