import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { recurringBillApi } from '../../services/recurringBillApi';

const extractErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Something went wrong. Please try again.';

export const fetchRecurringBills = createAsyncThunk(
  'recurringBills/fetchAll',
  async (groupId, { rejectWithValue }) => {
    try {
      const { data } = await recurringBillApi.list(groupId);
      return data.data.bills;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const createRecurringBill = createAsyncThunk(
  'recurringBills/create',
  async ({ groupId, payload }, { rejectWithValue }) => {
    try {
      const { data } = await recurringBillApi.create(groupId, payload);
      return data.data.bill;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const deleteRecurringBill = createAsyncThunk(
  'recurringBills/delete',
  async ({ groupId, billId }, { rejectWithValue }) => {
    try {
      await recurringBillApi.remove(groupId, billId);
      return billId;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const setRecurringBillStatus = createAsyncThunk(
  'recurringBills/setStatus',
  async ({ groupId, billId, isActive }, { dispatch, rejectWithValue }) => {
    try {
      await recurringBillApi.setStatus(groupId, billId, isActive);
      dispatch(fetchRecurringBills(groupId));
      return billId;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

export const generateNow = createAsyncThunk(
  'recurringBills/generateNow',
  async ({ groupId, billId }, { dispatch, rejectWithValue }) => {
    try {
      const { data } = await recurringBillApi.generateNow(groupId, billId);
      dispatch(fetchRecurringBills(groupId));
      return data.data.expense;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  }
);

const initialState = {
  items: [],
  status: 'idle',
  error: null,
};

const recurringBillSlice = createSlice({
  name: 'recurringBills',
  initialState,
  reducers: {
    clearRecurringBillError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchRecurringBills.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchRecurringBills.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchRecurringBills.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(createRecurringBill.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(deleteRecurringBill.fulfilled, (state, action) => {
        state.items = state.items.filter((b) => b._id !== action.payload);
      });
  },
});

export const { clearRecurringBillError } = recurringBillSlice.actions;
export default recurringBillSlice.reducer;
