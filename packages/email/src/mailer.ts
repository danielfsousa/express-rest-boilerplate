import { BirdClient } from '@messagebird/sdk';
import type { BirdClientOptions } from '@messagebird/sdk';
import type { TemplateEmailMessage } from './template-catalog.ts';

export type EmailProvider = 'console' | 'resend' | 'bird' | 'noop';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendEmailResult {
  messageId: string;
}

export interface Mailer {
  send(message: EmailMessage): Promise<SendEmailResult>;
  sendTemplate(message: TemplateEmailMessage): Promise<SendEmailResult>;
}

export interface CreateMailerOptions {
  provider: EmailProvider;
  fromEmail: string;
  apiKey?: string | undefined;
  apiBaseUrl?: string | undefined;
  fetchImpl?: typeof fetch | undefined;
  maxRetries?: number | undefined;
  onLog?: ((entry: string) => void) | undefined;
}

/** Factory selecting Console, Resend, Bird, or Noop email adapter. */
export function createMailer(options: CreateMailerOptions): Mailer {
  switch (options.provider) {
    case 'console':
      return createConsoleMailer({ fromEmail: options.fromEmail, onLog: options.onLog });
    case 'resend':
      if (!options.apiKey) {
        throw new Error('RESEND_API_KEY is required when EMAIL_PROVIDER=resend');
      }
      return createResendMailer({
        apiKey: options.apiKey,
        fromEmail: options.fromEmail,
        fetchImpl: options.fetchImpl,
      });
    case 'bird':
      if (!options.apiKey) {
        throw new Error('BIRD_API_KEY is required when EMAIL_PROVIDER=bird');
      }
      return createBirdMailer({
        apiBaseUrl: options.apiBaseUrl,
        apiKey: options.apiKey,
        fromEmail: options.fromEmail,
        fetchImpl: options.fetchImpl,
        maxRetries: options.maxRetries,
      });
    case 'noop':
      return createNoopMailer();
  }
}

export interface CreateConsoleMailerOptions {
  fromEmail?: string | undefined;
  onLog?: ((entry: string) => void) | undefined;
}

/** Zero-config local dev mailer that prints outbound emails to stdout. */
export function createConsoleMailer(options: CreateConsoleMailerOptions = {}): Mailer {
  const from = options.fromEmail ?? 'noreply@blueprint.local';
  const log =
    options.onLog ??
    ((entry: string) => {
      process.stdout.write(`${entry}\n`);
    });

  return {
    send(message) {
      const messageId = `console_${crypto.randomUUID().slice(0, 8)}`;
      log(
        `[email:console] id=${messageId} from=${from} to=${message.to} subject=${JSON.stringify(message.subject)}\n${message.text}`,
      );
      return Promise.resolve({ messageId });
    },
    sendTemplate(message) {
      const messageId = `console_${crypto.randomUUID().slice(0, 8)}`;
      log(
        `[email:console] id=${messageId} from=${from} to=${message.to} template=${message.slug} lang=${message.language} params=${JSON.stringify(message.parameters)}`,
      );
      return Promise.resolve({ messageId });
    },
  };
}

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface CreateResendMailerOptions {
  apiKey: string;
  fromEmail: string;
  apiBaseUrl?: string | undefined;
  fetchImpl?: FetchLike | undefined;
}

/** Lightweight fetch-based Resend transactional email adapter. */
export function createResendMailer({
  apiKey,
  fromEmail,
  apiBaseUrl = 'https://api.resend.com',
  fetchImpl = fetch,
}: CreateResendMailerOptions): Mailer {
  const endpoint = `${apiBaseUrl.replace(/\/+$/, '')}/emails`;

  async function postEmail(payload: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<SendEmailResult> {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Resend API error (${String(response.status)}): ${detail}`);
    }

    const raw: unknown = await response.json();
    const id =
      typeof raw === 'object' && raw !== null && 'id' in raw && typeof raw.id === 'string'
        ? raw.id
        : `resend_${crypto.randomUUID()}`;
    return { messageId: id };
  }

  return {
    send(message) {
      return postEmail(message);
    },
    sendTemplate(message) {
      const paramSummary = Object.entries(message.parameters)
        .map(([key, value]) => `${key}: ${String(value)}`)
        .join('\n');
      return postEmail({
        to: message.to,
        subject: `[${message.slug}] Notification`,
        html: `<pre>${paramSummary}</pre>`,
        text: paramSummary,
      });
    },
  };
}

export interface CreateBirdClientOptions {
  apiKey: string;
  apiBaseUrl?: string | undefined;
  fetchImpl?: typeof fetch | undefined;
  maxRetries?: number | undefined;
}

export function createBirdClient({
  apiKey,
  apiBaseUrl,
  fetchImpl,
  maxRetries,
}: CreateBirdClientOptions): BirdClient {
  const options: BirdClientOptions = { apiKey };
  if (apiBaseUrl && apiBaseUrl.trim().length > 0) {
    options.baseUrl = apiBaseUrl.replace(/\/+$/, '');
  }
  if (fetchImpl) {
    options.fetch = fetchImpl;
  }
  if (typeof maxRetries === 'number') {
    options.maxRetries = maxRetries;
  }
  return new BirdClient(options);
}

export interface CreateBirdMailerOptions {
  apiBaseUrl?: string | undefined;
  apiKey: string;
  fromEmail: string;
  fetchImpl?: typeof fetch | undefined;
  maxRetries?: number | undefined;
}

export function createBirdMailer({
  apiBaseUrl,
  apiKey,
  fromEmail,
  fetchImpl,
  maxRetries,
}: CreateBirdMailerOptions): Mailer {
  const client = createBirdClient({
    apiKey,
    apiBaseUrl,
    fetchImpl,
    maxRetries,
  });

  return {
    async send(message) {
      const response = await client.email.send({
        from: fromEmail,
        to: [message.to],
        category: 'transactional',
        subject: message.subject,
        html: message.html,
        text: message.text,
      });
      return { messageId: response.id };
    },

    async sendTemplate(message) {
      const response = await client.email.send({
        from: fromEmail,
        to: [message.to],
        category: 'transactional',
        template: {
          slug: message.slug,
          language: message.language,
          parameters: { ...message.parameters },
        },
      });
      return { messageId: response.id };
    },
  };
}

export function createNoopMailer(): Mailer {
  return {
    send() {
      return Promise.resolve({ messageId: 'noop' });
    },
    sendTemplate() {
      return Promise.resolve({ messageId: 'noop' });
    },
  };
}
