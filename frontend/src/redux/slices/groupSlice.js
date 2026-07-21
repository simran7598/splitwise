import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { groupApi } from '../../services/groupApi';

const extractErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Something went wrong. Please try again.';

export const fetchMyGroups = createAsyncThunk('groups/fetchMyGroups', async (_, { rejectWithValue }) => {
  try {
    const { data } = await groupApi.listMyGroups();
    return data.data.groups;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const createGroup = createAsyncThunk('groups/createGroup', async (payload, { rejectWithValue }) => {
  try {
    const { data } = await groupApi.createGroup(payload);
    return data.data.group;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const fetchGroupDetail = createAsyncThunk('groups/fetchGroupDetail', async (groupId, { rejectWithValue }) => {
  try {
    const { data } = await groupApi.getGroup(groupId);
    return data.data.group;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const updateGroup = createAsyncThunk('groups/updateGroup', async ({ groupId, payload }, { rejectWithValue }) => {
  try {
    const { data } = await groupApi.updateGroup(groupId, payload);
    return data.data.group;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const deleteGroup = createAsyncThunk('groups/deleteGroup', async (groupId, { rejectWithValue }) => {
  try {
    await groupApi.deleteGroup(groupId);
    return groupId;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const leaveGroup = createAsyncThunk('groups/leaveGroup', async (groupId, { rejectWithValue }) => {
  try {
    await groupApi.leaveGroup(groupId);
    return groupId;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const removeMember = createAsyncThunk('groups/removeMember', async ({ groupId, userId }, { rejectWithValue }) => {
  try {
    const { data } = await groupApi.removeMember(groupId, userId);
    return data.data.group;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const promoteMember = createAsyncThunk(
  'groups/promoteMember',
  async ({ groupId, userId, role }, { rejectWithValue }) => {
    try {
      const { data } = await groupApi.promoteMember(groupId, userId, role);
      return data.data.group;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const inviteMember = createAsyncThunk('groups/inviteMember', async ({ groupId, email }, { rejectWithValue }) => {
  try {
    const { data } = await groupApi.inviteMember(groupId, email);
    return data.data.invitation;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const fetchPendingInvites = createAsyncThunk('groups/fetchPendingInvites', async (_, { rejectWithValue }) => {
  try {
    const { data } = await groupApi.listPendingInvites();
    return data.data.invitations;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const acceptInvite = createAsyncThunk('groups/acceptInvite', async (invitationId, { rejectWithValue }) => {
  try {
    const { data } = await groupApi.acceptInvite(invitationId);
    return { group: data.data.group, invitationId };
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const rejectInvite = createAsyncThunk('groups/rejectInvite', async (invitationId, { rejectWithValue }) => {
  try {
    await groupApi.rejectInvite(invitationId);
    return invitationId;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const fetchJoinRequests = createAsyncThunk('groups/fetchJoinRequests', async (groupId, { rejectWithValue }) => {
  try {
    const { data } = await groupApi.listJoinRequests(groupId);
    return data.data.requests;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const approveJoinRequest = createAsyncThunk(
  'groups/approveJoinRequest',
  async ({ groupId, requestId }, { rejectWithValue }) => {
    try {
      const { data } = await groupApi.approveJoinRequest(groupId, requestId);
      return { group: data.data.group, requestId };
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const rejectJoinRequest = createAsyncThunk(
  'groups/rejectJoinRequest',
  async ({ groupId, requestId }, { rejectWithValue }) => {
    try {
      const { data } = await groupApi.rejectJoinRequest(groupId, requestId);
      return { group: data.data.group, requestId };
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

const initialState = {
  items: [],
  status: 'idle',
  error: null,
  currentGroup: null,
  currentGroupStatus: 'idle',
  pendingInvites: [],
  joinRequests: [],
};

const groupSlice = createSlice({
  name: 'groups',
  initialState,
  reducers: {
    clearGroupError(state) {
      state.error = null;
    },
    clearCurrentGroup(state) {
      state.currentGroup = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyGroups.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchMyGroups.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchMyGroups.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(createGroup.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
      })
      .addCase(fetchGroupDetail.pending, (state) => {
        state.currentGroupStatus = 'loading';
      })
      .addCase(fetchGroupDetail.fulfilled, (state, action) => {
        state.currentGroupStatus = 'succeeded';
        state.currentGroup = action.payload;
      })
      .addCase(fetchGroupDetail.rejected, (state, action) => {
        state.currentGroupStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(updateGroup.fulfilled, (state, action) => {
        state.currentGroup = action.payload;
        const idx = state.items.findIndex((g) => g._id === action.payload._id);
        if (idx !== -1) state.items[idx] = action.payload;
      })
      .addCase(deleteGroup.fulfilled, (state, action) => {
        state.items = state.items.filter((g) => g._id !== action.payload);
        if (state.currentGroup?._id === action.payload) state.currentGroup = null;
      })
      .addCase(leaveGroup.fulfilled, (state, action) => {
        state.items = state.items.filter((g) => g._id !== action.payload);
        if (state.currentGroup?._id === action.payload) state.currentGroup = null;
      })
      .addCase(removeMember.fulfilled, (state, action) => {
        state.currentGroup = action.payload;
      })
      .addCase(promoteMember.fulfilled, (state, action) => {
        state.currentGroup = action.payload;
      })
      .addCase(fetchPendingInvites.fulfilled, (state, action) => {
        state.pendingInvites = action.payload;
      })
      .addCase(acceptInvite.fulfilled, (state, action) => {
        state.pendingInvites = state.pendingInvites.filter((i) => i._id !== action.payload.invitationId);
        state.items.unshift(action.payload.group);
      })
      .addCase(rejectInvite.fulfilled, (state, action) => {
        state.pendingInvites = state.pendingInvites.filter((i) => i._id !== action.payload);
      })
      .addCase(fetchJoinRequests.fulfilled, (state, action) => {
        state.joinRequests = action.payload;
      })
      .addCase(approveJoinRequest.fulfilled, (state, action) => {
        state.currentGroup = action.payload.group;
        state.joinRequests = state.joinRequests.filter((r) => r._id !== action.payload.requestId);
      })
      .addCase(rejectJoinRequest.fulfilled, (state, action) => {
        state.joinRequests = state.joinRequests.filter((r) => r._id !== action.payload.requestId);
      });
  },
});

export const { clearGroupError, clearCurrentGroup } = groupSlice.actions;
export default groupSlice.reducer;
