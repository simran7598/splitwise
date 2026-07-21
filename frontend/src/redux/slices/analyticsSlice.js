import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { analyticsApi } from '../../services/analyticsApi';

const extractErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Something went wrong. Please try again.';

export const fetchDashboard = createAsyncThunk('analytics/fetchDashboard', async (groupId, { rejectWithValue }) => {
  try {
    const { data } = await analyticsApi.getDashboard(groupId);
    return data.data;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const fetchBudgetRecommendations = createAsyncThunk(
  'analytics/fetchBudgetRecommendations',
  async (groupId, { rejectWithValue }) => {
    try {
      const { data } = await analyticsApi.getBudgetRecommendations(groupId);
      return data.data.recommendations;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

const initialState = {
  dashboard: null,
  status: 'idle',
  recommendations: [],
  recommendationsStatus: 'idle',
  error: null,
};

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {
    clearAnalyticsError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboard.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchDashboard.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.dashboard = action.payload;
      })
      .addCase(fetchDashboard.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchBudgetRecommendations.pending, (state) => {
        state.recommendationsStatus = 'loading';
      })
      .addCase(fetchBudgetRecommendations.fulfilled, (state, action) => {
        state.recommendationsStatus = 'succeeded';
        state.recommendations = action.payload;
      })
      .addCase(fetchBudgetRecommendations.rejected, (state, action) => {
        state.recommendationsStatus = 'failed';
        state.error = action.payload;
      });
  },
});

export const { clearAnalyticsError } = analyticsSlice.actions;
export default analyticsSlice.reducer;
