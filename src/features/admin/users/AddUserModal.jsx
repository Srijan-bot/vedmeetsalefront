import { ROLES } from '@/config/roles';
import { InputField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useForm } from '@/hooks/useForm';
import { createStaffUser } from '@/services/staff';
import RoleChoice from './RoleChoice';

/** Creates a login for someone who has no account yet. */
export default function AddUserModal({ onSaved, onClose }) {
  const { notify } = useFeedback();
  const { values, change, field } = useForm({ email: '', password: '', role: ROLES.AGENT });

  async function save() {
    const email = values.email.trim();
    const { needsConfirmation } = await createStaffUser({ ...values, email });
    notify(
      needsConfirmation
        ? `Account created. ${email} has to open the link in the email they just got before signing in.`
        : `Account created. ${email} can sign in now.`,
    );
  }

  return (
    <FormModal title="Add someone" submitLabel="Create account" failure="The account was not created." save={save} onSaved={onSaved} onClose={onClose}>
      <InputField {...field('email')} type="email" label="Their email address" required autoFocus />
      <InputField
        {...field('password')}
        type="password"
        autoComplete="new-password"
        label="A password for them"
        hint="At least 6 characters. Tell them what it is; they can change it later."
        minLength={6}
        required
      />
      <RoleChoice value={values.role} onChange={(role) => change({ role })} />
    </FormModal>
  );
}