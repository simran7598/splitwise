import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-paper px-4 text-center">
      <p className="font-mono-tab text-6xl text-owe mb-4">404</p>
      <h1 className="font-display text-2xl text-ink mb-2">This ledger entry doesn't exist</h1>
      <p className="text-ink-soft text-sm mb-6">The page you're looking for was moved, deleted, or never existed.</p>
      <Link to="/" className="text-settle font-medium hover:underline">
        Back to safety
      </Link>
    </div>
  );
}
