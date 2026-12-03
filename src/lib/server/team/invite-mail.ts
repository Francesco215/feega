import { sendEmail, brandInviteEmailSubject, brandInviteEmailHtml, brandInviteEmailText } from '$lib/server/email';
import { emailLocale } from '$lib/server/email-i18n';
import type { InviteMail } from '$lib/server/team/team';

const ANONYMOUS_INVITER = 'A teammate';

export function inviteMailer(input: { inviterName?: string | null; inviterEmail: string | undefined; origin: string; locale?: string | null }) {
  const locale = emailLocale(input.locale);
  const inviter = input.inviterName?.trim() || input.inviterEmail || ANONYMOUS_INVITER;

  return async (mail: InviteMail): Promise<boolean> => {
    const copy = { brandName: mail.orgName, inviter, role: mail.role, toEmail: mail.to, acceptUrl: mail.acceptUrl };
    await sendEmail({
      to: mail.to,
      subject: brandInviteEmailSubject(locale, mail.orgName, inviter),
      html: brandInviteEmailHtml(locale, copy, input.origin),
      text: brandInviteEmailText(locale, copy)
    });
    return true;
  };
}
