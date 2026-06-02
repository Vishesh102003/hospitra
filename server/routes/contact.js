import _express from 'express';
const { Router } = _express;
import _ev from 'express-validator';
const { body, validationResult } = _ev;
import nodemailer from 'nodemailer';

const router = Router();

// HTML-escape user input before interpolating into the email template.
// express-validator's `.escape()` only runs in validation chains; this is the
// runtime safeguard for the email body itself (the admin opening the inbox
// would otherwise execute attacker-controlled HTML/JS).
function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const validateContact = [
  body('name').trim().notEmpty().isLength({ min: 2, max: 100 }).escape(),
  body('email').trim().isEmail().normalizeEmail(),
  body('phone').trim().optional().isLength({ min: 8, max: 20 }).escape(),
  body('organization').trim().optional().isLength({ max: 200 }).escape(),
  body('message').trim().notEmpty().isLength({ min: 10, max: 5000 }).escape(),
  body('subject').trim().optional().isLength({ max: 200 }).escape(),
];

const createTransporter = () => {
  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return null;
};

router.post('/', validateContact, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array(),
    });
  }

  const { name, email, phone, organization, message, subject } = req.body;

  try {
    const transporter = createTransporter();

    if (transporter) {
      await transporter.sendMail({
        from: `"Hospitra Website" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
        to: process.env.CONTACT_EMAIL || 'support@hospitra.com',
        replyTo: email,
        subject: `[Hospitra Contact] ${esc(subject || 'New Inquiry')} - ${esc(name)}`,
        html: `
          <div style="font-family: 'Inter', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; padding: 24px; border-radius: 12px;">
            <div style="background: linear-gradient(135deg, #0f766e, #14b8a6); padding: 24px; border-radius: 8px; margin-bottom: 24px;">
              <h1 style="color: white; margin: 0; font-size: 22px;">New Contact Form Submission</h1>
              <p style="color: #ccf0ea; margin: 8px 0 0 0;">Hospitra Website</p>
            </div>
            <div style="background: white; padding: 24px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
              <table style="width: 100%; border-collapse: collapse;">
                <tr><td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-weight: 600; color: #374151; width: 35%;">Name</td><td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; color: #1f2937;">${esc(name)}</td></tr>
                <tr><td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-weight: 600; color: #374151;">Email</td><td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; color: #1f2937;">${esc(email)}</td></tr>
                ${phone ? `<tr><td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-weight: 600; color: #374151;">Phone</td><td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; color: #1f2937;">${esc(phone)}</td></tr>` : ''}
                ${organization ? `<tr><td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-weight: 600; color: #374151;">Phone / Org</td><td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; color: #1f2937;">${esc(organization)}</td></tr>` : ''}
                ${subject ? `<tr><td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-weight: 600; color: #374151;">Subject</td><td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; color: #1f2937;">${esc(subject)}</td></tr>` : ''}
              </table>
              <div style="margin-top: 20px;">
                <p style="font-weight: 600; color: #374151; margin-bottom: 8px;">Message</p>
                <div style="background: #f8fafc; padding: 16px; border-radius: 6px; color: #1f2937; line-height: 1.6; white-space: pre-wrap;">${esc(message)}</div>
              </div>
            </div>
            <p style="color: #94a3b8; font-size: 13px; text-align: center; margin-top: 20px;">Sent from hospitra.com at ${new Date().toUTCString()}</p>
          </div>
        `,
        text: `New Contact: ${name} <${email}>${organization ? ` | ${organization}` : ''}\n\nMessage:\n${message}`,
      });
    } else if (process.env.NODE_ENV === 'production') {
      return res.status(503).json({
        success: false,
        message: 'Contact delivery is not configured. Please email support@hospitra.com directly.',
      });
    } else {
      console.log('\n📧 Hospitra Contact Form Submission:');
      console.log(`  Name: ${name}`);
      console.log(`  Email: ${email}`);
      console.log(`  Phone: ${phone || 'N/A'}`);
      console.log(`  Phone/Org: ${organization || 'N/A'}`);
      console.log(`  Subject: ${subject || 'N/A'}`);
      console.log(`  Message: ${message}\n`);
    }

    res.json({
      success: true,
      message: "Thank you! We'll be in touch within 24 hours.",
    });
  } catch (error) {
    console.error('Contact form error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send message. Please try again or email us directly.',
    });
  }
});

export default router;
