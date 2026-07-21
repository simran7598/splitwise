import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { expenseApi } from '../../services/expenseApi';

const extractErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Something went wrong. Please try again.';

export const fetchExpenses = createAsyncThunk('expenses/fetchExpenses', async (groupId, { rejectWithValue }) => {
  try {
    const { data } = await expenseApi.listExpenses(groupId);
    return data.data;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const fetchBalances = createAsyncThunk('expenses/fetchBalances', async (groupId, { rejectWithValue }) => {
  try {
    const { data } = await expenseApi.getGroupBalances(groupId);
    return data.data.balances;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error));
  }
});

export const createExpense = createAsyncThunk(
  'expenses/createExpense',
  async ({ groupId, payload }, { rejectWithValue }) => {
    try {
      const { data } = await expenseApi.createExpense(groupId, payload);
      return data.data.expense;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const deleteExpense = createAsyncThunk(
  'expenses/deleteExpense',
  async ({ groupId, expenseId }, { rejectWithValue }) => {
    try {
      await expenseApi.deleteExpense(groupId, expenseId);
      return expenseId;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const fetchExpenseDetail = createAsyncThunk(
  'expenses/fetchExpenseDetail',
  async ({ groupId, expenseId }, { rejectWithValue }) => {
    try {
      const { data } = await expenseApi.getExpense(groupId, expenseId);
      return data.data.expense;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const addComment = createAsyncThunk(
  'expenses/addComment',
  async ({ groupId, expenseId, text }, { rejectWithValue }) => {
    try {
      const { data } = await expenseApi.addComment(groupId, expenseId, text);
      return data.data.expense;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

const initialState = {
  items: [],
  total: 0,
  status: 'idle',
  error: null,
  balances: [],
  balancesStatus: 'idle',
  currentExpense: null,
  currentExpenseStatus: 'idle',
};

const expenseSlice = createSlice({
  name: 'expenses',
  initialState,
  reducers: {
    clearExpenseError(state) {
      state.error = null;
    },
    clearCurrentExpense(state) {
      state.currentExpense = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchExpenses.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchExpenses.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload.items;
        state.total = action.payload.total;
      })
      .addCase(fetchExpenses.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchBalances.pending, (state) => {
        state.balancesStatus = 'loading';
      })
      .addCase(fetchBalances.fulfilled, (state, action) => {
        state.balancesStatus = 'succeeded';
        state.balances = action.payload;
      })
      .addCase(fetchBalances.rejected, (state, action) => {
        state.balancesStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(createExpense.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
      })
      .addCase(deleteExpense.fulfilled, (state, action) => {
        state.items = state.items.filter((e) => e._id !== action.payload);
      })
      .addCase(fetchExpenseDetail.pending, (state) => {
        state.currentExpenseStatus = 'loading';
      })
      .addCase(fetchExpenseDetail.fulfilled, (state, action) => {
        state.currentExpenseStatus = 'succeeded';
        state.currentExpense = action.payload;
      })
      .addCase(fetchExpenseDetail.rejected, (state, action) => {
        state.currentExpenseStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(addComment.fulfilled, (state, action) => {
        state.currentExpense = action.payload;
      });
  },
});

export const { clearExpenseError, clearCurrentExpense } = expenseSlice.actions;
export default expenseSlice.reducer;
