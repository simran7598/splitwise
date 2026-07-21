import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { adminApi } from '../../services/adminApi';

const extractErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Something went wrong. Please try again.';

export const fetchAdminAnalytics = createAsyncThunk('admin/fetchAnalytics', async (_, { rejectWithValue }) => {
  try {
    const { data } = await adminApi.getAnalytics();
    return data.data;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const fetchAdminUsers = createAsyncThunk('admin/fetchUsers', async (params, { rejectWithValue }) => {
  try {
    const { data } = await adminApi.listUsers(params);
    return data.data;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const blockUser = createAsyncThunk(
  'admin/blockUser',
  async ({ userId, reason }, { dispatch, rejectWithValue }) => {
    try {
      await adminApi.blockUser(userId, reason);
      dispatch(fetchAdminUsers());
      return userId;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const unblockUser = createAsyncThunk(
  'admin/unblockUser',
  async (userId, { dispatch, rejectWithValue }) => {
    try {
      await adminApi.unblockUser(userId);
      dispatch(fetchAdminUsers());
      return userId;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const changeUserRole = createAsyncThunk(
  'admin/changeUserRole',
  async ({ userId, role }, { dispatch, rejectWithValue }) => {
    try {
      await adminApi.changeUserRole(userId, role);
      dispatch(fetchAdminUsers());
      return userId;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const fetchAdminGroups = createAsyncThunk('admin/fetchGroups', async (params, { rejectWithValue }) => {
  try {
    const { data } = await adminApi.listGroups(params);
    return data.data;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const suspendGroup = createAsyncThunk(
  'admin/suspendGroup',
  async ({ groupId, reason }, { dispatch, rejectWithValue }) => {
    try {
      await adminApi.suspendGroup(groupId, reason);
      dispatch(fetchAdminGroups());
      return groupId;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const unsuspendGroup = createAsyncThunk(
  'admin/unsuspendGroup',
  async (groupId, { dispatch, rejectWithValue }) => {
    try {
      await adminApi.unsuspendGroup(groupId);
      dispatch(fetchAdminGroups());
      return groupId;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const fetchAdminReports = createAsyncThunk('admin/fetchReports', async (params, { rejectWithValue }) => {
  try {
    const { data } = await adminApi.listReports(params);
    return data.data;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const resolveReport = createAsyncThunk(
  'admin/resolveReport',
  async ({ reportId, resolutionNote }, { dispatch, rejectWithValue }) => {
    try {
      await adminApi.resolveReport(reportId, resolutionNote);
      dispatch(fetchAdminReports({ status: 'pending' }));
      return reportId;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const dismissReport = createAsyncThunk(
  'admin/dismissReport',
  async ({ reportId, resolutionNote }, { dispatch, rejectWithValue }) => {
    try {
      await adminApi.dismissReport(reportId, resolutionNote);
      dispatch(fetchAdminReports({ status: 'pending' }));
      return reportId;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const fetchActivityLog = createAsyncThunk('admin/fetchActivityLog', async (params, { rejectWithValue }) => {
  try {
    const { data } = await adminApi.listActivityLog(params);
    return data.data;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const fetchSettings = createAsyncThunk('admin/fetchSettings', async (_, { rejectWithValue }) => {
  try {
    const { data } = await adminApi.getSettings();
    return data.data.settings;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const updateSetting = createAsyncThunk(
  'admin/updateSetting',
  async ({ key, value }, { dispatch, rejectWithValue }) => {
    try {
      await adminApi.updateSetting(key, value);
      dispatch(fetchSettings());
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

const initialState = {
  analytics: null,
  users: { items: [], total: 0 },
  groups: { items: [], total: 0 },
  reports: { items: [], total: 0 },
  activityLog: { items: [], total: 0 },
  settings: [],
  status: 'idle',
  error: null,
};

const adminSlice = createSlice({
  name: 'admin',
  initialState,
  reducers: {
    clearAdminError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAdminAnalytics.fulfilled, (state, action) => {
        state.analytics = action.payload;
      })
      .addCase(fetchAdminUsers.fulfilled, (state, action) => {
        state.users = action.payload;
      })
      .addCase(fetchAdminGroups.fulfilled, (state, action) => {
        state.groups = action.payload;
      })
      .addCase(fetchAdminReports.fulfilled, (state, action) => {
        state.reports = action.payload;
      })
      .addCase(fetchActivityLog.fulfilled, (state, action) => {
        state.activityLog = action.payload;
      })
      .addCase(fetchSettings.fulfilled, (state, action) => {
        state.settings = action.payload;
      })
      .addMatcher(
        (action) => action.type.startsWith('admin/') && action.type.endsWith('/rejected'),
        (state, action) => {
          state.error = action.payload;
        }
      );
  },
});

export const { clearAdminError } = adminSlice.actions;
export default adminSlice.reducer;
