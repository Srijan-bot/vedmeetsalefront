import { Hash, Loader, Mail, Phone, Search, Shield, User } from 'lucide-react';
import { useState } from 'react';
import { ROLES } from '@/config/roles';
import { CARD } from '@/features/admin/components/formStyles';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { getProfiles } from '@/services/profiles';

async function getAgents() {
  const profiles = await getProfiles();
  return profiles.filter((profile) => profile.role === ROLES.AGENT);
}

function matches(agent, search) {
  const query = search.toLowerCase();
  const fields = [agent.agent_name, agent.email, agent.employment_code, agent.contact_no];
  return fields.some((field) => field?.toLowerCase().includes(query));
}

/** Delivery and sales agents. Shown on its own route and as a tab of the orders screen. */
export default function PartnersPage() {
  const { data: agents, loading } = useAsyncData(getAgents, []);
  const [search, setSearch] = useState('');
  const visible = search ? agents.filter((agent) => matches(agent, search)) : agents;

  if (loading) {
    return (
      <div className="p-8 flex items-center gap-2 text-stone-600">
        <Loader className="animate-spin w-5 h-5" /> Loading partners...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-[2.5rem] font-semibold leading-none text-sage-900 sm:text-5xl sm:leading-none">Partner Management</h1>
          <p className="text-stone-600 mt-1">View and manage registered agents and their details.</p>
        </div>
        <div className="bg-white px-4 py-2 rounded-lg border border-sage-200 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-saffron-100 text-saffron-600 flex items-center justify-center">
            <Shield size={16} />
          </div>
          <div>
            <p className="text-[15px] text-stone-600 font-medium">Total Agents</p>
            <p className="text-lg font-bold text-sage-900">{agents.length}</p>
          </div>
        </div>
      </div>

      <div className={cn(CARD, 'p-4 mb-6 flex items-center gap-2 max-w-md')}>
        <Search className="text-stone-600 w-5 h-5" />
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by Name, ID, Email or Phone..."
          aria-label="Search partners"
          className="flex-1 outline-none text-stone-700 placeholder:text-stone-600"
        />
      </div>

      <div className={cn(CARD, 'overflow-x-auto')}>
        <table className="w-full text-left">
          <thead className="bg-sage-50 border-b border-sage-200 text-[15px] font-bold text-sage-600">
            <tr>
              <th className="px-6 py-4">Agent Details</th>
              <th className="px-6 py-4">Employment Code</th>
              <th className="px-6 py-4">Contact Info</th>
              <th className="px-6 py-4">Joined Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sage-200">
            {visible.map((agent) => (
              <AgentRow key={agent.id} agent={agent} />
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan="4" className="px-6 py-12 text-center text-stone-600">
                  {agents.length === 0
                    ? "No agents found. Use User Management to assign the 'agent' role to users."
                    : 'No agents match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AgentRow({ agent }) {
  return (
    <tr className="hover:bg-sage-50 transition-colors">
      <td className="px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-sage-50 flex items-center justify-center text-stone-600 shrink-0">
            <User size={20} />
          </div>
          <div>
            <p className="font-bold text-sage-900">{agent.agent_name || 'Unnamed Agent'}</p>
            <p className="text-[15px] text-stone-600">{agent.email}</p>
          </div>
        </div>
      </td>
      <td className="px-6 py-4">
        {agent.employment_code ? (
          <div className="flex items-center gap-2">
            <Hash size={14} className="text-saffron-500" />
            <span className="font-mono font-medium text-stone-700 bg-saffron-100 px-2 py-1 rounded border border-saffron-100">
              {agent.employment_code}
            </span>
          </div>
        ) : (
          <span className="text-stone-600 italic text-[15px]">Not assigned</span>
        )}
      </td>
      <td className="px-6 py-4">
        <div className="space-y-1">
          {agent.contact_no ? (
            <div className="flex items-center gap-2 text-[15px] text-stone-600">
              <Phone size={14} className="text-sage-600" />
              {agent.contact_no}
            </div>
          ) : (
            <div className="text-stone-600 text-[15px] italic">No contact info</div>
          )}
          <div className="flex items-center gap-2 text-[15px] text-stone-600">
            <Mail size={14} className="text-sage-600" />
            {agent.email}
          </div>
        </div>
      </td>
      <td className="px-6 py-4 text-[15px] text-stone-600">{agent.created_at ? formatDate(agent.created_at) : '-'}</td>
    </tr>
  );
}
