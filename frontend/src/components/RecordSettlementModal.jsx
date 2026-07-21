import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import toast from 'react-hot-toast';
import { useDispatch } from 'react-redux';
import Modal from './Modal';
import FormField from './FormField';
import Button from './Button';
import { recordSettlement } from '../redux/slices/debtSlice';

const Schema = Yup.object({
  amount: Yup.number().typeError('Enter a valid number').positive('Must be greater than zero').required('Amount is required'),
  method: Yup.string().oneOf(['cash', 'bank_transfer', 'upi', 'other']).required(),
});

export default function RecordSettlementModal({ open, onClose, groupId, transaction, members }) {
  const dispatch = useDispatch();

  if (!transaction) return null;

  const nameFor = (userId) => {
    const m = members.find((m) => (m.user._id || m.user) === userId);
    return m?.user?.name || 'Member';
  };

  const handleSubmit = async (values, { setSubmitting }) => {
    try {
      await dispatch(
        recordSettlement({
          groupId,
          payload: {
            payer: transaction.from,
            payee: transaction.to,
            amount: Number(values.amount),
            method: values.method,
            note: values.note,
          },
        })
      ).unwrap();
      toast.success('Payment recorded');
      onClose();
    } catch (err) {
      toast.error(err || 'Could not record payment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Record a payment">
      <p className="text-sm text-ink-soft mb-4">
        <span className="font-medium text-ink">{nameFor(transaction.from)}</span> pays{' '}
        <span className="font-medium text-ink">{nameFor(transaction.to)}</span>
      </p>
      <Formik
        initialValues={{ amount: transaction.amount, method: 'cash', note: '' }}
        validationSchema={Schema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting }) => (
          <Form>
            <FormField name="amount" label="Amount" type="number" step="0.01" />
            <div className="mb-4">
              <label className="block text-sm font-medium text-ink mb-1.5">Payment method</label>
              <Field
                as="select"
                name="method"
                className="w-full rounded-lg border border-hairline bg-paper px-3.5 py-2.5 text-ink focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
              >
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="upi">UPI</option>
                <option value="other">Other</option>
              </Field>
            </div>
            <FormField name="note" label="Note (optional)" placeholder="e.g. Paid via GPay" />
            <Button type="submit" loading={isSubmitting}>
              Confirm payment
            </Button>
          </Form>
        )}
      </Formik>
    </Modal>
  );
}
