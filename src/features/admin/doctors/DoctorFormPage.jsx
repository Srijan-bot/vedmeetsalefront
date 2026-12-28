import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Button from '@/components/Button';
import { INPUT, LABEL } from '@/features/admin/components/formStyles';
import ImagePreview from '@/features/admin/components/ImagePreview';
import { useAsyncData } from '@/hooks/useAsyncData';
import { addDoctor, getDoctor, updateDoctor } from '@/services/doctors';

const NEW_DOCTOR = { name: '', specialty: '', experience: '', rating: 5.0, price: '', image: '', bio: '' };

/** Adds a doctor, or edits the one in the URL. */
export default function DoctorFormPage() {
  const { id } = useParams();
  const loader = useCallback(async () => (id ? getDoctor(id) : NEW_DOCTOR), [id]);
  const { data: doctor, loading } = useAsyncData(loader);

  if (loading) return <div>Loading...</div>;
  if (!doctor) return <div className="p-8 text-center text-stone-600">Doctor not found.</div>;
  return <DoctorForm key={id} id={id} doctor={doctor} />;
}

function DoctorForm({ id, doctor }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(doctor);
  const [saving, setSaving] = useState(false);
  const closeForm = () => navigate('/admin/doctors');

  const field = (name) => ({
    id: `doctor-${name}`,
    value: form[name] ?? '',
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
    className: INPUT,
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      if (id) await updateDoctor(id, form);
      else await addDoctor(form);
      closeForm();
    } catch (error) {
      console.error('Error saving doctor:', error);
      alert('Failed to save doctor');
      setSaving(false);
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h1 className="text-[2.5rem] font-semibold leading-none text-sage-900 sm:text-5xl sm:leading-none mb-8">{id ? 'Edit Doctor' : 'Add New Doctor'}</h1>

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-2xl border border-sage-200 space-y-6">
        <div>
          <label htmlFor="doctor-name" className={LABEL}>Doctor Name</label>
          <input type="text" {...field('name')} required />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="doctor-specialty" className={LABEL}>Specialty</label>
            <input type="text" {...field('specialty')} required />
          </div>
          <div>
            <label htmlFor="doctor-experience" className={LABEL}>Experience (e.g., 10+ years)</label>
            <input type="text" {...field('experience')} />
          </div>
          <div>
            <label htmlFor="doctor-price" className={LABEL}>Consultation Fee (₹)</label>
            <input type="number" {...field('price')} required />
          </div>
          <div>
            <label htmlFor="doctor-rating" className={LABEL}>Rating</label>
            <input type="number" step="0.1" max="5" {...field('rating')} />
          </div>
        </div>

        <div>
          <label htmlFor="doctor-image" className={LABEL}>Profile Image URL</label>
          <input type="text" {...field('image')} />
          <ImagePreview src={form.image} className="mt-2 h-16 w-16 rounded-full object-cover" />
        </div>

        <div>
          <label htmlFor="doctor-bio" className={LABEL}>Biography</label>
          <textarea rows="4" {...field('bio')} />
        </div>

        <div className="flex gap-4 pt-4">
          <Button type="submit" disabled={saving} className="flex-1">
            {saving ? 'Saving...' : id ? 'Update Doctor' : 'Add Doctor'}
          </Button>
          <Button type="button" variant="outline" onClick={closeForm}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
