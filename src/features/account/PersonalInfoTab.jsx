import { useState } from 'react';
import Button from '@/components/Button';
import { useAuth } from '@/features/auth/authContext';
import { updateProfile } from '@/services/profiles';


export default function PersonalInfoTab() {
  const { user, profile, refreshProfile } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({
    full_name: profile?.full_name || '',
    phone_number: profile?.phone_number || '',
    age: profile?.age || '',
    gender: profile?.gender || '',
    bio: profile?.bio || '',
  });

  const field = (name) => ({
    id: `profile-${name}`,
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
    disabled: !isEditing,
    className: 'field',
  });

  async function handleSave() {
    try {
      // An empty text is not a valid number, so a blank age is stored as "none".
      await updateProfile(user.id, { ...form, age: form.age || null });
      await refreshProfile();
      setIsEditing(false);
      alert('Profile updated!');
    } catch (error) {
      console.error(error);
      alert('Failed to update profile');
    }
  }

  return (
    <div className="rounded-2xl border border-sage-200 bg-white p-5 sm:p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-[1.75rem] font-semibold leading-tight">My details</h2>
        {!isEditing && (
          <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>Edit</Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="profile-full_name" className="field-label">Full name</label>
          <input type="text" {...field('full_name')} />
        </div>
        <div>
          <label htmlFor="profile-email" className="field-label">Email</label>
          <input
            id="profile-email"
            type="text"
            disabled
            value={user.email}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="profile-phone_number" className="field-label">Phone</label>
          <input type="tel" {...field('phone_number')} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-age" className="field-label">Age</label>
            <input type="number" {...field('age')} />
          </div>
          <div>
            <label htmlFor="profile-gender" className="field-label">Gender</label>
            <select {...field('gender')}>
              <option value="">Select</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
      </div>

      {isEditing && (
        <div className="mt-8 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setIsEditing(false)}>Cancel</Button>
          <Button onClick={handleSave}>Save changes</Button>
        </div>
      )}
    </div>
  );
}
