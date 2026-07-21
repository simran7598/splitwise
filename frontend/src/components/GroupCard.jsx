import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';

const CATEGORY_LABELS = {
  trip: 'Trip',
  home: 'Home',
  couple: 'Couple',
  friends: 'Friends',
  work: 'Work',
  other: 'Other',
};

export default function GroupCard({ group }) {
  return (
    <Link
      to={`/groups/${group._id}`}
      className="block bg-paper-raised rounded-xl border border-hairline p-5 hover:shadow-md hover:border-settle/30 transition-all"
    >
      <div className="flex items-start justify-between mb-3">
        <h3 className="font-display text-lg text-ink">{group.name}</h3>
        <span className="font-mono-tab text-[10px] uppercase tracking-wider text-settle bg-settle-soft px-2 py-1 rounded">
          {CATEGORY_LABELS[group.category] || 'Other'}
        </span>
      </div>
      {group.description && <p className="text-sm text-ink-soft mb-4 line-clamp-2">{group.description}</p>}
      <div className="flex items-center gap-1.5 text-xs text-ink-soft">
        <Users size={14} />
        <span>
          {group.members?.length || 0} member{group.members?.length === 1 ? '' : 's'}
        </span>
      </div>
    </Link>
  );
}
