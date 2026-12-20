export {
  compileBirdEmailTemplates,
  defineTemplate,
  getRegisteredTemplates,
  renderEmail,
  type CompiledLanguageInput,
  type DefineEmailTemplateInput,
  type EmailTemplateHandle,
  type RegisteredEmailTemplate,
  type RenderedEmail,
} from './define-template.ts';
export {
  LowStockAlertEmail,
  lowStockAlertEmailTemplate,
  type LowStockAlertEmailProps,
} from './templates/low-stock-alert-email.tsx';
export {
  OrderReceiptEmail,
  orderReceiptEmailTemplate,
  type OrderReceiptEmailProps,
  type OrderReceiptItem,
} from './templates/order-receipt-email.tsx';
export {
  PasswordResetEmail,
  passwordResetEmailTemplate,
  type PasswordResetEmailProps,
} from './templates/password-reset-email.tsx';
export {
  WelcomeEmail,
  welcomeEmailTemplate,
  type WelcomeEmailProps,
} from './templates/welcome-email.tsx';
