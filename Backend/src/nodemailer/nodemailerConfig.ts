import nodemailer, { Transporter } from 'nodemailer';

const EMAIL_USER = process.env.EMAIL!;
const EMAIL_PASS = process.env.EMAIL_PASS!;

const transporter: Transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: EMAIL_USER,
    pass: EMAIL_PASS,
  },
});

export default transporter;