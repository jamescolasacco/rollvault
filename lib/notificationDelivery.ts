const APP_NAME = process.env.APP_NAME || "RollVault";

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM;
const EMAIL_REPLY_TO = process.env.EMAIL_REPLY_TO;

class DeliveryError extends Error {
  constructor(message: string, readonly retryable = false) {
    super(message);
    this.name = "DeliveryError";
  }
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry<T>(task: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await task();
    } catch (error) {
      if (error instanceof DeliveryError && !error.retryable) throw error;
      lastError = error;
      if (i < attempts - 1) {
        await sleep(150 * (i + 1));
      }
    }
  }
  throw lastError;
}

async function sendEmail({
  to,
  subject,
  text,
  html,
}: {
  to: string;
  subject: string;
  text: string;
  html: string;
}) {
  if (!RESEND_API_KEY || !EMAIL_FROM) {
    throw new DeliveryError("Email provider is not configured.");
  }

  // A timeout can occur after acceptance. Reuse one key across delivery retries.
  const idempotencyKey = crypto.randomUUID();
  await withRetry(async () => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(6000),
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [to],
        subject,
        html,
        text,
        ...(EMAIL_REPLY_TO ? { reply_to: EMAIL_REPLY_TO } : {}),
      }),
    });

    if (!response.ok) {
      throw new DeliveryError(
        `Resend API error: ${response.status}`,
        response.status === 429 || response.status >= 500
      );
    }
  });
}

export async function sendEmailVerificationCode({
  toEmail,
  code,
}: {
  toEmail: string;
  code: string;
}) {
  const subject = `${APP_NAME} email verification code`;
  const text = `Your ${APP_NAME} verification code is ${code}. It expires in 15 minutes.`;
  const html = `<p>Your <strong>${APP_NAME}</strong> verification code is:</p><p style="font-size:24px;letter-spacing:3px;"><strong>${code}</strong></p><p>This code expires in 15 minutes.</p>`;

  await sendEmail({ to: toEmail, subject, text, html });
}

export async function sendPasswordResetEmail({
  toEmail,
  resetLink,
}: {
  toEmail: string;
  resetLink: string;
}) {
  const subject = `${APP_NAME} password reset`;
  const text = `Reset your ${APP_NAME} password using the link below. It expires in 30 minutes.\n\n${resetLink}`;
  const html = `<p>Reset your <strong>${APP_NAME}</strong> password:</p><p><a href="${resetLink}">${resetLink}</a></p><p>This link expires in 30 minutes.</p>`;

  await sendEmail({ to: toEmail, subject, text, html });
}

export async function sendEmailChangeConfirmationEmail({
  toEmail,
  confirmationLink,
}: {
  toEmail: string;
  confirmationLink: string;
}) {
  const subject = `${APP_NAME} confirm your new email address`;
  const text = `Confirm your new ${APP_NAME} email address using the link below. It expires in 60 minutes.\n\n${confirmationLink}`;
  const html = `<p>Confirm your new <strong>${APP_NAME}</strong> email address:</p><p><a href="${confirmationLink}">${confirmationLink}</a></p><p>This link expires in 60 minutes.</p>`;

  await sendEmail({ to: toEmail, subject, text, html });
}

export async function sendEmailChangeNotice({
  toEmail,
  requestedEmail,
}: {
  toEmail: string;
  requestedEmail: string;
}) {
  const subject = `${APP_NAME} email change requested`;
  const text = `An email change to ${requestedEmail} was requested for your ${APP_NAME} account. If this was not you, reset your password immediately.`;
  const html = `<p>An email change to <strong>${requestedEmail}</strong> was requested for your <strong>${APP_NAME}</strong> account.</p><p>If this wasn't you, reset your password immediately.</p>`;

  await sendEmail({ to: toEmail, subject, text, html });
}
