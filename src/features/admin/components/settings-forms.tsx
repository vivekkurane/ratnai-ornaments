"use client";

import { KeyRound, UserMinus } from "lucide-react";
import type { ReactNode } from "react";
import type { AdminRole } from "@/types/database.types";
import { roleLabels } from "../navigation";
import {
  inviteAdminUser,
  removeAdminUser,
  saveBusinessSettings,
  sendPasswordLink,
  updateAdminUser,
} from "../settings/actions";
import type { AdminBusinessSettings, AdminUserRow } from "../settings/queries";
import { ROLE_DESCRIPTIONS, SOCIAL_LABELS, SOCIAL_NETWORKS } from "../settings/schemas";
import {
  ActionForm,
  Checkbox,
  Field,
  InlineAction,
  inputClass,
  SubmitButton,
  textareaClass,
} from "./form-kit";

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4 border-t pt-5 first:border-t-0 first:pt-0">
      <legend className="font-heading text-lg font-semibold text-navy">{title}</legend>
      {hint ? <p className="-mt-2 text-sm text-muted-foreground">{hint}</p> : null}
      {children}
    </fieldset>
  );
}

function TextField({
  name,
  label,
  value,
  hint,
  required,
  type = "text",
  inputMode,
  maxLength = 160,
}: {
  name: string;
  label: string;
  value: string | number | null | undefined;
  hint?: string;
  required?: boolean;
  type?: "text" | "email" | "url" | "tel";
  inputMode?: "text" | "email" | "url" | "tel" | "numeric";
  maxLength?: number;
}) {
  return (
    <Field name={name} label={label} hint={hint} required={required}>
      {(p) => (
        <input
          {...p}
          type={type}
          inputMode={inputMode}
          maxLength={maxLength}
          defaultValue={value ?? ""}
          className={inputClass}
        />
      )}
    </Field>
  );
}

export function BusinessSettingsForm({ settings }: { settings: AdminBusinessSettings }) {
  const s = settings;
  return (
    <ActionForm action={saveBusinessSettings} className="space-y-8">
      <Group title="Business">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            name="business_name"
            label="Business name"
            value={s.businessName}
            required
            maxLength={120}
          />
          <TextField
            name="years_of_experience"
            label="Years in business"
            value={s.yearsOfExperience}
            inputMode="numeric"
            maxLength={3}
            hint="For your records. The “20+ years” wording on the website is edited under Website → Page content."
          />
          <TextField
            name="gstin"
            label="GSTIN"
            value={s.gstin}
            maxLength={20}
            hint="Shown in the website footer when set."
          />
        </div>
      </Group>

      <Group
        title="Contact"
        hint="Every channel left empty is hidden on the website. Mobile numbers can be typed as 98xxxxxxxx; include +91 and the STD code for landlines."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            name="phone_primary"
            label="Phone"
            value={s.phonePrimary}
            type="tel"
            inputMode="tel"
            maxLength={20}
          />
          <TextField
            name="phone_secondary"
            label="Second phone"
            value={s.phoneSecondary}
            type="tel"
            inputMode="tel"
            maxLength={20}
          />
          <TextField
            name="whatsapp_number"
            label="WhatsApp number"
            value={s.whatsappNumber}
            type="tel"
            inputMode="tel"
            maxLength={20}
            hint="Used for every WhatsApp button."
          />
          <TextField
            name="email_general"
            label="Email"
            value={s.emailGeneral}
            type="email"
            inputMode="email"
            maxLength={254}
          />
          <TextField
            name="email_wholesale"
            label="Wholesale email"
            value={s.emailWholesale}
            type="email"
            inputMode="email"
            maxLength={254}
            hint="Optional; for business enquiries."
          />
        </div>
      </Group>

      <Group
        title="Address"
        hint="Shown in the footer and on the Contact page. Empty = the general “Hupari, Kolhapur” line."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="address_line1" label="Address line 1" value={s.addressLine1} />
          <TextField name="address_line2" label="Address line 2" value={s.addressLine2} />
          <TextField
            name="village_city"
            label="Village / city"
            value={s.villageCity}
            maxLength={80}
          />
          <TextField name="taluka" label="Taluka" value={s.taluka} maxLength={80} />
          <TextField name="district" label="District" value={s.district} maxLength={80} />
          <TextField name="state" label="State" value={s.state} maxLength={80} />
          <TextField
            name="postal_code"
            label="PIN code"
            value={s.postalCode}
            inputMode="numeric"
            maxLength={7}
          />
          <TextField
            name="map_url"
            label="Map link"
            value={s.mapUrl}
            type="url"
            inputMode="url"
            maxLength={500}
            hint="Google Maps “Share → Copy link”."
          />
        </div>
      </Group>

      <Group
        title="Business hours"
        hint="One line per language, e.g. “Mon–Sat, 10 am – 7 pm”. Empty languages show the English text."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            name="business_hours.en"
            label="English"
            value={s.businessHours.en}
            maxLength={200}
          />
          <TextField
            name="business_hours.mr"
            label="Marathi"
            value={s.businessHours.mr}
            maxLength={200}
          />
          <TextField
            name="business_hours.hi"
            label="Hindi"
            value={s.businessHours.hi}
            maxLength={200}
          />
        </div>
      </Group>

      <Group title="Social media" hint="Full https:// links. Shown as icons in the footer.">
        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIAL_NETWORKS.map((n) => (
            <TextField
              key={n}
              name={`social.${n}`}
              label={SOCIAL_LABELS[n]}
              value={s.social[n]}
              type="url"
              inputMode="url"
              maxLength={500}
            />
          ))}
        </div>
      </Group>

      <Group title="Enquiry notifications">
        <Field
          name="enquiry_notification_emails"
          label="Email new enquiries to"
          hint="Up to 10 addresses, one per line. Needs the email service from docs/08-enquiries-setup.md."
        >
          {(p) => (
            <textarea
              {...p}
              rows={3}
              defaultValue={s.notificationEmails.join("\n")}
              className={textareaClass}
            />
          )}
        </Field>
      </Group>

      <div className="flex justify-end border-t pt-5">
        <SubmitButton>Save settings</SubmitButton>
      </div>
    </ActionForm>
  );
}

function RoleSelect({ roles, value }: { roles: AdminRole[]; value?: AdminRole }) {
  return (
    <Field name="role" label="Role" required>
      {(p) => (
        <select {...p} defaultValue={value ?? ""} className={inputClass}>
          {value ? null : <option value="">— Choose —</option>}
          {roles.map((r) => (
            <option key={r} value={r}>
              {roleLabels[r]} — {ROLE_DESCRIPTIONS[r]}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function InviteForm({ roles }: { roles: AdminRole[] }) {
  return (
    <ActionForm action={inviteAdminUser} resetOnSuccess className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="full_name" label="Full name" value="" required maxLength={120} />
        <TextField
          name="email"
          label="Email"
          value=""
          type="email"
          inputMode="email"
          required
          maxLength={254}
        />
      </div>
      <RoleSelect roles={roles} />
      <div className="flex justify-end">
        <SubmitButton pendingText="Sending…">Send invitation</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function AdminUserForm({
  user,
  roles,
  isSelf,
  canRemove,
}: {
  user: AdminUserRow;
  roles: AdminRole[];
  isSelf: boolean;
  canRemove: boolean;
}) {
  return (
    <>
      <ActionForm action={updateAdminUser} className="space-y-4">
        <input type="hidden" name="id" value={user.id} />
        <TextField
          name="full_name"
          label="Full name"
          value={user.fullName}
          required
          maxLength={120}
        />
        {isSelf ? (
          <>
            {/* Your own role and status cannot change; keep them as they are. */}
            <input type="hidden" name="role" value={user.role} />
            {user.isActive ? <input type="hidden" name="is_active" value="on" /> : null}
            <p className="text-sm text-muted-foreground">
              You cannot change your own role or switch off your own access.
            </p>
          </>
        ) : (
          <>
            <RoleSelect
              roles={roles.includes(user.role) ? roles : [user.role, ...roles]}
              value={user.role}
            />
            <Checkbox
              name="is_active"
              label="Back-office access"
              hint="Untick to suspend access to the back-office without removing the person."
              defaultChecked={user.isActive}
            />
          </>
        )}
        <div className="flex justify-end">
          <SubmitButton>Save</SubmitButton>
        </div>
      </ActionForm>
      {!isSelf && (user.isActive || canRemove) ? (
        <div className="mt-3 flex flex-wrap justify-end gap-2 border-t pt-3">
          {user.isActive ? (
            <InlineAction
              action={sendPasswordLink}
              fields={{ id: user.id }}
              label={user.invitePending ? "Resend invitation" : "Send password link"}
              icon={<KeyRound aria-hidden="true" />}
            />
          ) : null}
          {canRemove ? (
            <InlineAction
              action={removeAdminUser}
              fields={{ id: user.id }}
              label="Remove access"
              icon={<UserMinus aria-hidden="true" />}
              variant="destructive"
              confirm={`Remove ${user.fullName}'s back-office access? Their past changes stay in the history; their notes will show as by a former team member.`}
            />
          ) : null}
        </div>
      ) : null}
    </>
  );
}
