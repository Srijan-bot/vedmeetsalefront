import { Plus } from 'lucide-react';
import { useState } from 'react';
import Button from '@/components/Button';
import SearchBox from '@/components/SearchBox';
import { getRoleLabel } from '@/config/roles';
import { useAccess } from '@/features/admin/access/accessContext';
import DeleteButton from '@/features/admin/components/DeleteButton';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { deleteProfile, getProfiles } from '@/services/profiles';
import AddUserModal from './AddUserModal';
import RoleModal from './RoleModal';
import { findPeople, getPersonName, isStaff } from './team';

/** Who can open the admin, and what they can do there. */
export default function UsersPage() {
  const { data: profiles, loading, error, reload } = useAsyncData(getProfiles, []);
  const { userId } = useAccess();
  const { notify, notifyError, ask } = useFeedback();
  const [search, setSearch] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [changing, setChanging] = useState(null);

  const people = findPeople(profiles, search);

  async function handleDelete(person) {
    const isSure = await ask({
      title: `Delete the account of ${getPersonName(person)}?`,
      text: 'Their login is removed for good. To only stop them from opening the admin, change their role to “No staff access” instead.',
      confirmLabel: 'Delete account',
      danger: true,
    });
    if (!isSure) return;
    try {
      await deleteProfile(person.id);
      notify(`The account of ${getPersonName(person)} was deleted.`);
      reload();
    } catch (deleteError) {
      console.error('Error deleting the account:', deleteError);
      notifyError(`The account was not deleted. ${deleteError.message}`);
    }
  }

  return (
    <>
      <PageHeader title="Team" text="The people who can open this admin.">
        <Button type="button" onClick={() => setIsAdding(true)}>
          <Plus className="h-[18px] w-[18px]" aria-hidden="true" /> Add someone
        </Button>
      </PageHeader>

      {loading && <Loading />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <>
          <SearchBox value={search} onChange={setSearch} label="Search people" placeholder="Name or email" className="max-w-xl" />
          <p className="mb-4 mt-2 text-[15px] text-stone-600">
            To give a role to someone who already has a customer account, search for them here.
          </p>
          <div className={cn(CARD, 'overflow-hidden')}>
            <ul className="divide-y divide-sage-200">
              {people.map((person) => (
                <PersonRow
                  key={person.id}
                  person={person}
                  isSelf={person.id === userId}
                  onChange={() => setChanging(person)}
                  onDelete={() => handleDelete(person)}
                />
              ))}
            </ul>
            {people.length === 0 && (
              <Empty title={search.trim() ? `Nobody found for “${search.trim()}”` : 'Nobody has a role yet'} />
            )}
          </div>
        </>
      )}

      {isAdding && <AddUserModal onSaved={reload} onClose={() => setIsAdding(false)} />}
      {changing && <RoleModal person={changing} onSaved={reload} onClose={() => setChanging(null)} />}
    </>
  );
}

/** Your own row has no buttons: an admin who removes their own role cannot get back in. */
function PersonRow({ person, isSelf, onChange, onDelete }) {
  const name = getPersonName(person);
  const showEmail = person.email && person.email !== name;
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4 sm:px-6">
      <div className="min-w-0 flex-1 basis-60">
        <p className="truncate text-[17px] font-semibold text-sage-900">
          {name}
          {isSelf && <span className="font-normal text-stone-600"> (you)</span>}
        </p>
        {showEmail && <p className="truncate text-[15px] text-stone-600">{person.email}</p>}
      </div>
      <p className="w-36 text-base text-stone-700">{getRoleLabel(person.role)}</p>
      <div className="flex w-36 items-center justify-end gap-2">
        {!isSelf && (
          <button
            type="button"
            onClick={onChange}
            aria-label={`Change the role of ${name}`}
            className="focus-ring min-h-9 rounded text-[15px] font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900"
          >
            Change role
          </button>
        )}
        {!isSelf && isStaff(person) && <DeleteButton label={`Delete the account of ${name}`} onClick={onDelete} />}
      </div>
    </li>
  );
}