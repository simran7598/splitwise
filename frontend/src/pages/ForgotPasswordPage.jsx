import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Formik, Form } from 'formik';
import * as Yup from 'yup';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import LedgerCard from '../components/LedgerCard';
import FormField from '../components/FormField';
import Button from '../components/Button';
import { forgotPassword } from '../redux/slices/authSlice';

const Schema = Yup.object({
  email: Yup.string().trim().email('Enter a valid email').required('Email is required'),
});

export default function ForgotPasswordPage() {
  const dispatch = useDispatch();
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (values) => {
    setLoading(true);
    try {
      await dispatch(forgotPassword(values)).unwrap();
      setSent(true);
    } catch (err) {
      toast.error(err || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <LedgerCard
      eyebrow="Account recovery"
      title="Reset your password"
      subtitle={sent ? undefined : "We'll email you a link to get back in."}
      footer={
        <Link to="/login" className="text-settle font-medium hover:underline">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="rounded-lg bg-settle-soft border border-settle/20 px-4 py-3 text-sm text-ink">
          If an account exists for that email, a reset link is on its way. Check your inbox (and spam folder).
        </div>
      ) : (
        <Formik initialValues={{ email: '' }} validationSchema={Schema} onSubmit={handleSubmit}>
          {({ isSubmitting }) => (
            <Form>
              <FormField name="email" label="Email address" type="email" placeholder="jane@example.com" autoComplete="email" />
              <Button type="submit" loading={loading || isSubmitting} className="mt-2">
                Send reset link
              </Button>
            </Form>
          )}
        </Formik>
      )}
    </LedgerCard>
  );
}
