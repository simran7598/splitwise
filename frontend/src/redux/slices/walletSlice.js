import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { walletApi } from '../../services/walletApi';

const extractErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Something went wrong. Please try again.';

export const fetchWallet = createAsyncThunk('wallet/fetchWallet', async (groupId, { rejectWithValue }) => {
  try {
    const { data } = await walletApi.getWallet(groupId);
    return data.data.wallet;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const fetchWalletTransactions = createAsyncThunk(
  'wallet/fetchWalletTransactions',
  async (groupId, { rejectWithValue }) => {
    try {
      const { data } = await walletApi.listTransactions(groupId);
      return data.data.items;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const manualRecharge = createAsyncThunk(
  'wallet/manualRecharge',
  async ({ groupId, payload }, { dispatch, rejectWithValue }) => {
    try {
      const { data } = await walletApi.manualRecharge(groupId, payload);
      dispatch(fetchWalletTransactions(groupId));
      return data.data.wallet;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const withdrawFromWallet = createAsyncThunk(
  'wallet/withdraw',
  async ({ groupId, payload }, { dispatch, rejectWithValue }) => {
    try {
      const { data } = await walletApi.withdraw(groupId, payload);
      dispatch(fetchWalletTransactions(groupId));
      return data.data.wallet;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

const initialState = {
  wallet: null,
  status: 'idle',
  transactions: [],
  transactionsStatus: 'idle',
  error: null,
};

const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    clearWalletError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWallet.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchWallet.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.wallet = action.payload;
      })
      .addCase(fetchWallet.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchWalletTransactions.pending, (state) => {
        state.transactionsStatus = 'loading';
      })
      .addCase(fetchWalletTransactions.fulfilled, (state, action) => {
        state.transactionsStatus = 'succeeded';
        state.transactions = action.payload;
      })
      .addCase(manualRecharge.fulfilled, (state, action) => {
        state.wallet = action.payload;
      })
      .addCase(withdrawFromWallet.fulfilled, (state, action) => {
        state.wallet = action.payload;
      });
  },
});

export const { clearWalletError } = walletSlice.actions;
export default walletSlice.reducer;
