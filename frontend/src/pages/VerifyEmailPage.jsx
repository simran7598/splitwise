import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import LedgerCard from '../components/LedgerCard';
import Button from '../components/Button';
import { verifyEmail, resendOtp } from '../redux/slices/authSlice';

const OTP_LENGTH = 6;

export default function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const email = location.state?.email || '';
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(''));
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const inputsRef = useRef([]);

  useEffect(() => {
    if (!email) navigate('/register');
  }, [email, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...digits];
    next[index] = value.slice(-1);
    setDigits(next);
    if (value && index < OTP_LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    setDigits(pasted.split('').concat(Array(OTP_LENGTH).fill('')).slice(0, OTP_LENGTH));
    inputsRef.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const otp = digits.join('');
    if (otp.length !== OTP_LENGTH) {
      toast.error('Enter the full 6-digit code');
      return;
    }
    setLoading(true);
    try {
      await dispatch(verifyEmail({ email, otp })).unwrap();
      toast.success('Email verified! You can now sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(err || 'Invalid or expired code');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await dispatch(resendOtp({ email })).unwrap();
      toast.success('A new code has been sent to your email.');
      setCooldown(30);
    } catch (err) {
      toast.error(err || 'Could not resend code');
    } finally {
      setResending(false);
    }
  };

  return (
    <LedgerCard
      eyebrow="One step left"
      title="Verify your email"
      subtitle={email ? `Enter the 6-digit code sent to ${email}` : 'Enter the 6-digit code sent to your email'}
      footer={
        <span>
          Wrong email?{' '}
          <Link to="/register" className="text-settle font-medium hover:underline">
            Go back
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit}>
        <div className="flex justify-between gap-2 mb-6" onPaste={handlePaste}>
          {digits.map((digit, i) => (
            <input
              key={i}
              ref={(el) => (inputsRef.current[i] = el)}
              value={digit}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              inputMode="numeric"
              maxLength={1}
              className="w-11 h-13 py-3 text-center text-xl font-mono-tab rounded-lg border border-hairline bg-paper focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
            />
          ))}
        </div>
        <Button type="submit" loading={loading}>
          Verify email
        </Button>
        <button
          type="button"
          onClick={handleResend}
          disabled={resending || cooldown > 0}
          className="w-full mt-3 text-xs text-ink-soft hover:text-settle disabled:opacity-50 disabled:hover:text-ink-soft"
        >
          {cooldown > 0 ? `Resend code in ${cooldown}s` : resending ? 'Sending...' : "Didn't get a code? Resend"}
        </button>
      </form>
    </LedgerCard>
  );
}
