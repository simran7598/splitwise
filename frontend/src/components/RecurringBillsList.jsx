import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Repeat, Play, Pause, Trash2, Zap, Bell } from 'lucide-react';
import Avatar from './Avatar';
import {
  deleteRecurringBill,
  setRecurringBillStatus,
  generateNow,
} from '../redux/slices/recurringBillSlice';

const INTERVAL_LABELS = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
  custom: 'Custom',
};

export default function RecurringBillsList({ groupId, bills, isAdmin }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  const handleDelete = async (billId, description) => {
    if (!window.confirm(`Delete the recurring bill "${description}"? This won't remove past generated expenses.`)) return;
    try {
      await dispatch(deleteRecurringBill({ groupId, billId })).unwrap();
      toast.success('Recurring bill deleted');
    } catch (err) {
      toast.error(err || 'Could not delete recurring bill');
    }
  };

  const handleTogglePause = async (billId, currentlyActive) => {
    try {
      await dispatch(setRecurringBillStatus({ groupId, billId, isActive: !currentlyActive })).unwrap();
      toast.success(currentlyActive ? 'Bill paused' : 'Bill resumed');
    } catch (err) {
      toast.error(err || 'Could not update bill status');
    }
  };

  const handleGenerateNow = async (billId) => {
    try {
      await dispatch(generateNow({ groupId, billId })).unwrap();
      toast.success('Expense generated from this bill');
    } catch (err) {
      toast.error(err || 'Could not generate expense');
    }
  };

  if (bills.length === 0) {
    return (
      <div className="text-center py-16">
        <Repeat size={28} className="mx-auto text-ink-soft mb-3" />
        <p className="text-ink-soft text-sm">
          No recurring bills yet. Add subscriptions, rent, or utilities to auto-track them.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {bills.map((bill) => {
        const payerNames = bill.payers.map((p) => p.user?.name || 'Someone').join(', ');
        const canManage = bill.createdBy === user?.id || isAdmin;
        const daysUntilDue = Math.ceil((new Date(bill.nextDueDate) - new Date()) / (1000 * 60 * 60 * 24));

        return (
          <div
            key={bill._id}
            className={`flex items-center justify-between bg-paper-raised rounded-xl border border-hairline px-4 py-3 ${
              !bill.isActive ? 'opacity-50' : ''
            }`}
          >
            <div className="flex items-center gap-3">
              <Avatar name={payerNames} size={32} />
              <div>
                <p className="text-sm text-ink font-medium flex items-center gap-1.5">
                  {bill.description}
                  {bill.reminderDaysBefore > 0 && (
                    <Bell size={12} className="text-gold" title={`Reminds ${bill.reminderDaysBefore}d before`} />
                  )}
                </p>
                <p className="text-xs text-ink-soft">
                  {INTERVAL_LABELS[bill.interval]} &middot; {payerNames} pays &middot; next due{' '}
                  {new Date(bill.nextDueDate).toLocaleDateString()}
                  {bill.isActive && daysUntilDue >= 0 && daysUntilDue <= 7 && (
                    <span className="text-owe"> ({daysUntilDue === 0 ? 'today' : `in ${daysUntilDue}d`})</span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono-tab text-sm text-ink">
                {bill.currency} {bill.amount.toFixed(2)}
              </span>
              {canManage && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleGenerateNow(bill._id)}
                    className="text-ink-soft hover:text-settle transition-colors"
                    title="Generate expense now"
                  >
                    <Zap size={15} />
                  </button>
                  <button
                    onClick={() => handleTogglePause(bill._id, bill.isActive)}
                    className="text-ink-soft hover:text-ink transition-colors"
                    title={bill.isActive ? 'Pause' : 'Resume'}
                  >
                    {bill.isActive ? <Pause size={15} /> : <Play size={15} />}
                  </button>
                  <button
                    onClick={() => handleDelete(bill._id, bill.description)}
                    className="text-ink-soft hover:text-owe transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
