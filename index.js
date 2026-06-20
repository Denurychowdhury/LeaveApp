const express = require('express');
const nodemailer = require('nodemailer');
const multer = require('multer');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const cors = require('cors');
require('dotenv').config();

const app = express();
const upload = multer(); // Handles multipart/form-data for file uploads

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Health Check Route
 */
app.get('/', (req, res) => {
  res.send('Leave App Backend is Running');
});

/**
 * ROUTE 1: AI Email Generation
 * Generates an HTML email body based on user-provided details.
 */
app.post('/generate-draft', async (req, res) => {
  try {
    const { details } = req.body;

    if (!details) {
      return res.status(400).send("Missing 'details' in request body.");
    }

    // Using stable Gemini Flash model for reliable, fast text generation
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    // Enforcing raw HTML output to prevent backticks/markdown formatting issues
    const prompt = `Write a professional formal email body based on: "${details}". 
    Return ONLY the raw HTML body. Do NOT wrap it in markdown block quotes or \`\`\`html tags. Do not include a subject line.`;

    const result = await model.generateContent(prompt);
    const generatedHtml = result.response.text().trim();

    // Standardized key name: returning as 'emailBody'
    res.status(200).send({ emailBody: generatedHtml });
  } catch (error) {
    console.error("AI Error:", error);
    res.status(500).send("AI Generation Error: " + error.message);
  }
});

/**
 * ROUTE 2: Dynamic Email Dispatch
 * Sends an email using the user's OAuth2 credentials and accepts attachments.
 */
app.post('/send-email-dynamic', upload.single('file'), async (req, res) => {
  try {
    // Destructuring 'emailBody' to perfectly match the generator's output
    const { to, cc, subject, emailBody, userEmail, userToken } = req.body;
    const file = req.file;

    // Basic validation
    if (!to || !emailBody || !userEmail || !userToken) {
      return res.status(400).send("Missing required fields (to, emailBody, userEmail, or userToken).");
    }

    // Dynamically authenticate via User's OAuth2 token
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        type: 'OAuth2',
        user: userEmail,
        accessToken: userToken,
      },
    });

    const mailOptions = {
      from: userEmail,
      to,
      cc: cc || undefined, // Only include CC if provided
      subject: subject || "No Subject",
      html: emailBody, // Injecting the generated HTML here
      attachments: file ? [{ filename: file.originalname, content: file.buffer }] : [],
    };

    await transporter.sendMail(mailOptions);
    res.status(200).send("Email sent successfully from your account!");
  } catch (error) {
    console.error("Dispatch Error:", error);
    res.status(500).send("Send Failed: " + error.message);
  }
});

// Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Backend live on port ${PORT}`));