import { createSlice, createAsyncThunk } from "@reduxjs/toolkit"
import api from "../services/api"
import { setAuthToken } from "../services/token"
import * as SecureStore from "expo-secure-store";

export const loginUser = createAsyncThunk(
  "auth/loginUser",
  async (credentials, thunkAPI) => {
    try {
      const res = await api.post("/users/login", credentials)
      await SecureStore.setItemAsync(
        "auth",
        JSON.stringify({
          token: res.data.token,
          user: res.data.user,
        })
      );
      return res.data
    } catch (err) {
      return thunkAPI.rejectWithValue(err.response.data.message)
    }
  }
)

export const loginAdmin = createAsyncThunk(
  "auth/loginAdmin",
  async (credentials, thunkAPI) => {
    try {
      const res = await api.post("/admin/login", credentials)
      return {
        token: res.data.token,
        user: { ...res.data.admin, role: "admin" },
      }
    } catch (err) {
      return thunkAPI.rejectWithValue(err.response.data.message)
    }
  }
)

export const bootstrapAuth = createAsyncThunk(
  "auth/bootstrapAuth",
  async () => {
    const stored = await SecureStore.getItemAsync("auth");

    if (!stored) return null;

    const parsed = JSON.parse(stored);

    setAuthToken(parsed.token);

    return parsed;
  }
);

const authSlice = createSlice({
  name: "auth",
  initialState: {
    token: null,
    user: null,
    loading: true,
    error: null,
  },
  reducers: {
    logout(state) {
      state.token = null
      state.user = null
      state.loading = false;

      SecureStore.deleteItemAsync("auth");
      setAuthToken(null);
    },
    restoreAuth(state, action) {
    state.token = action.payload.token;
    state.user = action.payload.user;
    setAuthToken(action.payload.token);
  },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true
      })
      .addCase(loginUser.fulfilled, (state, action) => {
  state.token = action.payload.token
  state.user = action.payload.user
  state.loading = false;
  setAuthToken(action.payload.token)
})
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(loginAdmin.fulfilled, (state, action) => {
  state.token = action.payload.token
  state.user = action.payload.user
  state.loading = false;
  setAuthToken(action.payload.token)
})
      .addCase(bootstrapAuth.fulfilled, (state, action) => {
        if (action.payload) {
          state.token = action.payload.token;
          state.user = action.payload.user;
        }
        state.loading = false;
      });
  },
})

export const { logout } = authSlice.actions
export default authSlice.reducer
