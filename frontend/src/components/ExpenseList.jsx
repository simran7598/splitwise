import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Trash2, Receipt } from 'lucide-react';
import Avatar from './Avatar';
import { deleteExpense } from '../redux/slices/expenseSlice';

export default function ExpenseList({ groupId, expenses }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  const handleDelete = async (expenseId) => {
    if (!window.confirm('Delete this expense?')) return;
    try {
      await dispatch(deleteExpense({ groupId, expenseId })).unwrap();
      toast.success('Expense deleted');
    } catch (err) {
      toast.error(err || 'Could not delete expense');
    }
  };

  if (expenses.length === 0) {
    return (
      <div className="text-center py-16">
        <Receipt size={28} className="mx-auto text-ink-soft mb-3" />
        <p className="text-ink-soft text-sm">No expenses yet. Add the first one to start tracking.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {expenses.map((expense) => {
        const payerNames = expense.payers.map((p) => p.user?.name || 'Someone').join(', ');
        const canDelete = expense.createdBy?._id === user?.id || expense.createdBy === user?.id;

        return (
          <div
            key={expense._id}
            className="flex items-center justify-between bg-paper-raised rounded-xl border border-hairline px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <Avatar name={payerNames} size={32} />
              <div>
                <p className="text-sm text-ink font-medium">{expense.description}</p>
                <p className="text-xs text-ink-soft">
                  {payerNames} paid &middot; {expense.category} &middot;{' '}
                  {new Date(expense.expenseDate).toLocaleDateString()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <span className="font-mono-tab text-sm text-ink">
                  {expense.currency} {expense.amount.toFixed(2)}
                </span>
                {expense.originalCurrency && expense.originalCurrency !== expense.currency && (
                  <p className="font-mono-tab text-[10px] text-ink-soft">
                    paid {expense.originalCurrency} {expense.originalAmount.toFixed(2)}
                  </p>
                )}
              </div>
              {canDelete && (
                <button onClick={() => handleDelete(expense._id)} className="text-ink-soft hover:text-owe transition-colors">
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
