import { useState } from 'react';
import Button from '@/components/Button';
import { useAuth } from '@/features/auth/authContext';
import { t } from '@/i18n/language';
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
      alert(t('Your details are saved.'));
    } catch (error) {
      console.error(error);
      alert(t('We could not save your details. Try again.'));
    }
  }

  return (
    <div className="rounded-2xl border border-sage-200 bg-white p-5 sm:p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-[1.75rem] font-semibold leading-tight">{t('My details')}</h2>
        {!isEditing && (
          <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>{t('Edit')}</Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="profile-full_name" className="field-label">{t('Full name')}</label>
          <input type="text" {...field('full_name')} />
        </div>
        <div>
          <label htmlFor="profile-email" className="field-label">{t('Email')}</label>
          <input
            id="profile-email"
            type="text"
            disabled
            value={user.email}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="profile-phone_number" className="field-label">{t('Mobile number')}</label>
          <input type="tel" {...field('phone_number')} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-age" className="field-label">{t('Age')}</label>
            <input type="number" {...field('age')} />
          </div>
          <div>
            <label htmlFor="profile-gender" className="field-label">{t('Gender')}</label>
            <select {...field('gender')}>
              <option value="">{t('Choose')}</option>
              <option value="male">{t('Male')}</option>
              <option value="female">{t('Female')}</option>
              <option value="other">{t('Other')}</option>
            </select>
          </div>
        </div>
      </div>

      {isEditing && (
        <div className="mt-8 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setIsEditing(false)}>{t('Cancel')}</Button>
          <Button onClick={handleSave}>{t('Save changes')}</Button>
        </div>
      )}
    </div>
  );
}
