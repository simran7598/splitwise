import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { ShieldCheck, Ban, CheckCircle2, Search } from 'lucide-react';
import Avatar from '../components/Avatar';
import Button from '../components/Button';
import {
  fetchAdminAnalytics,
  fetchAdminUsers,
  blockUser,
  unblockUser,
  fetchAdminGroups,
  suspendGroup,
  unsuspendGroup,
  fetchAdminReports,
  resolveReport,
  dismissReport,
  fetchActivityLog,
  fetchSettings,
  updateSetting,
} from '../redux/slices/adminSlice';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'users', label: 'Users' },
  { key: 'groups', label: 'Groups' },
  { key: 'reports', label: 'Reports' },
  { key: 'settings', label: 'Settings' },
  { key: 'activity', label: 'Activity Log' },
];

export default function AdminPage() {
  const dispatch = useDispatch();
  const { analytics, users, groups, reports, activityLog, settings } = useSelector((state) => state.admin);
  const [activeTab, setActiveTab] = useState('overview');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (activeTab === 'overview') dispatch(fetchAdminAnalytics());
    if (activeTab === 'users') dispatch(fetchAdminUsers({ search }));
    if (activeTab === 'groups') dispatch(fetchAdminGroups({ search }));
    if (activeTab === 'reports') dispatch(fetchAdminReports({ status: 'pending' }));
    if (activeTab === 'settings') dispatch(fetchSettings());
    if (activeTab === 'activity') dispatch(fetchActivityLog());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, dispatch]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (activeTab === 'users') dispatch(fetchAdminUsers({ search }));
    if (activeTab === 'groups') dispatch(fetchAdminGroups({ search }));
  };

  const handleBlockToggle = async (userId, isBlocked) => {
    try {
      if (isBlocked) {
        await dispatch(unblockUser(userId)).unwrap();
        toast.success('User unblocked');
      } else {
        const reason = window.prompt('Reason for blocking (optional):') || '';
        await dispatch(blockUser({ userId, reason })).unwrap();
        toast.success('User blocked');
      }
    } catch (err) {
      toast.error(err || 'Action failed');
    }
  };

  const handleSuspendToggle = async (groupId, isArchived) => {
    try {
      if (isArchived) {
        await dispatch(unsuspendGroup(groupId)).unwrap();
        toast.success('Group unsuspended');
      } else {
        const reason = window.prompt('Reason for suspending (optional):') || '';
        await dispatch(suspendGroup({ groupId, reason })).unwrap();
        toast.success('Group suspended');
      }
    } catch (err) {
      toast.error(err || 'Action failed');
    }
  };

  const handleResolve = async (reportId) => {
    try {
      await dispatch(resolveReport({ reportId, resolutionNote: 'Resolved by admin' })).unwrap();
      toast.success('Report resolved');
    } catch (err) {
      toast.error(err || 'Action failed');
    }
  };

  const handleDismiss = async (reportId) => {
    try {
      await dispatch(dismissReport({ reportId, resolutionNote: 'Dismissed by admin' })).unwrap();
      toast.success('Report dismissed');
    } catch (err) {
      toast.error(err || 'Action failed');
    }
  };

  const handleToggleSetting = async (key, currentValue) => {
    try {
      await dispatch(updateSetting({ key, value: !currentValue })).unwrap();
      toast.success('Setting updated');
    } catch (err) {
      toast.error(err || 'Could not update setting');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <div className="flex items-center gap-2 mb-8">
        <ShieldCheck size={22} className="text-settle" />
        <div>
          <p className="font-mono-tab text-xs tracking-widest uppercase text-settle mb-1">Platform Admin</p>
          <h1 className="font-display text-3xl text-ink">Admin Dashboard</h1>
        </div>
      </div>

      <div className="flex items-center gap-1 bg-paper-raised border border-hairline rounded-lg p-1 mb-6 w-fit overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === tab.key ? 'bg-settle text-paper' : 'text-ink-soft hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            ['Total users', analytics.totalUsers],
            ['Total groups', analytics.totalGroups],
            ['Total expenses', analytics.totalExpenses],
            ['Expense volume', analytics.expenseVolume.toFixed(2)],
            ['Successful payments', analytics.totalSuccessfulPayments],
            ['New users (30d)', analytics.newUsersLast30Days],
            ['New groups (30d)', analytics.newGroupsLast30Days],
            ['Blocked users', analytics.blockedUsers],
          ].map(([label, value]) => (
            <div key={label} className="bg-paper-raised rounded-xl border border-hairline p-4">
              <p className="text-xs text-ink-soft uppercase tracking-wide mb-1">{label}</p>
              <p className="font-display text-2xl text-ink">{value}</p>
            </div>
          ))}
        </div>
      )}

      {(activeTab === 'users' || activeTab === 'groups') && (
        <form onSubmit={handleSearch} className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={activeTab === 'users' ? 'Search by name or email...' : 'Search by group name...'}
              className="w-full rounded-lg border border-hairline bg-paper pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
            />
          </div>
          <Button type="submit" className="w-auto px-4">
            Search
          </Button>
        </form>
      )}

      {activeTab === 'users' && (
        <div className="space-y-2">
          {users.items.map((u) => (
            <div key={u._id} className="flex items-center justify-between bg-paper-raised rounded-xl border border-hairline px-4 py-3">
              <div className="flex items-center gap-3">
                <Avatar name={u.name} url={u.avatar?.url} size={32} />
                <div>
                  <p className="text-sm text-ink font-medium">
                    {u.name}{' '}
                    <span className="text-[10px] uppercase tracking-wider text-ink-soft font-mono-tab">{u.role}</span>
                  </p>
                  <p className="text-xs text-ink-soft">{u.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {u.isBlocked && <span className="text-[10px] uppercase text-owe font-mono-tab">Blocked</span>}
                {u.role !== 'platform_admin' && (
                  <button
                    onClick={() => handleBlockToggle(u._id, u.isBlocked)}
                    className={`text-xs font-medium px-3 py-1.5 rounded-lg flex items-center gap-1 ${
                      u.isBlocked ? 'bg-settle text-paper' : 'bg-owe-soft text-owe'
                    }`}
                  >
                    {u.isBlocked ? <CheckCircle2 size={13} /> : <Ban size={13} />}
                    {u.isBlocked ? 'Unblock' : 'Block'}
                  </button>
                )}
              </div>
            </div>
          ))}
          {users.items.length === 0 && <p className="text-sm text-ink-soft py-8 text-center">No users found.</p>}
        </div>
      )}

      {activeTab === 'groups' && (
        <div className="space-y-2">
          {groups.items.map((g) => (
            <div key={g._id} className="flex items-center justify-between bg-paper-raised rounded-xl border border-hairline px-4 py-3">
              <div>
                <p className="text-sm text-ink font-medium">{g.name}</p>
                <p className="text-xs text-ink-soft">
                  {g.members?.length || 0} members &middot; created by {g.createdBy?.name}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {g.settings?.isArchived && <span className="text-[10px] uppercase text-owe font-mono-tab">Suspended</span>}
                <button
                  onClick={() => handleSuspendToggle(g._id, g.settings?.isArchived)}
                  className={`text-xs font-medium px-3 py-1.5 rounded-lg flex items-center gap-1 ${
                    g.settings?.isArchived ? 'bg-settle text-paper' : 'bg-owe-soft text-owe'
                  }`}
                >
                  {g.settings?.isArchived ? <CheckCircle2 size={13} /> : <Ban size={13} />}
                  {g.settings?.isArchived ? 'Unsuspend' : 'Suspend'}
                </button>
              </div>
            </div>
          ))}
          {groups.items.length === 0 && <p className="text-sm text-ink-soft py-8 text-center">No groups found.</p>}
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="space-y-2">
          {reports.items.map((r) => (
            <div key={r._id} className="bg-paper-raised rounded-xl border border-hairline px-4 py-3">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="text-sm text-ink font-medium">
                    {r.reason} &middot; reported by {r.reportedBy?.name}
                  </p>
                  <p className="text-xs text-ink-soft">
                    Target: {r.targetType === 'user' ? r.targetUser?.name : r.targetGroup?.name}
                  </p>
                  {r.description && <p className="text-xs text-ink-soft mt-1">{r.description}</p>}
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => handleResolve(r._id)}
                    className="text-xs font-medium bg-settle text-paper px-3 py-1.5 rounded-lg"
                  >
                    Resolve
                  </button>
                  <button
                    onClick={() => handleDismiss(r._id)}
                    className="text-xs font-medium text-ink-soft px-3 py-1.5 rounded-lg border border-hairline"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          ))}
          {reports.items.length === 0 && <p className="text-sm text-ink-soft py-8 text-center">No pending reports.</p>}
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="space-y-2">
          {settings.map((s) => (
            <div key={s.key} className="flex items-center justify-between bg-paper-raised rounded-xl border border-hairline px-4 py-3">
              <div>
                <p className="text-sm text-ink font-medium">{s.key}</p>
                <p className="text-xs text-ink-soft">{s.description}</p>
              </div>
              {typeof s.value === 'boolean' ? (
                <button
                  onClick={() => handleToggleSetting(s.key, s.value)}
                  className={`text-xs font-medium px-3 py-1.5 rounded-lg ${
                    s.value ? 'bg-settle text-paper' : 'bg-paper border border-hairline text-ink-soft'
                  }`}
                >
                  {s.value ? 'Enabled' : 'Disabled'}
                </button>
              ) : (
                <span className="font-mono-tab text-sm text-ink">{String(s.value)}</span>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTab === 'activity' && (
        <div className="space-y-2">
          {activityLog.items.map((log) => (
            <div key={log._id} className="flex items-center justify-between bg-paper-raised rounded-xl border border-hairline px-4 py-3">
              <div>
                <p className="text-sm text-ink">
                  <span className="font-medium">{log.admin?.name}</span> &middot;{' '}
                  <span className="text-ink-soft">{log.action.replace(/_/g, ' ')}</span>
                </p>
                <p className="text-[10px] text-ink-soft uppercase tracking-wide font-mono-tab">
                  {new Date(log.createdAt).toLocaleString()}
                </p>
              </div>
            </div>
          ))}
          {activityLog.items.length === 0 && <p className="text-sm text-ink-soft py-8 text-center">No activity yet.</p>}
        </div>
      )}
    </div>
  );
}
