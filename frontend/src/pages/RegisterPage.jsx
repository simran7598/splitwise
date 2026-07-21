import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Formik, Form } from 'formik';
import * as Yup from 'yup';
import toast from 'react-hot-toast';
import { useDispatch } from 'react-redux';
import LedgerCard from '../components/LedgerCard';
import FormField from '../components/FormField';
import Button from '../components/Button';
import { registerUser } from '../redux/slices/authSlice';

const RegisterSchema = Yup.object({
  name: Yup.string().trim().min(2, 'Name is too short').max(60, 'Name is too long').required('Name is required'),
  email: Yup.string().trim().email('Enter a valid email').required('Email is required'),
  password: Yup.string()
    .min(8, 'At least 8 characters')
    .matches(/[A-Z]/, 'Add an uppercase letter')
    .matches(/\d/, 'Add a number')
    .required('Password is required'),
});

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (values, { setSubmitting }) => {
    setLoading(true);
    try {
      await dispatch(registerUser(values)).unwrap();
      toast.success('Account created. Check your email for the OTP.');
      navigate('/verify-email', { state: { email: values.email } });
    } catch (err) {
      toast.error(err || 'Registration failed');
    } finally {
      setLoading(false);
      setSubmitting(false);
    }
  };

  return (
    <LedgerCard
      eyebrow="New Ledger"
      title="Create your account"
      subtitle="Start splitting expenses with your groups."
      footer={
        <span>
          Already have an account?{' '}
          <Link to="/login" className="text-settle font-medium hover:underline">
            Sign in
          </Link>
        </span>
      }
    >
      <Formik
        initialValues={{ name: '', email: '', password: '' }}
        validationSchema={RegisterSchema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting }) => (
          <Form>
            <FormField name="name" label="Full name" placeholder="Jane Doe" autoComplete="name" />
            <FormField name="email" label="Email address" type="email" placeholder="jane@example.com" autoComplete="email" />
            <FormField name="password" label="Password" type="password" placeholder="At least 8 characters" autoComplete="new-password" />
            <div className="mt-6">
              <Button type="submit" loading={loading || isSubmitting}>
                Create account
              </Button>
            </div>
          </Form>
        )}
      </Formik>
    </LedgerCard>
  );
}
