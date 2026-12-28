import { useState } from 'react';
import { getRoleLabel, ROLES } from '@/config/roles';
import FormModal from '@/features/admin/components/FormModal';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { updateProfile } from '@/services/profiles';
import RoleChoice from './RoleChoice';
import { getPersonName } from './team';

export default function RoleModal({ person, onSaved, onClose }) {
  const { notify } = useFeedback();
  const [role, setRole] = useState(person.role || ROLES.USER);

  async function save() {
    await updateProfile(person.id, { role });
    notify(role === ROLES.USER ? `${getPersonName(person)} can no longer open the admin.` : `${getPersonName(person)} is now: ${getRoleLabel(role)}.`);
  }

  return (
    <FormModal title="Change role" subtitle={getPersonName(person)} failure="The role did not change." save={save} onSaved={onSaved} onClose={onClose}>
      <RoleChoice value={role} onChange={setRole} />
    </FormModal>
  );
}