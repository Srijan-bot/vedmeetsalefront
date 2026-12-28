import { Calendar, CheckCircle, Clock, User, XCircle } from 'lucide-react';
import { CARD } from '@/features/admin/components/formStyles';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { getAppointments, updateAppointmentStatus } from '@/services/appointments';

const STATUS_COLORS = {
  confirmed: 'bg-sage-100 text-sage-700',
  completed: 'bg-sage-100 text-sage-700',
  cancelled: 'bg-red-100 text-red-700',
};
const DEFAULT_COLOR = 'bg-saffron-100 text-saffron-700';
const CLOSED_STATUSES = ['completed', 'cancelled'];

export default function AppointmentsPage() {
  const { data: appointments, loading, reload } = useAsyncData(getAppointments, []);

  async function handleStatusChange(id, status) {
    if (!window.confirm(`Are you sure you want to mark this appointment as ${status}?`)) return;
    try {
      await updateAppointmentStatus(id, status);
    } catch (error) {
      console.error('Error updating appointment:', error);
      alert('Failed to update appointment.');
    }
    reload();
  }

  if (loading) return <div>Loading appointments...</div>;

  return (
    <div className="max-w-6xl mx-auto">
      <h1 className="text-[2.5rem] font-semibold leading-none text-sage-900 sm:text-5xl sm:leading-none mb-6">Appointments</h1>
      {appointments.length === 0 ? (
        <div className={cn(CARD, 'p-8 text-center')}>
          <p className="text-stone-600">No appointments found.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {appointments.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              onStatusChange={(status) => handleStatusChange(appointment.id, status)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AppointmentCard({ appointment, onStatusChange }) {
  const { status } = appointment;
  return (
    <div className={cn(CARD, 'p-6 flex flex-col md:flex-row justify-between gap-6')}>
      <div className="flex gap-4">
        <div className="w-16 h-16 bg-sage-50 rounded-full flex items-center justify-center shrink-0">
          <User className="text-sage-400 w-8 h-8" />
        </div>
        <div>
          <h3 className="font-bold text-sage-900 text-lg">{appointment.patient_name}</h3>
          <p className="text-stone-600 text-[15px]">{appointment.patient_email}</p>
          <p className="text-stone-600 text-[15px]">{appointment.patient_phone}</p>
          <div className="flex items-center gap-4 mt-2 text-[15px] text-sage-700">
            <div className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {new Date(appointment.appointment_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {appointment.appointment_time}
            </div>
          </div>
          <div className="text-[15px] text-stone-600 mt-2">
            Doctor: <span className="text-sage-800 font-medium">{appointment.doctors?.name || 'Unknown'}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-end gap-3 min-w-[150px]">
        <span
          className={cn(
            'px-3 py-1 rounded-full text-[15px] font-bold',
            STATUS_COLORS[status] ?? DEFAULT_COLOR,
          )}
        >
          {status}
        </span>
        {!CLOSED_STATUSES.includes(status) && (
          <div className="flex gap-2 mt-auto">
            <button
              type="button"
              onClick={() => onStatusChange('completed')}
              title="Mark Completed"
              className="p-2 text-sage-600 hover:bg-sage-50 rounded-full transition-colors"
            >
              <CheckCircle className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onStatusChange('cancelled')}
              title="Cancel"
              className="p-2 text-red-600 hover:bg-red-50 rounded-full transition-colors"
            >
              <XCircle className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
