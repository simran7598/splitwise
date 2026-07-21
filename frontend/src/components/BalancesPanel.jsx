import Avatar from './Avatar';

export default function BalancesPanel({ balances, members }) {
  const nameFor = (userId) => {
    const m = members.find((m) => (m.user._id || m.user) === userId);
    return m?.user?.name || 'Member';
  };

  const avatarFor = (userId) => {
    const m = members.find((m) => (m.user._id || m.user) === userId);
    return m?.user?.avatar?.url || '';
  };

  if (balances.every((b) => Math.abs(b.netBalance) < 0.01)) {
    return (
      <div className="text-center py-12">
        <p className="font-display text-lg text-ink mb-1">All settled up</p>
        <p className="text-ink-soft text-sm">No one owes anyone in this group right now.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {balances
        .slice()
        .sort((a, b) => b.netBalance - a.netBalance)
        .map((b) => {
          const isPositive = b.netBalance > 0.005;
          const isNegative = b.netBalance < -0.005;
          return (
            <div
              key={b.user}
              className="flex items-center justify-between bg-paper-raised rounded-xl border border-hairline px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <Avatar name={nameFor(b.user)} url={avatarFor(b.user)} size={32} />
                <span className="text-sm text-ink font-medium">{nameFor(b.user)}</span>
              </div>
              <div className="text-right">
                <p className={`font-mono-tab text-sm font-medium ${isPositive ? 'text-settle' : isNegative ? 'text-owe' : 'text-ink-soft'}`}>
                  {isPositive ? '+' : ''}
                  {b.netBalance.toFixed(2)}
                </p>
                <p className="text-[10px] text-ink-soft uppercase tracking-wide">
                  {isPositive ? 'is owed' : isNegative ? 'owes the group' : 'settled'}
                </p>
              </div>
            </div>
          );
        })}
    </div>
  );
}
