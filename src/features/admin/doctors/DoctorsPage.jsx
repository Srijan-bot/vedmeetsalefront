import { Edit, Plus, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import DeleteButton from '@/features/admin/components/DeleteButton';
import { CARD } from '@/features/admin/components/formStyles';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { deleteDoctor, getDoctors } from '@/services/doctors';

export default function DoctorsPage() {
  const { data: doctors, loading, reload } = useAsyncData(getDoctors, []);

  async function handleDelete(id) {
    if (!window.confirm('Are you sure you want to delete this doctor?')) return;
    try {
      await deleteDoctor(id);
    } catch (error) {
      console.error('Error deleting doctor:', error);
      alert('Failed to delete doctor.');
    }
    reload();
  }

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-[2.5rem] font-semibold leading-none text-sage-900 sm:text-5xl sm:leading-none">Doctors</h1>
        <Link to="/admin/doctors/new" className={buttonClass({ size: 'sm', className: 'gap-2' })}>
          <Plus className="h-4 w-4" /> Add New
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {doctors.map((doctor) => (
          <div key={doctor.id} className={cn(CARD, 'p-6 flex flex-col')}>
            <div className="flex items-start gap-4 mb-4">
              <img src={doctor.image || undefined} alt={doctor.name} className="w-16 h-16 rounded-full object-cover bg-sage-50" />
              <div>
                <h3 className="font-bold text-sage-900">{doctor.name}</h3>
                <p className="text-[15px] text-stone-600">{doctor.specialty}</p>
                <div className="flex items-center gap-1 text-[15px] text-saffron-500 mt-1">
                  <Star className="w-3 h-3 fill-current" />
                  <span>{doctor.rating}</span>
                </div>
              </div>
            </div>

            <div className="mt-auto flex justify-between items-center pt-4 border-t border-sage-200">
              <span className="font-bold text-sage-800">₹{doctor.price}</span>
              <div className="flex gap-2">
                <Link
                  to={`/admin/doctors/edit/${doctor.id}`}
                  aria-label={`Edit ${doctor.name}`}
                  className="p-2 text-sage-600 hover:bg-sage-100 rounded-md transition-colors"
                >
                  <Edit className="h-4 w-4" />
                </Link>
                <DeleteButton label={`Delete ${doctor.name}`} onClick={() => handleDelete(doctor.id)} />
              </div>
            </div>
          </div>
        ))}
      </div>
      {doctors.length === 0 && (
        <div className="p-8 text-center text-stone-600 bg-white border border-sage-200 rounded-2xl">No doctors found.</div>
      )}
    </div>
  );
}
