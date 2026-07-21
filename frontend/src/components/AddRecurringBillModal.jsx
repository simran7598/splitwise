import { useState } from 'react';
import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import toast from 'react-hot-toast';
import { useDispatch } from 'react-redux';
import Modal from './Modal';
import FormField from './FormField';
import Button from './Button';
import { createRecurringBill } from '../redux/slices/recurringBillSlice';

const INTERVALS = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'custom', label: 'Custom (every N days)' },
];

const Schema = Yup.object({
  description: Yup.string().trim().required('Description is required').max(120),
  amount: Yup.number().typeError('Enter a valid number').positive('Must be greater than zero').required('Amount is required'),
  payerId: Yup.string().required('Select who pays'),
  interval: Yup.string().oneOf(['weekly', 'monthly', 'yearly', 'custom']).required(),
  customIntervalDays: Yup.number().when('interval', {
    is: 'custom',
    then: (schema) => schema.typeError('Enter a number of days').positive('Must be greater than zero').required('Required for custom interval'),
  }),
});

export default function AddRecurringBillModal({ open, onClose, groupId, members }) {
  const dispatch = useDispatch();
  const [selectedIds, setSelectedIds] = useState(members.map((m) => m.user._id || m.user));

  const toggleParticipant = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = async (values, { setSubmitting, resetForm }) => {
    if (selectedIds.length === 0) {
      toast.error('Select at least one participant');
      setSubmitting(false);
      return;
    }
    try {
      await dispatch(
        createRecurringBill({
          groupId,
          payload: {
            description: values.description,
            amount: Number(values.amount),
            category: values.category || 'Subscription',
            splitType: 'equal',
            payers: [{ user: values.payerId, amount: Number(values.amount) }],
            participants: selectedIds.map((id) => ({ user: id })),
            interval: values.interval,
            customIntervalDays: values.interval === 'custom' ? Number(values.customIntervalDays) : undefined,
            reminderDaysBefore: Number(values.reminderDaysBefore),
          },
        })
      ).unwrap();
      toast.success('Recurring bill created');
      resetForm();
      onClose();
    } catch (err) {
      toast.error(err || 'Could not create recurring bill');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add a recurring bill">
      <Formik
        initialValues={{
          description: '',
          amount: '',
          category: 'Subscription',
          payerId: members[0]?.user?._id || '',
          interval: 'monthly',
          customIntervalDays: '',
          reminderDaysBefore: 3,
        }}
        validationSchema={Schema}
        onSubmit={handleSubmit}
      >
        {({ values, isSubmitting }) => (
          <Form>
            <FormField name="description" label="Description" placeholder="Netflix, Rent, Electricity..." />
            <FormField name="amount" label="Amount" type="number" step="0.01" placeholder="0.00" />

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
              <label className="block text-sm font-medium text-ink mb-1.5">Repeats</label>
              <Field
                as="select"
                name="interval"
                className="w-full rounded-lg border border-hairline bg-paper px-3.5 py-2.5 text-ink focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
              >
                {INTERVALS.map((i) => (
                  <option key={i.value} value={i.value}>
                    {i.label}
                  </option>
                ))}
              </Field>
            </div>

            {values.interval === 'custom' && (
              <FormField name="customIntervalDays" label="Repeat every N days" type="number" placeholder="30" />
            )}

            <FormField name="reminderDaysBefore" label="Remind me (days before due)" type="number" min="0" max="30" />

            <div className="mb-4">
              <label className="block text-sm font-medium text-ink mb-2">Split equally between</label>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {members.map((m) => {
                  const id = m.user._id || m.user;
                  return (
                    <label key={id} className="flex items-center gap-2 text-sm text-ink">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(id)}
                        onChange={() => toggleParticipant(id)}
                        className="accent-settle"
                      />
                      {m.user.name || 'Member'}
                    </label>
                  );
                })}
              </div>
            </div>

            <Button type="submit" loading={isSubmitting}>
              Create recurring bill
            </Button>
          </Form>
        )}
      </Formik>
    </Modal>
  );
}
