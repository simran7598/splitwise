import { useState } from 'react';
import { useSelector } from 'react-redux';
import { ArrowRight, CheckCircle2, History } from 'lucide-react';
import Avatar from './Avatar';
import RecordSettlementModal from './RecordSettlementModal';

export default function SettleUpPanel({ groupId, members }) {
  const { transactions, history } = useSelector((state) => state.debts);
  const { user } = useSelector((state) => state.auth);
  const [selectedTransaction, setSelectedTransaction] = useState(null);

  const nameFor = (userId) => {
    const m = members.find((m) => (m.user._id || m.user) === userId);
    return m?.user?.name || 'Member';
  };

  const avatarFor = (userId) => {
    const m = members.find((m) => (m.user._id || m.user) === userId);
    return m?.user?.avatar?.url || '';
  };

  return (
    <div>
      <div className="mb-8">
        <h2 className="font-display text-lg text-ink mb-1">Suggested settlements</h2>
        <p className="text-sm text-ink-soft mb-4">
          The fewest payments needed to settle everyone up — not just raw pairwise debts.
        </p>

        {transactions.length === 0 ? (
          <div className="text-center py-12 bg-paper-raised rounded-xl border border-hairline">
            <CheckCircle2 size={28} className="mx-auto text-settle mb-3" />
            <p className="font-display text-lg text-ink mb-1">All settled up</p>
            <p className="text-ink-soft text-sm">No payments needed right now.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {transactions.map((t, i) => {
              const canRecord = t.from === user?.id || t.to === user?.id;
              return (
                <div
                  key={i}
                  className="flex items-center justify-between bg-paper-raised rounded-xl border border-hairline px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={nameFor(t.from)} url={avatarFor(t.from)} size={32} />
                    <ArrowRight size={16} className="text-ink-soft" />
                    <Avatar name={nameFor(t.to)} url={avatarFor(t.to)} size={32} />
                    <span className="text-sm text-ink">
                      <strong>{nameFor(t.from)}</strong> owes <strong>{nameFor(t.to)}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tab text-sm text-owe">{t.amount.toFixed(2)}</span>
                    {canRecord && (
                      <button
                        onClick={() => setSelectedTransaction(t)}
                        className="text-xs font-medium bg-settle text-paper px-3 py-1.5 rounded-lg hover:brightness-95"
                      >
                        Record payment
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <h2 className="font-display text-lg text-ink mb-4 flex items-center gap-2">
          <History size={18} />
          Settlement history
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-ink-soft">No payments recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {history.map((s) => (
              <div
                key={s._id}
                className="flex items-center justify-between bg-paper-raised rounded-xl border border-hairline px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={s.payer?.name} url={s.payer?.avatar?.url} size={28} />
                  <span className="text-sm text-ink">
                    <strong>{s.payer?.name}</strong> paid <strong>{s.payee?.name}</strong>
                  </span>
                </div>
                <div className="text-right">
                  <p className="font-mono-tab text-sm text-settle">{s.amount.toFixed(2)}</p>
                  <p className="text-[10px] text-ink-soft uppercase tracking-wide">
                    {s.method} &middot; {new Date(s.settledAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <RecordSettlementModal
        open={!!selectedTransaction}
        onClose={() => setSelectedTransaction(null)}
        groupId={groupId}
        transaction={selectedTransaction}
        members={members}
      />
    </div>
  );
}
