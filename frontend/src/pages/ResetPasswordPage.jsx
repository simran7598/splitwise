import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Formik, Form } from 'formik';
import * as Yup from 'yup';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import LedgerCard from '../components/LedgerCard';
import FormField from '../components/FormField';
import Button from '../components/Button';
import { resetPassword } from '../redux/slices/authSlice';

const Schema = Yup.object({
  password: Yup.string()
    .min(8, 'At least 8 characters')
    .matches(/[A-Z]/, 'Add an uppercase letter')
    .matches(/\d/, 'Add a number')
    .required('Password is required'),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref('password')], 'Passwords must match')
    .required('Please confirm your password'),
});

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (values) => {
    if (!token) {
      toast.error('Reset link is missing its token. Please request a new one.');
      return;
    }
    setLoading(true);
    try {
      await dispatch(resetPassword({ token, password: values.password })).unwrap();
      toast.success('Password reset. Please sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(err || 'Reset link is invalid or has expired');
    } finally {
      setLoading(false);
    }
  };

  return (
    <LedgerCard
      eyebrow="Account recovery"
      title="Set a new password"
      subtitle="Choose something you haven't used before."
      footer={
        <Link to="/login" className="text-settle font-medium hover:underline">
          Back to sign in
        </Link>
      }
    >
      <Formik initialValues={{ password: '', confirmPassword: '' }} validationSchema={Schema} onSubmit={handleSubmit}>
        {({ isSubmitting }) => (
          <Form>
            <FormField name="password" label="New password" type="password" placeholder="At least 8 characters" autoComplete="new-password" />
            <FormField name="confirmPassword" label="Confirm new password" type="password" placeholder="Re-enter password" autoComplete="new-password" />
            <Button type="submit" loading={loading || isSubmitting} className="mt-2">
              Reset password
            </Button>
          </Form>
        )}
      </Formik>
    </LedgerCard>
  );
}
