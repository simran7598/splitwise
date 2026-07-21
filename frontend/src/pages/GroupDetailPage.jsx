import { useEffect, useState, lazy, Suspense } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Formik, Form } from 'formik';
import * as Yup from 'yup';
import { ArrowLeft, Copy, UserPlus, Crown, LogOut, Trash2, ShieldCheck, Plus } from 'lucide-react';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import FormField from '../components/FormField';
import Button from '../components/Button';
import AddExpenseModal from '../components/AddExpenseModal';
import ExpenseList from '../components/ExpenseList';
import BalancesPanel from '../components/BalancesPanel';
import SettleUpPanel from '../components/SettleUpPanel';
import WalletPanel from '../components/WalletPanel';
import RecurringBillsList from '../components/RecurringBillsList';
import AddRecurringBillModal from '../components/AddRecurringBillModal';
const AnalyticsPanel = lazy(() => import('../components/AnalyticsPanel'));
import {
  fetchGroupDetail,
  clearCurrentGroup,
  inviteMember,
  removeMember,
  promoteMember,
  leaveGroup,
  deleteGroup,
  fetchJoinRequests,
  approveJoinRequest,
  rejectJoinRequest,
} from '../redux/slices/groupSlice';
import { fetchExpenses, fetchBalances } from '../redux/slices/expenseSlice';
import { fetchSimplifiedDebts, fetchSettlementHistory } from '../redux/slices/debtSlice';
import { fetchRecurringBills } from '../redux/slices/recurringBillSlice';

const InviteSchema = Yup.object({
  email: Yup.string().trim().email('Enter a valid email').required('Email is required'),
});

const TABS = [
  { key: 'expenses', label: 'Expenses' },
  { key: 'recurring', label: 'Recurring' },
  { key: 'balances', label: 'Balances' },
  { key: 'settle', label: 'Settle Up' },
  { key: 'wallet', label: 'Wallet' },
  { key: 'analytics', label: 'Analytics' },
  { key: 'members', label: 'Members' },
];

export default function GroupDetailPage() {
  const { groupId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentGroup: group, currentGroupStatus, joinRequests } = useSelector((state) => state.groups);
  const { items: expenses, balances } = useSelector((state) => state.expenses);
  const { items: recurringBills } = useSelector((state) => state.recurringBills);
  const { user } = useSelector((state) => state.auth);

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [recurringModalOpen, setRecurringModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('expenses');

  useEffect(() => {
    dispatch(fetchGroupDetail(groupId));
    dispatch(fetchExpenses(groupId));
    dispatch(fetchBalances(groupId));
    return () => dispatch(clearCurrentGroup());
  }, [dispatch, groupId]);

  const isAdmin = group?.members?.some((m) => (m.user._id || m.user) === user?.id && m.role === 'admin');

  useEffect(() => {
    if (activeTab === 'balances') dispatch(fetchBalances(groupId));
    if (activeTab === 'expenses') dispatch(fetchExpenses(groupId));
    if (activeTab === 'recurring') dispatch(fetchRecurringBills(groupId));
    if (activeTab === 'settle') {
      dispatch(fetchSimplifiedDebts(groupId));
      dispatch(fetchSettlementHistory(groupId));
    }
  }, [activeTab, dispatch, groupId]);

  useEffect(() => {
    if (isAdmin) dispatch(fetchJoinRequests(groupId));
  }, [isAdmin, dispatch, groupId]);

  const handleInvite = async (values, { setSubmitting, resetForm }) => {
    try {
      await dispatch(inviteMember({ groupId, email: values.email })).unwrap();
      toast.success('Invitation sent');
      resetForm();
      setInviteModalOpen(false);
    } catch (err) {
      toast.error(err || 'Could not send invitation');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyInviteLink = () => {
    const link = `${window.location.origin}/join/${group.inviteCode}`;
    navigator.clipboard.writeText(link);
    toast.success('Invite link copied');
  };

  const handleRemoveMember = async (memberId, memberName) => {
    if (!window.confirm(`Remove ${memberName} from this group?`)) return;
    try {
      await dispatch(removeMember({ groupId, userId: memberId })).unwrap();
      toast.success('Member removed');
    } catch (err) {
      toast.error(err || 'Could not remove member');
    }
  };

  const handlePromote = async (memberId, currentRole) => {
    const newRole = currentRole === 'admin' ? 'member' : 'admin';
    try {
      await dispatch(promoteMember({ groupId, userId: memberId, role: newRole })).unwrap();
      toast.success(`Role updated to ${newRole}`);
    } catch (err) {
      toast.error(err || 'Could not update role');
    }
  };

  const handleLeave = async () => {
    if (!window.confirm('Are you sure you want to leave this group?')) return;
    try {
      await dispatch(leaveGroup(groupId)).unwrap();
      toast.success('Left the group');
      navigate('/groups');
    } catch (err) {
      toast.error(err || 'Could not leave group');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('This will permanently delete the group for everyone. Continue?')) return;
    try {
      await dispatch(deleteGroup(groupId)).unwrap();
      toast.success('Group deleted');
      navigate('/groups');
    } catch (err) {
      toast.error(err || 'Could not delete group');
    }
  };

  const handleApprove = async (requestId) => {
    try {
      await dispatch(approveJoinRequest({ groupId, requestId })).unwrap();
      toast.success('Request approved');
    } catch (err) {
      toast.error(err || 'Could not approve request');
    }
  };

  const handleReject = async (requestId) => {
    try {
      await dispatch(rejectJoinRequest({ groupId, requestId })).unwrap();
      toast.success('Request rejected');
    } catch (err) {
      toast.error(err || 'Could not reject request');
    }
  };

  if (currentGroupStatus === 'loading' || !group) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-10">
        <p className="text-ink-soft text-sm">Loading group...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <Link to="/groups" className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink mb-6">
        <ArrowLeft size={16} />
        Back to groups
      </Link>

      <div className="flex items-start justify-between mb-8">
        <div>
          <p className="font-mono-tab text-xs tracking-widest uppercase text-settle mb-1">{group.category}</p>
          <h1 className="font-display text-3xl text-ink mb-1">{group.name}</h1>
          {group.description && <p className="text-ink-soft text-sm">{group.description}</p>}
        </div>
      </div>

      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-1 bg-paper-raised border border-hairline rounded-lg p-1">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeTab === tab.key ? 'bg-settle text-paper' : 'text-ink-soft hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {activeTab === 'expenses' && (
          <Button variant="gold" className="w-auto px-4 flex items-center gap-2" onClick={() => setExpenseModalOpen(true)}>
            <Plus size={16} />
            Add expense
          </Button>
        )}
        {activeTab === 'recurring' && (
          <Button variant="gold" className="w-auto px-4 flex items-center gap-2" onClick={() => setRecurringModalOpen(true)}>
            <Plus size={16} />
            Add recurring bill
          </Button>
        )}
      </div>

      {activeTab === 'expenses' && <ExpenseList groupId={groupId} expenses={expenses} />}

      {activeTab === 'recurring' && (
        <RecurringBillsList groupId={groupId} bills={recurringBills} isAdmin={isAdmin} />
      )}

      {activeTab === 'balances' && <BalancesPanel balances={balances} members={group.members} />}

      {activeTab === 'settle' && <SettleUpPanel groupId={groupId} members={group.members} />}

      {activeTab === 'wallet' && <WalletPanel groupId={groupId} isAdmin={isAdmin} />}

      {activeTab === 'analytics' && (
        <Suspense fallback={<p className="text-ink-soft text-sm py-8">Loading analytics...</p>}>
          <AnalyticsPanel groupId={groupId} currency={group.defaultCurrency} />
        </Suspense>
      )}

      {activeTab === 'members' && (
        <>
          {isAdmin && joinRequests?.length > 0 && (
            <div className="mb-6 bg-gold/10 border border-gold/30 rounded-xl p-4">
              <p className="text-sm font-medium text-ink mb-3 flex items-center gap-1.5">
                <ShieldCheck size={16} className="text-gold" />
                Pending join requests ({joinRequests.length})
              </p>
              <div className="space-y-2">
                {joinRequests.map((req) => (
                  <div key={req._id} className="flex items-center justify-between bg-paper-raised rounded-lg px-3 py-2">
                    <span className="text-sm text-ink">{req.user?.name || req.user}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleApprove(req._id)}
                        className="text-xs font-medium bg-settle text-paper px-3 py-1 rounded-lg hover:brightness-95"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleReject(req._id)}
                        className="text-xs font-medium text-ink-soft px-3 py-1 rounded-lg border border-hairline hover:bg-paper"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-paper-raised rounded-xl border border-hairline p-5 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg text-ink">
                Members <span className="text-ink-soft text-sm font-body">({group.members.length})</span>
              </h2>
              {isAdmin && (
                <button
                  onClick={() => setInviteModalOpen(true)}
                  className="flex items-center gap-1.5 text-xs font-medium text-settle hover:underline"
                >
                  <UserPlus size={14} />
                  Invite by email
                </button>
              )}
            </div>

            <div className="space-y-3">
              {group.members.map((member) => {
                const memberUser = member.user;
                const memberId = memberUser._id || memberUser;
                const memberName = memberUser.name || 'Member';
                const isSelf = memberId === user?.id;

                return (
                  <div key={memberId} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar name={memberName} url={memberUser.avatar?.url} />
                      <div>
                        <p className="text-sm text-ink font-medium">
                          {memberName} {isSelf && <span className="text-ink-soft font-normal">(you)</span>}
                        </p>
                        <p className="text-xs text-ink-soft">{memberUser.email}</p>
                      </div>
                      {member.role === 'admin' && (
                        <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider font-mono-tab text-gold bg-gold/10 px-2 py-0.5 rounded">
                          <Crown size={10} />
                          Admin
                        </span>
                      )}
                    </div>
                    {isAdmin && !isSelf && (
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => handlePromote(memberId, member.role)}
                          className="text-xs text-ink-soft hover:text-settle"
                        >
                          {member.role === 'admin' ? 'Demote' : 'Make admin'}
                        </button>
                        <button
                          onClick={() => handleRemoveMember(memberId, memberName)}
                          className="text-xs text-owe hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {isAdmin && (
            <div className="bg-paper-raised rounded-xl border border-hairline p-5 mb-6">
              <h2 className="font-display text-lg text-ink mb-3">Invite link</h2>
              <p className="text-sm text-ink-soft mb-3">
                Anyone with this link can {group.settings?.requireApprovalToJoin ? 'request to join' : 'join instantly'}.
              </p>
              <button
                onClick={handleCopyInviteLink}
                className="flex items-center gap-2 text-sm font-mono-tab bg-paper border border-hairline rounded-lg px-3 py-2 hover:border-settle/40 transition-colors w-full justify-between"
              >
                <span className="truncate">{`${window.location.origin}/join/${group.inviteCode}`}</span>
                <Copy size={14} className="shrink-0 text-ink-soft" />
              </button>
            </div>
          )}

          <div className="flex gap-3">
            {isAdmin ? (
              <button onClick={handleDelete} className="flex items-center gap-1.5 text-sm text-owe hover:underline">
                <Trash2 size={14} />
                Delete group
              </button>
            ) : (
              <button onClick={handleLeave} className="flex items-center gap-1.5 text-sm text-owe hover:underline">
                <LogOut size={14} />
                Leave group
              </button>
            )}
          </div>
        </>
      )}

      <Modal open={inviteModalOpen} onClose={() => setInviteModalOpen(false)} title="Invite by email">
        <Formik initialValues={{ email: '' }} validationSchema={InviteSchema} onSubmit={handleInvite}>
          {({ isSubmitting }) => (
            <Form>
              <FormField name="email" label="Email address" type="email" placeholder="friend@example.com" />
              <Button type="submit" loading={isSubmitting}>
                Send invitation
              </Button>
            </Form>
          )}
        </Formik>
      </Modal>

      <AddExpenseModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        groupId={groupId}
        members={group.members}
        groupCurrency={group.defaultCurrency}
      />

      <AddRecurringBillModal
        open={recurringModalOpen}
        onClose={() => setRecurringModalOpen(false)}
        groupId={groupId}
        members={group.members}
      />
    </div>
  );
}
