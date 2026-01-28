import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../services/api";

export const createPayPalOrder = createAsyncThunk(
  "payment/createOrder",
  async ({ amount, bookingId }, thunkAPI) => {
    try {
      const res = await api.post("/payment/create-order", {
        amount,
        bookingId,
      });
      return res.data;
    } catch (err) {
      return thunkAPI.rejectWithValue("Failed to create PayPal order");
    }
  }
);

export const capturePayPalOrder = createAsyncThunk(
  "payment/captureOrder",
  async ({ orderID }, thunkAPI) => {
    try {
      const res = await api.post("/payment/capture-order", {
        orderID,
      });
      return res.data;
    } catch (err) {
      return thunkAPI.rejectWithValue("Payment capture failed");
    }
  }
);

const paymentSlice = createSlice({
  name: "payment",
  initialState: {
    order: null,
    loading: false,
    error: null,
  },
  reducers: {
    resetPayment(state) {
      state.order = null;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(createPayPalOrder.pending, (state) => {
        state.loading = true;
      })
      .addCase(createPayPalOrder.fulfilled, (state, action) => {
        state.loading = false;
        state.order = action.payload;
      })
      .addCase(createPayPalOrder.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { resetPayment } = paymentSlice.actions;
export default paymentSlice.reducer;
