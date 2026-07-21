import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { debtApi } from '../../services/debtApi';

const extractErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Something went wrong. Please try again.';

export const fetchSimplifiedDebts = createAsyncThunk(
  'debts/fetchSimplifiedDebts',
  async (groupId, { rejectWithValue }) => {
    try {
      const { data } = await debtApi.getSimplifiedDebts(groupId);
      return data.data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const fetchSettlementHistory = createAsyncThunk(
  'debts/fetchSettlementHistory',
  async (groupId, { rejectWithValue }) => {
    try {
      const { data } = await debtApi.listSettlements(groupId);
      return data.data.settlements;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const recordSettlement = createAsyncThunk(
  'debts/recordSettlement',
  async ({ groupId, payload }, { dispatch, rejectWithValue }) => {
    try {
      const { data } = await debtApi.recordSettlement(groupId, payload);
      // Refresh derived state after recording a payment
      dispatch(fetchSimplifiedDebts(groupId));
      dispatch(fetchSettlementHistory(groupId));
      return data.data.settlement;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

const initialState = {
  transactions: [],
  balances: [],
  status: 'idle',
  history: [],
  historyStatus: 'idle',
  error: null,
};

const debtSlice = createSlice({
  name: 'debts',
  initialState,
  reducers: {
    clearDebtError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSimplifiedDebts.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchSimplifiedDebts.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.transactions = action.payload.transactions;
        state.balances = action.payload.balances;
      })
      .addCase(fetchSimplifiedDebts.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchSettlementHistory.pending, (state) => {
        state.historyStatus = 'loading';
      })
      .addCase(fetchSettlementHistory.fulfilled, (state, action) => {
        state.historyStatus = 'succeeded';
        state.history = action.payload;
      })
      .addCase(fetchSettlementHistory.rejected, (state, action) => {
        state.historyStatus = 'failed';
        state.error = action.payload;
      });
  },
});

export const { clearDebtError } = debtSlice.actions;
export default debtSlice.reducer;
