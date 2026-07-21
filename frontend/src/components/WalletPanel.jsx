import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Wallet as WalletIcon, ArrowUpRight, ArrowDownRight, Plus, Minus } from 'lucide-react';
import Button from './Button';
import Modal from './Modal';
import RechargeModal from './RechargeModal';
import { fetchWallet, fetchWalletTransactions, withdrawFromWallet } from '../redux/slices/walletSlice';

export default function WalletPanel({ groupId, isAdmin }) {
  const dispatch = useDispatch();
  const { wallet, transactions } = useSelector((state) => state.wallet);
  const { user } = useSelector((state) => state.auth);

  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawNote, setWithdrawNote] = useState('');
  const [withdrawLoading, setWithdrawLoading] = useState(false);

  useEffect(() => {
    dispatch(fetchWallet(groupId));
    dispatch(fetchWalletTransactions(groupId));
  }, [dispatch, groupId]);

  const handleWithdraw = async (e) => {
    e.preventDefault();
    if (!withdrawAmount || Number(withdrawAmount) <= 0) return toast.error('Enter a valid amount');
    setWithdrawLoading(true);
    try {
      await dispatch(
        withdrawFromWallet({ groupId, payload: { amount: Number(withdrawAmount), note: withdrawNote } })
      ).unwrap();
      toast.success('Withdrawal recorded');
      setWithdrawOpen(false);
      setWithdrawAmount('');
      setWithdrawNote('');
    } catch (err) {
      toast.error(err || 'Could not withdraw');
    } finally {
      setWithdrawLoading(false);
    }
  };

  return (
    <div>
      <div className="bg-paper-raised rounded-xl border border-hairline p-6 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono-tab text-xs tracking-widest uppercase text-settle mb-1 flex items-center gap-1.5">
              <WalletIcon size={14} />
              Group wallet
            </p>
            <p className="font-display text-4xl text-ink">
              {wallet?.currency || 'USD'} {(wallet?.balance ?? 0).toFixed(2)}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="gold" className="w-auto px-4 flex items-center gap-1.5" onClick={() => setRechargeOpen(true)}>
              <Plus size={15} />
              Add money
            </Button>
            {isAdmin && (
              <Button variant="ghost" className="w-auto px-4 flex items-center gap-1.5" onClick={() => setWithdrawOpen(true)}>
                <Minus size={15} />
                Withdraw
              </Button>
            )}
          </div>
        </div>
      </div>

      <h2 className="font-display text-lg text-ink mb-4">Transaction history</h2>
      {transactions.length === 0 ? (
        <p className="text-sm text-ink-soft">No wallet activity yet.</p>
      ) : (
        <div className="space-y-2">
          {transactions.map((t) => (
            <div
              key={t._id}
              className="flex items-center justify-between bg-paper-raised rounded-xl border border-hairline px-4 py-3"
            >
              <div className="flex items-center gap-3">
                {t.type === 'recharge' ? (
                  <ArrowDownRight size={18} className="text-settle" />
                ) : (
                  <ArrowUpRight size={18} className="text-owe" />
                )}
                <div>
                  <p className="text-sm text-ink font-medium">
                    {t.user?.name} {t.type === 'recharge' ? 'added money' : 'withdrew funds'}
                  </p>
                  {t.note && <p className="text-xs text-ink-soft">{t.note}</p>}
                </div>
              </div>
              <div className="text-right">
                <p className={`font-mono-tab text-sm ${t.type === 'recharge' ? 'text-settle' : 'text-owe'}`}>
                  {t.type === 'recharge' ? '+' : '-'}
                  {t.amount.toFixed(2)}
                </p>
                <p className="text-[10px] text-ink-soft uppercase tracking-wide">
                  {new Date(t.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <RechargeModal open={rechargeOpen} onClose={() => setRechargeOpen(false)} groupId={groupId} userName={user?.name} />

      <Modal open={withdrawOpen} onClose={() => setWithdrawOpen(false)} title="Withdraw from wallet">
        <form onSubmit={handleWithdraw}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-ink mb-1.5">Amount</label>
            <input
              type="number"
              step="0.01"
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-lg border border-hairline bg-paper px-3.5 py-2.5 font-mono-tab focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
            />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium text-ink mb-1.5">Note</label>
            <input
              type="text"
              value={withdrawNote}
              onChange={(e) => setWithdrawNote(e.target.value)}
              placeholder="e.g. Paid the hotel vendor"
              className="w-full rounded-lg border border-hairline bg-paper px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
            />
          </div>
          <Button type="submit" loading={withdrawLoading}>
            Confirm withdrawal
          </Button>
        </form>
      </Modal>
    </div>
  );
}
