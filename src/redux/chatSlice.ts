import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { RootState } from "./store";

interface ChatState {
  channelId: string;
  mobileChatOpen: boolean;
}

const initialState: ChatState = {
  channelId: "general",
  mobileChatOpen: false,
};

const chatSlice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    setActiveChannel: (
      state,
      action: PayloadAction<{ channelId: string; openMobile?: boolean }>
    ) => {
      state.channelId = action.payload.channelId;
      state.mobileChatOpen = action.payload.openMobile ?? true;
    },
    closeMobileChat: (state) => {
      state.mobileChatOpen = false;
    },
    closeChat: (state) => {
      state.channelId = "";
      state.mobileChatOpen = false;
    },
  },
});

export const chatReducer = chatSlice.reducer;
export const { setActiveChannel, closeMobileChat, closeChat } =
  chatSlice.actions;
export const chatSelector = (state: RootState) => state.chatReducer;
