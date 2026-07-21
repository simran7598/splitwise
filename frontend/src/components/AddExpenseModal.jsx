import { useState, useEffect } from 'react';
import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import toast from 'react-hot-toast';
import { useDispatch } from 'react-redux';
import Modal from './Modal';
import FormField from './FormField';
import Button from './Button';
import { createExpense } from '../redux/slices/expenseSlice';
import { currencyApi } from '../services/currencyApi';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'AUD', 'CAD', 'CHF', 'CNY', 'SGD', 'AED', 'ZAR'];

function ConversionPreview({ amount, from, to }) {
  const [converted, setConverted] = useState(null);

  useEffect(() => {
    if (!amount || Number(amount) <= 0 || from === to) {
      setConverted(null);
      return;
    }
    const timeout = setTimeout(() => {
      currencyApi
        .convert(Number(amount), from, to)
        .then(({ data }) => setConverted(data.data.converted))
        .catch(() => setConverted(null));
    }, 400); // debounce while the user is still typing
    return () => clearTimeout(timeout);
  }, [amount, from, to]);

  if (from === to || converted === null) return null;

  return (
    <p className="text-xs text-ink-soft -mt-2 mb-4 font-mono-tab">
      ≈ {to} {converted.toFixed(2)} at today's rate
    </p>
  );
}

const SPLIT_TYPES = [
  { value: 'equal', label: 'Equal' },
  { value: 'exact', label: 'Exact amounts' },
  { value: 'percentage', label: 'Percentage' },
  { value: 'shares', label: 'Shares' },
];

const Schema = Yup.object({
  description: Yup.string().trim().required('Description is required').max(120),
  amount: Yup.number().typeError('Enter a valid number').positive('Must be greater than zero').required('Amount is required'),
  payerId: Yup.string().required('Select who paid'),
  splitType: Yup.string().oneOf(['equal', 'exact', 'percentage', 'shares']).required(),
});

export default function AddExpenseModal({ open, onClose, groupId, members, groupCurrency }) {
  const dispatch = useDispatch();
  const [selectedIds, setSelectedIds] = useState(members.map((m) => m.user._id || m.user));
  const [customValues, setCustomValues] = useState({}); // { [userId]: number } for exact/percentage/shares

  const toggleParticipant = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const buildParticipants = (splitType, amount) => {
    return selectedIds.map((id) => {
      const base = { user: id };
      if (splitType === 'exact') base.amount = Number(customValues[id] || 0);
      if (splitType === 'percentage') base.percentage = Number(customValues[id] || 0);
      if (splitType === 'shares') base.shares = Number(customValues[id] || 1);
      return base;
    });
  };

  const preview = (values) => {
    const amount = Number(values.amount) || 0;
    if (!amount || selectedIds.length === 0) return [];

    if (values.splitType === 'equal') {
      const share = amount / selectedIds.length;
      return selectedIds.map((id) => ({ id, amount: share }));
    }
    if (values.splitType === 'exact') {
      return selectedIds.map((id) => ({ id, amount: Number(customValues[id] || 0) }));
    }
    if (values.splitType === 'percentage') {
      return selectedIds.map((id) => ({ id, amount: (amount * Number(customValues[id] || 0)) / 100 }));
    }
    if (values.splitType === 'shares') {
      const totalShares = selectedIds.reduce((sum, id) => sum + Number(customValues[id] || 1), 0) || 1;
      return selectedIds.map((id) => ({ id, amount: (amount * Number(customValues[id] || 1)) / totalShares }));
    }
    return [];
  };

  const memberName = (id) => {
    const m = members.find((m) => (m.user._id || m.user) === id);
    return m?.user?.name || 'Member';
  };

  const handleSubmit = async (values, { setSubmitting, resetForm }) => {
    if (selectedIds.length === 0) {
      toast.error('Select at least one participant');
      setSubmitting(false);
      return;
    }
    try {
      const participants = buildParticipants(values.splitType, values.amount);
      await dispatch(
        createExpense({
          groupId,
          payload: {
            description: values.description,
            amount: Number(values.amount),
            currency: values.currency,
            category: values.category || 'Other',
            splitType: values.splitType,
            payers: [{ user: values.payerId, amount: Number(values.amount) }],
            participants,
          },
        })
      ).unwrap();
      toast.success('Expense added');
      resetForm();
      setCustomValues({});
      onClose();
    } catch (err) {
      toast.error(err || 'Could not add expense');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add an expense">
      <Formik
        initialValues={{
          description: '',
          amount: '',
          currency: groupCurrency || 'USD',
          category: 'Other',
          payerId: members[0]?.user?._id || '',
          splitType: 'equal',
        }}
        validationSchema={Schema}
        onSubmit={handleSubmit}
      >
        {({ values, isSubmitting }) => {
          const rows = preview(values);
          const total = rows.reduce((sum, r) => sum + r.amount, 0);
          const targetTotal = Number(values.amount) || 0;
          const isBalanced = Math.abs(total - targetTotal) < 0.01;

          return (
            <Form>
              <FormField name="description" label="Description" placeholder="Dinner at the beach shack" />
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <FormField name="amount" label="Amount" type="number" step="0.01" placeholder="0.00" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-ink mb-1.5">Currency</label>
                  <Field
                    as="select"
                    name="currency"
                    className="w-full rounded-lg border border-hairline bg-paper px-2 py-2.5 text-ink font-mono-tab text-sm focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Field>
                </div>
              </div>
              {values.currency !== groupCurrency && (
                <ConversionPreview amount={values.amount} from={values.currency} to={groupCurrency} />
              )}

              <div className="mb-4">
                <label className="block text-sm font-medium text-ink mb-1.5">Paid by</label>
                <Field
                  as="select"
                  name="payerId"
                  className="w-full rounded-lg border border-hairline bg-paper px-3.5 py-2.5 text-ink focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
                >
                  {members.map((m) => (
                    <option key={m.user._id || m.user} value={m.user._id || m.user}>
                      {m.user.name || 'Member'}
                    </option>
                  ))}
                </Field>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-ink mb-1.5">Split type</label>
                <Field
                  as="select"
                  name="splitType"
                  className="w-full rounded-lg border border-hairline bg-paper px-3.5 py-2.5 text-ink focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
                >
                  {SPLIT_TYPES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Field>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-ink mb-2">Split between</label>
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {members.map((m) => {
                    const id = m.user._id || m.user;
                    const checked = selectedIds.includes(id);
                    return (
                      <div key={id} className="flex items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-sm text-ink flex-1">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleParticipant(id)}
                            className="accent-settle"
                          />
                          {m.user.name || 'Member'}
                        </label>
                        {checked && values.splitType !== 'equal' && (
                          <input
                            type="number"
                            step="0.01"
                            value={customValues[id] ?? ''}
                            onChange={(e) => setCustomValues((prev) => ({ ...prev, [id]: e.target.value }))}
                            placeholder={values.splitType === 'percentage' ? '%' : values.splitType === 'shares' ? 'shares' : '0.00'}
                            className="w-24 rounded-lg border border-hairline bg-paper px-2 py-1 text-sm font-mono-tab text-right"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {targetTotal > 0 && (
                <div
                  className={`mb-4 rounded-lg px-3 py-2 text-xs font-mono-tab ${
                    isBalanced ? 'bg-settle-soft text-settle' : 'bg-owe-soft text-owe'
                  }`}
                >
                  Split total: {total.toFixed(2)} / {targetTotal.toFixed(2)}
                  {!isBalanced && ' — adjust values so the split matches the amount'}
                </div>
              )}

              <Button type="submit" loading={isSubmitting} disabled={targetTotal > 0 && !isBalanced}>
                Add expense
              </Button>
            </Form>
          );
        }}
      </Formik>
    </Modal>
  );
}
