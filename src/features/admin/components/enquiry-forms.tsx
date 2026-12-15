"use client";

import { Trash2 } from "lucide-react";
import { addEnquiryNote, deleteEnquiryNote, updateEnquiryWorkflow } from "../enquiries/actions";
import type { StaffMember } from "../enquiries/queries";
import { ENQUIRY_STATUS_LABELS, ENQUIRY_STATUSES } from "../enquiries/schemas";
import type { EnquiryStatus } from "@/types/database.types";
import {
  ActionForm,
  Field,
  InlineAction,
  inputClass,
  SubmitButton,
  textareaClass,
} from "./form-kit";

/** Status and assignment. Only these two fields of an enquiry can ever change. */
export function EnquiryWorkflowForm({
  id,
  status,
  assignedTo,
  staff,
}: {
  id: string;
  status: EnquiryStatus;
  assignedTo: string | null;
  /** Active staff who handle enquiries. */
  staff: StaffMember[];
}) {
  const current = staff.some((s) => s.id === assignedTo);
  return (
    <ActionForm action={updateEnquiryWorkflow} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <Field name="status" label="Status">
        {(p) => (
          <select {...p} defaultValue={status} className={inputClass}>
            {ENQUIRY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ENQUIRY_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field name="assigned_to" label="Assigned to">
        {(p) => (
          <select {...p} defaultValue={current ? (assignedTo ?? "") : ""} className={inputClass}>
            <option value="">Nobody</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="flex justify-end">
        <SubmitButton>Update</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function NoteForm({ enquiryId }: { enquiryId: string }) {
  return (
    <ActionForm action={addEnquiryNote} resetOnSuccess className="space-y-3">
      <input type="hidden" name="enquiry_id" value={enquiryId} />
      <Field
        name="body"
        label="Add an internal note"
        hint="Visible to staff only. Notes cannot be edited, only deleted by their author or an owner."
      >
        {(p) => <textarea {...p} rows={3} maxLength={4000} className={textareaClass} />}
      </Field>
      <div className="flex justify-end">
        <SubmitButton pendingText="Adding…">Add note</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function DeleteNoteButton({ id }: { id: string }) {
  return (
    <InlineAction
      action={deleteEnquiryNote}
      fields={{ id }}
      icon={<Trash2 aria-hidden="true" />}
      variant="ghost"
      srLabel="Delete note"
      confirm="Delete this note?"
    />
  );
}
