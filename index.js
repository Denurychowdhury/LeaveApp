const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');
const multer = require('multer');
const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(express.json());
app.use(cors({
  origin: ['https://your-frontend-name.vercel.app', 'http://localhost:3000'],
  methods: ['GET', 'POST'],
  credentials: true
}));

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/** * ROUTE 1: AI Generation
 */

app.get('/', (req, res) => {
  res.send('Leave App Backend is Running');
});

app.post('/generate-draft', async (req, res) => {
  try {
    const { details } = req.body;
    // Using the preview model ID as verified in your AI Studio
    const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });

    const prompt = `Write a professional formal email body based on: "${details}". 
    Return only the email body in HTML format. Do not include a subject line.`;

    const result = await model.generateContent(prompt);
    res.status(200).send({ draft: result.response.text() });
  } catch (error) {
    console.error("AI Error:", error);
    res.status(500).send("AI Error: " + error.message);
  }
});

/**
 * ROUTE 2: Dynamic Email Dispatch
 */
app.post('/send-email-dynamic', upload.single('file'), async (req, res) => {
  try {
    const { to, cc, subject, message, userEmail, userToken } = req.body;
    const file = req.file;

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
      cc, 
      subject,
      html: message,
      attachments: file ? [{ filename: file.originalname, content: file.buffer }] : [],
    };

    await transporter.sendMail(mailOptions);
    res.status(200).send("Email sent successfully from your account!");
  } catch (error) {
    console.error("Dispatch Error:", error);
    res.status(500).send("Send Failed: " + error.message);
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Backend live on port ${PORT}`));