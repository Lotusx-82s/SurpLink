const nodemailer = require('nodemailer');

/**
 * Checks if a config value is empty or a placeholder / dummy value
 */
const isPlaceholder = (val) => {
  if (!val || typeof val !== 'string') return true;
  const lower = val.toLowerCase().trim();
  return (
    lower.includes('example.com') ||
    lower.includes('your_email') ||
    lower.includes('your_password') ||
    lower.includes('your_api_key') ||
    lower === 'smtp.example.com' ||
    lower === 'your_email@example.com' ||
    lower === 'your_email_password'
  );
};

/**
 * Evaluates whether a production-ready transactional email provider is configured.
 */
const getEmailConfigurationStatus = () => {
  const host = process.env.EMAIL_HOST?.trim();
  const service = process.env.EMAIL_SERVICE?.trim();
  const user = process.env.EMAIL_USER?.trim();
  const pass = (process.env.EMAIL_PASSWORD || process.env.EMAIL_PASS || '').trim();

  const missing = [];
  if (!host && !service) {
    missing.push('EMAIL_HOST');
  } else if (host && isPlaceholder(host)) {
    missing.push('EMAIL_HOST (placeholder detected)');
  }

  if (!user) {
    missing.push('EMAIL_USER');
  } else if (isPlaceholder(user)) {
    missing.push('EMAIL_USER (placeholder detected)');
  }

  if (!pass) {
    missing.push('EMAIL_PASSWORD');
  } else if (isPlaceholder(pass)) {
    missing.push('EMAIL_PASSWORD (placeholder detected)');
  }

  return {
    isConfigured: missing.length === 0,
    missing,
    provider: service ? service : host || 'none',
  };
};

const isEmailConfigured = () => {
  return getEmailConfigurationStatus().isConfigured;
};

// Cached transporter singleton
let cachedTransporter = null;

const createTransporter = () => {
  const status = getEmailConfigurationStatus();
  if (!status.isConfigured) {
    return null;
  }

  const port = parseInt(process.env.EMAIL_PORT, 10) || 587;
  const isSecure = process.env.EMAIL_SECURE === 'true' || port === 465;
  const pass = (process.env.EMAIL_PASSWORD || process.env.EMAIL_PASS || '').trim();
  const user = (process.env.EMAIL_USER || '').trim();

  const transportOptions = {
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    connectionTimeout: 10000, // 10s
    greetingTimeout: 10000,   // 10s
    socketTimeout: 15000,     // 15s
    auth: {
      user,
      pass,
    },
  };

  if (process.env.EMAIL_HOST) {
    transportOptions.host = process.env.EMAIL_HOST.trim();
    transportOptions.port = port;
    transportOptions.secure = isSecure;
    if (!isSecure) {
      transportOptions.requireTLS = true;
    }
  } else if (process.env.EMAIL_SERVICE) {
    transportOptions.service = process.env.EMAIL_SERVICE.trim();
  }

  return nodemailer.createTransport(transportOptions);
};

const getTransporter = () => {
  if (!cachedTransporter) {
    cachedTransporter = createTransporter();
  }
  return cachedTransporter;
};

const resetTransporter = () => {
  if (cachedTransporter && typeof cachedTransporter.close === 'function') {
    try {
      cachedTransporter.close();
    } catch (_) {}
  }
  cachedTransporter = null;
};

const verifyTransporterConnection = async () => {
  const transporter = getTransporter();
  if (!transporter) {
    const status = getEmailConfigurationStatus();
    throw new Error(`Email provider is not configured. Missing: ${status.missing.join(', ')}`);
  }
  return transporter.verify();
};

/**
 * Generates the clean, professional FOODLINK verification email template
 */
const generateEmailTemplates = (otpCode) => {
  const textContent = `
FOODLINK - Surplus Food Redistribution Network
==================================================

Hello,

Thank you for registering with FOODLINK. Please use the 6-digit verification code below to confirm your email address and continue with registration:

VERIFICATION CODE: ${otpCode}

• This verification code is valid for 10 minutes.
• This code can only be used once.

SECURITY NOTICE:
FOODLINK administrators and staff will NEVER contact you asking for your verification code. 
Never share or forward this code to anyone.
If you did not request this email, please ignore this message.

--------------------------------------------------
FOODLINK Platform | Connecting Surplus Food to Communities in Need
  `.trim();

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your FOODLINK Verification Code</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F8FAFC; padding: 36px 16px;">
    <tr>
      <td align="center">
        <!-- Main Container -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 540px; background-color: #FFFFFF; border-radius: 12px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
          
          <!-- Top Accent Bar -->
          <tr>
            <td style="height: 5px; background: linear-gradient(90deg, #059669, #10B981, #34D399);"></td>
          </tr>

          <!-- Header Section -->
          <tr>
            <td style="padding: 28px 32px 20px 32px; border-bottom: 1px solid #F1F5F9;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td>
                    <h1 style="margin: 0; font-size: 22px; font-weight: 800; color: #065F46; letter-spacing: -0.5px; display: inline-block;">
                      FOODLINK
                    </h1>
                    <span style="display: block; font-size: 12px; color: #64748B; font-weight: 500; margin-top: 3px;">
                      Surplus Food Redistribution Network
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 28px 32px;">
              <h2 style="margin: 0 0 12px 0; font-size: 18px; font-weight: 700; color: #0F172A;">
                Verify Your Email Address
              </h2>
              <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #475569;">
                Thank you for joining <strong>FOODLINK</strong>. To complete your account registration, please enter the one-time verification code below:
              </p>

              <!-- OTP Code Display Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 24px 0;">
                <tr>
                  <td align="center" style="background-color: #F0FDF4; border: 1.5px solid #86EFAC; border-radius: 10px; padding: 22px 16px;">
                    <span style="display: block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #059669; margin-bottom: 6px;">
                      One-Time Verification Code
                    </span>
                    <span style="display: inline-block; font-family: 'SF Mono', Consolas, 'Liberation Mono', Menlo, Courier, monospace; font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #065F46;">
                      ${otpCode}
                    </span>
                    <span style="display: block; font-size: 12px; color: #166534; font-weight: 600; margin-top: 8px;">
                      &#x23F1; Valid for 10 minutes &bull; Single-use only
                    </span>
                  </td>
                </tr>
              </table>

              <!-- Security Notice -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F8FAFC; border-radius: 8px; border: 1px solid #E2E8F0; padding: 14px 16px; margin-top: 24px;">
                <tr>
                  <td>
                    <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #475569;">
                      <strong style="color: #334155;">&#x1F512; Security Notice:</strong>
                      FOODLINK staff will never ask you for this verification code. Never share this code with anyone. If you did not request this email, please disregard it.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer Section -->
          <tr>
            <td style="padding: 20px 32px 28px 32px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 11px; line-height: 1.5; color: #94A3B8;">
                This is an automated transactional message from FOODLINK. Please do not reply directly to this email.
              </p>
              <p style="margin: 0; font-size: 11px; color: #94A3B8;">
                &copy; ${new Date().getFullYear()} FOODLINK &bull; Zero Hunger, Zero Food Waste
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  return { textContent, htmlContent };
};

/**
 * Sends a real transactional OTP verification email via SMTP
 */
const sendOtpEmail = async (toEmail, otpCode) => {
  const status = getEmailConfigurationStatus();
  if (!status.isConfigured) {
    const error = new Error(`Email provider is not configured. Missing: ${status.missing.join(', ')}`);
    error.code = 'EMAIL_SERVICE_NOT_CONFIGURED';
    error.missing = status.missing;
    throw error;
  }

  const transporter = getTransporter();
  if (!transporter) {
    const error = new Error('Failed to initialize email transporter.');
    error.code = 'EMAIL_TRANSPORTER_INIT_FAILED';
    throw error;
  }

  const { textContent, htmlContent } = generateEmailTemplates(otpCode);

  const fromAddress = process.env.EMAIL_FROM
    ? process.env.EMAIL_FROM.trim()
    : `"FOODLINK Verification" <${process.env.EMAIL_USER.trim()}>`;

  const mailOptions = {
    from: fromAddress,
    to: toEmail.trim(),
    subject: `Your FOODLINK Verification Code: ${otpCode}`,
    text: textContent,
    html: htmlContent,
    headers: {
      'X-Priority': '1',
      'X-MSMail-Priority': 'High',
      'Importance': 'high',
    },
  };

  // Resilient sending with retry on transient network errors
  let lastErr = null;
  const maxRetries = 1;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const info = await transporter.sendMail(mailOptions);
      return {
        success: true,
        messageId: info.messageId,
      };
    } catch (err) {
      lastErr = err;
      const isTransient =
        err.code === 'ETIMEDOUT' ||
        err.code === 'ECONNRESET' ||
        err.code === 'ESOCKETTIMEDOUT' ||
        err.code === 'EAI_AGAIN' ||
        err.responseCode === 421 ||
        err.responseCode === 450 ||
        err.responseCode === 451;

      if (isTransient && attempt < maxRetries) {
        console.warn(`[EMAIL WARNING] Transient send error on attempt ${attempt + 1}: ${err.message}. Retrying in 1s...`);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        continue;
      }
      break;
    }
  }

  throw lastErr;
};

module.exports = {
  sendOtpEmail,
  isEmailConfigured,
  getEmailConfigurationStatus,
  verifyTransporterConnection,
  resetTransporter,
};
