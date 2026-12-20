export {
  createBirdEmulator,
  createBirdEmulatorFetch,
  type BirdEmulator,
  type CapturedBirdEmail,
} from './emulator.ts';
export {
  createBirdClient,
  createBirdMailer,
  createConsoleMailer,
  createMailer,
  createNoopMailer,
  createResendMailer,
  type CreateBirdClientOptions,
  type CreateBirdMailerOptions,
  type CreateConsoleMailerOptions,
  type CreateMailerOptions,
  type CreateResendMailerOptions,
  type EmailMessage,
  type EmailProvider,
  type Mailer,
  type SendEmailResult,
} from './mailer.ts';
export {
  syncBirdTemplates,
  type SyncBirdTemplatesOptions,
  type SyncedBirdTemplateResult,
} from './sync-templates.ts';
export {
  EMAIL_TEMPLATES,
  type BirdTemplateDefinition,
  type BirdTemplateLanguagePayload,
  type EmailTemplateSlug,
  type LowStockAlertTemplateParameters,
  type OrderReceiptTemplateItem,
  type OrderReceiptTemplateParameters,
  type PasswordResetTemplateParameters,
  type TemplateEmailMessage,
  type WelcomeTemplateParameters,
} from './template-catalog.ts';
