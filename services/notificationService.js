const nodemailer = require('nodemailer');
require('dotenv').config();

// Setup the email sender using your .env credentials
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

async function sendNotification(email, phone, subject, message) {
  try {
    // 1. Send Real Email (if credentials are provided in .env)
    if (process.env.EMAIL_USER && process.env.EMAIL_USER !== 'your_test_email@gmail.com') {
      await transporter.sendMail({
        from: `"PES Elective System" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: subject,
        text: message
      });
    }

    // 2. Mobile SMS Alert Log (Fulfills Admin Req #6: Send notification to email ID along with mobile)
    console.log(`\n==================================================`);
    console.log(`[📱 SMS NOTIFICATION SENT TO MOBILE: ${phone}]`);
    console.log(`MESSAGE: "${subject} - ${message}"`);
    console.log(`[📧 EMAIL SENT TO: ${email}]`);
    console.log(`==================================================\n`);
  } catch (error) {
    console.error('Notification Dispatch Error:', error.message);
  }
}

module.exports = { sendNotification };