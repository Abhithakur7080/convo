import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { RootState } from "./store";

interface UserUIState {
  searchQuery: string;
}

const initialState: UserUIState = {
  searchQuery: "",
};

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setSearchQuery: (state, action: PayloadAction<string>) => {
      state.searchQuery = action.payload;
    },
  },
});

export const userReducer = userSlice.reducer;
export const { setSearchQuery } = userSlice.actions;
export const userSelector = (state: RootState) => state.userReducer;
