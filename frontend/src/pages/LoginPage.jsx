import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Formik, Form } from 'formik';
import * as Yup from 'yup';
import toast from 'react-hot-toast';
import { useDispatch } from 'react-redux';
import LedgerCard from '../components/LedgerCard';
import FormField from '../components/FormField';
import Button from '../components/Button';
import { loginUser } from '../redux/slices/authSlice';

const LoginSchema = Yup.object({
  email: Yup.string().trim().email('Enter a valid email').required('Email is required'),
  password: Yup.string().required('Password is required'),
});

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (values, { setSubmitting }) => {
    setLoading(true);
    try {
      await dispatch(loginUser(values)).unwrap();
      toast.success('Welcome back!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err || 'Login failed');
    } finally {
      setLoading(false);
      setSubmitting(false);
    }
  };

  return (
    <LedgerCard
      eyebrow="Welcome back"
      title="Sign in"
      subtitle="Settle up and keep your groups in balance."
      footer={
        <span>
          New to SplitWise++?{' '}
          <Link to="/register" className="text-settle font-medium hover:underline">
            Create an account
          </Link>
        </span>
      }
    >
      <Formik initialValues={{ email: '', password: '' }} validationSchema={LoginSchema} onSubmit={handleSubmit}>
        {({ isSubmitting }) => (
          <Form>
            <FormField name="email" label="Email address" type="email" placeholder="jane@example.com" autoComplete="email" />
            <FormField name="password" label="Password" type="password" placeholder="Your password" autoComplete="current-password" />
            <div className="flex justify-end mb-4 -mt-2">
              <Link to="/forgot-password" className="text-xs text-ink-soft hover:text-settle hover:underline">
                Forgot password?
              </Link>
            </div>
            <Button type="submit" loading={loading || isSubmitting}>
              Sign in
            </Button>
          </Form>
        )}
      </Formik>
    </LedgerCard>
  );
}
