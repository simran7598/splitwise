import { useState } from 'react';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import Modal from './Modal';
import Button from './Button';
import StripeCardForm from './StripeCardForm';
import { manualRecharge, fetchWallet } from '../redux/slices/walletSlice';
import { paymentApi } from '../services/paymentApi';
import { loadRazorpayScript } from '../utils/razorpayLoader';

const STRIPE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const RAZORPAY_KEY = import.meta.env.VITE_RAZORPAY_KEY_ID;

const stripePromise = STRIPE_KEY && !STRIPE_KEY.includes('replace_with') ? loadStripe(STRIPE_KEY) : null;

const METHODS = [
  { key: 'cash', label: 'Cash / manual' },
  { key: 'card', label: 'Card (Stripe)' },
  { key: 'razorpay', label: 'UPI (Razorpay)' },
];

export default function RechargeModal({ open, onClose, groupId, userName }) {
  const dispatch = useDispatch();
  const [method, setMethod] = useState('cash');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [clientSecret, setClientSecret] = useState(null);

  const reset = () => {
    setAmount('');
    setNote('');
    setClientSecret(null);
    setMethod('cash');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleCashSubmit = async (e) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return toast.error('Enter a valid amount');
    setLoading(true);
    try {
      await dispatch(manualRecharge({ groupId, payload: { amount: Number(amount), note } })).unwrap();
      toast.success('Wallet recharged');
      handleClose();
    } catch (err) {
      toast.error(err || 'Could not recharge wallet');
    } finally {
      setLoading(false);
    }
  };

  const handleStartStripe = async () => {
    if (!amount || Number(amount) <= 0) return toast.error('Enter a valid amount');
    if (!stripePromise) return toast.error('Stripe is not configured for this deployment yet');
    setLoading(true);
    try {
      const { data } = await paymentApi.createStripeRechargeIntent(groupId, Number(amount));
      setClientSecret(data.data.clientSecret);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not start Stripe payment');
    } finally {
      setLoading(false);
    }
  };

  const handleRazorpay = async () => {
    if (!amount || Number(amount) <= 0) return toast.error('Enter a valid amount');
    if (!RAZORPAY_KEY || RAZORPAY_KEY.includes('replace_with')) {
      return toast.error('Razorpay is not configured for this deployment yet');
    }
    setLoading(true);
    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) throw new Error('Could not load Razorpay checkout');

      const { data } = await paymentApi.createRazorpayRechargeOrder(groupId, Number(amount));
      const { orderId } = data.data;

      const rzp = new window.Razorpay({
        key: RAZORPAY_KEY,
        order_id: orderId,
        name: 'SplitWise++ Enterprise',
        description: 'Wallet recharge',
        prefill: { name: userName },
        handler: async (response) => {
          try {
            await paymentApi.verifyRazorpayPayment(groupId, {
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            toast.success('Payment verified — wallet updated');
            dispatch(fetchWallet(groupId));
            handleClose();
          } catch (err) {
            toast.error(err.response?.data?.message || 'Payment verification failed');
          }
        },
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message || 'Could not start Razorpay checkout');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title="Add money to wallet">
      <div className="flex items-center gap-1 bg-paper border border-hairline rounded-lg p-1 mb-5">
        {METHODS.map((m) => (
          <button
            key={m.key}
            onClick={() => {
              setMethod(m.key);
              setClientSecret(null);
            }}
            className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              method === m.key ? 'bg-settle text-paper' : 'text-ink-soft hover:text-ink'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {!clientSecret && (
        <div className="mb-4">
          <label className="block text-sm font-medium text-ink mb-1.5">Amount</label>
          <input
            type="number"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full rounded-lg border border-hairline bg-paper px-3.5 py-2.5 font-mono-tab focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
          />
        </div>
      )}

      {method === 'cash' && (
        <form onSubmit={handleCashSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-ink mb-1.5">Note (optional)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Cash contribution for the trip"
              className="w-full rounded-lg border border-hairline bg-paper px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
            />
          </div>
          <Button type="submit" loading={loading}>
            Record cash contribution
          </Button>
        </form>
      )}

      {method === 'card' &&
        (clientSecret ? (
          <Elements stripe={stripePromise} options={{ clientSecret }}>
            <StripeCardForm onSuccess={handleClose} />
          </Elements>
        ) : (
          <Button onClick={handleStartStripe} loading={loading}>
            Continue to card details
          </Button>
        ))}

      {method === 'razorpay' && (
        <Button onClick={handleRazorpay} loading={loading}>
          Pay with Razorpay
        </Button>
      )}
    </Modal>
  );
}
