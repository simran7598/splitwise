import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Users } from 'lucide-react';
import LedgerCard from '../components/LedgerCard';
import Button from '../components/Button';
import { groupApi } from '../services/groupApi';

export default function JoinGroupPage() {
  const { inviteCode } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, bootstrapped } = useSelector((state) => state.auth);

  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    groupApi
      .getGroupPreview(inviteCode)
      .then(({ data }) => setPreview(data.data.group))
      .catch((err) => setError(err.response?.data?.message || 'This invite link is invalid or has expired'))
      .finally(() => setLoading(false));
  }, [inviteCode]);

  const handleJoin = async () => {
    if (!bootstrapped) return;
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/join/${inviteCode}` } });
      return;
    }
    setJoining(true);
    try {
      const { data } = await groupApi.joinViaLink(inviteCode);
      toast.success(data.message);
      navigate(data.data?.group ? `/groups/${data.data.group._id}` : '/groups');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not join group');
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <span className="h-6 w-6 rounded-full border-2 border-ink border-t-transparent animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <LedgerCard eyebrow="Invite link" title="Can't open this invite">
        <p className="text-sm text-ink-soft">{error}</p>
      </LedgerCard>
    );
  }

  return (
    <LedgerCard eyebrow="You're invited" title={preview.name} subtitle={preview.description || 'Join this group to start splitting expenses.'}>
      <div className="flex items-center gap-1.5 text-sm text-ink-soft mb-6">
        <Users size={16} />
        <span>{preview.memberCount} member{preview.memberCount === 1 ? '' : 's'}</span>
      </div>
      <Button onClick={handleJoin} loading={joining}>
        {preview.requireApprovalToJoin ? 'Request to join' : 'Join group'}
      </Button>
    </LedgerCard>
  );
}
