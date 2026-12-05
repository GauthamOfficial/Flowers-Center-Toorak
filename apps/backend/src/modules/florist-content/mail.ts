export type MailMessage = { to: string; subject: string; text: string }

export const mailConfigured = (env: NodeJS.ProcessEnv = process.env) => env.FLORIST_MAIL_ENABLED === "true" &&
  Boolean(env.RESEND_API_KEY && env.FLORIST_MAIL_FROM)

/**
 * Sends one email through Resend. The idempotency key stops a retried request
 * from sending the same message twice. Returns null when the request failed in
 * transport, so the caller cannot know whether the message was sent.
 */
export async function sendMail(message: MailMessage, idempotencyKey: string, env: NodeJS.ProcessEnv = process.env) {
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      "content-type": "application/json",
      "idempotency-key": idempotencyKey,
    },
    body: JSON.stringify({
      from: env.FLORIST_MAIL_FROM, to: [message.to],
      subject: message.subject, text: message.text,
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null)
}
