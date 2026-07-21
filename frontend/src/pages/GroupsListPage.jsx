import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import toast from 'react-hot-toast';
import { Plus, Mail } from 'lucide-react';
import GroupCard from '../components/GroupCard';
import Modal from '../components/Modal';
import FormField from '../components/FormField';
import Button from '../components/Button';
import {
  fetchMyGroups,
  createGroup,
  fetchPendingInvites,
  acceptInvite,
  rejectInvite,
} from '../redux/slices/groupSlice';

const CreateGroupSchema = Yup.object({
  name: Yup.string().trim().min(2, 'Name is too short').max(80, 'Name is too long').required('Group name is required'),
  description: Yup.string().trim().max(300, 'Keep it under 300 characters'),
  category: Yup.string().oneOf(['trip', 'home', 'couple', 'friends', 'work', 'other']),
});

export default function GroupsListPage() {
  const dispatch = useDispatch();
  const { items, status, pendingInvites } = useSelector((state) => state.groups);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    dispatch(fetchMyGroups());
    dispatch(fetchPendingInvites());
  }, [dispatch]);

  const handleCreate = async (values, { setSubmitting, resetForm }) => {
    try {
      await dispatch(createGroup(values)).unwrap();
      toast.success('Group created');
      resetForm();
      setModalOpen(false);
    } catch (err) {
      toast.error(err || 'Could not create group');
    } finally {
      setSubmitting(false);
    }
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

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="font-mono-tab text-xs tracking-widest uppercase text-settle mb-1">Your Groups</p>
          <h1 className="font-display text-3xl text-ink">Groups</h1>
        </div>
        <Button variant="gold" className="w-auto px-4 flex items-center gap-2" onClick={() => setModalOpen(true)}>
          <Plus size={16} />
          New group
        </Button>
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

      {status === 'loading' && items.length === 0 ? (
        <p className="text-ink-soft text-sm">Loading your groups...</p>
      ) : items.length === 0 ? (
        <div className="text-center py-20">
          <p className="font-display text-xl text-ink mb-2">No groups yet</p>
          <p className="text-ink-soft text-sm mb-6">Create your first group to start splitting expenses.</p>
          <div className="max-w-[200px] mx-auto">
            <Button variant="gold" onClick={() => setModalOpen(true)}>
              Create a group
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((group) => (
            <GroupCard key={group._id} group={group} />
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create a new group">
        <Formik
          initialValues={{ name: '', description: '', category: 'other' }}
          validationSchema={CreateGroupSchema}
          onSubmit={handleCreate}
        >
          {({ isSubmitting }) => (
            <Form>
              <FormField name="name" label="Group name" placeholder="Goa Trip 2026" />
              <FormField name="description" label="Description (optional)" placeholder="What's this group for?" />
              <div className="mb-4">
                <label className="block text-sm font-medium text-ink mb-1.5">Category</label>
                <Field
                  as="select"
                  name="category"
                  className="w-full rounded-lg border border-hairline bg-paper px-3.5 py-2.5 text-ink focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle"
                >
                  <option value="trip">Trip</option>
                  <option value="home">Home</option>
                  <option value="couple">Couple</option>
                  <option value="friends">Friends</option>
                  <option value="work">Work</option>
                  <option value="other">Other</option>
                </Field>
              </div>
              <Button type="submit" loading={isSubmitting}>
                Create group
              </Button>
            </Form>
          )}
        </Formik>
      </Modal>
    </div>
  );
}
