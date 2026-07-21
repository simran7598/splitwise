import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Mail, Users, Plus, ArrowRight } from 'lucide-react';
import Button from '../components/Button';
import GroupCard from '../components/GroupCard';
import { logoutUser } from '../redux/slices/authSlice';
import { fetchMyGroups, fetchPendingInvites, acceptInvite, rejectInvite } from '../redux/slices/groupSlice';

const RECENT_GROUPS_LIMIT = 6;

export default function DashboardPage() {
  const { user } = useSelector((state) => state.auth);
  const { items: groups, status, pendingInvites } = useSelector((state) => state.groups);
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(fetchMyGroups());
    dispatch(fetchPendingInvites());
  }, [dispatch]);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    toast.success('Signed out');
  };

  const handleAccept = async (invitationId) => {
    try {
      await dispatch(acceptInvite(invitationId)).unwrap();
      toast.success('Joined the group');
    } catch (err) {
      toast.error(err || 'Could not accept invite');
    }
  };

  const handleReject = async (invitationId) => {
    try {
      await dispatch(rejectInvite(invitationId)).unwrap();
      toast.success('Invitation declined');
    } catch (err) {
      toast.error(err || 'Could not decline invite');
    }
  };

  const recentGroups = groups.slice(0, RECENT_GROUPS_LIMIT);
  const isLoading = status === 'loading' && groups.length === 0;

  return (
    <div className="min-h-screen bg-paper px-6 py-10">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-start justify-between mb-8">
          <div>
            <p className="font-mono-tab text-xs tracking-widest uppercase text-settle mb-2">Dashboard</p>
            <h1 className="font-display text-3xl text-ink mb-1">Welcome, {user?.name?.split(' ')[0]}</h1>
            <p className="text-ink-soft text-sm">{user?.email}</p>
          </div>
          <div className="max-w-[140px] shrink-0">
            <Button variant="ghost" onClick={handleLogout}>
              Sign out
            </Button>
          </div>
        </div>

        {pendingInvites.length > 0 && (
          <div className="mb-8 space-y-2">
            {pendingInvites.map((invite) => (
              <div
                key={invite._id}
                className="flex items-center justify-between bg-settle-soft border border-settle/20 rounded-xl px-4 py-3"
              >
                <div className="flex items-center gap-2 text-sm text-ink">
                  <Mail size={16} className="text-settle" />
                  <span>
                    <strong>{invite.invitedBy?.name}</strong> invited you to join <strong>{invite.group?.name}</strong>
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleAccept(invite._id)}
                    className="text-xs font-medium bg-settle text-paper px-3 py-1.5 rounded-lg hover:brightness-95"
                  >
                    Accept
                  </button>
                  <button
                    onClick={() => handleReject(invite._id)}
                    className="text-xs font-medium text-ink-soft px-3 py-1.5 rounded-lg border border-hairline hover:bg-paper"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl text-ink">Your groups</h2>
          {groups.length > 0 && (
            <Link
              to="/groups"
              className="text-sm font-medium text-settle hover:underline inline-flex items-center gap-1"
            >
              View all
              <ArrowRight size={14} />
            </Link>
          )}
        </div>

        {isLoading ? (
          <p className="text-ink-soft text-sm">Loading your groups...</p>
        ) : groups.length === 0 ? (
          <div className="receipt-edge bg-paper-raised rounded-b-2xl border border-hairline border-t-0 p-8 text-center">
            <Users size={28} className="mx-auto text-ink-soft mb-3" />
            <p className="font-display text-xl text-ink mb-2">No groups yet</p>
            <p className="text-ink-soft text-sm mb-6">
              Create a group to start splitting expenses, tracking a shared wallet, and settling up.
            </p>
            <div className="max-w-[200px] mx-auto">
              <Link to="/groups">
                <Button variant="gold" className="flex items-center justify-center gap-2">
                  <Plus size={16} />
                  Create a group
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentGroups.map((group) => (
              <GroupCard key={group._id} group={group} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
