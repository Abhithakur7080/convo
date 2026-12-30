"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Provider } from "react-redux";
import { Toaster } from "react-hot-toast";
import { store } from "@/redux/store";
import { useAppSelector } from "@/redux/hooks";
import { chatSelector } from "@/redux/chatSlice";
import { AuthContextProvider } from "@/config/AuthContext";
import { useRealtimeEvents } from "@/hooks/useRealtimeEvents";
import { ThemeProvider } from "@/components/ThemeProvider";
import CallProvider from "@/components/CallProvider";
import InviteKeyImporter from "@/components/InviteKeyImporter";
import NavRail from "@/components/NavRail";

const AUTH_ROUTES = new Set(["/login", "/register"]);
const FULL_PAGE_ROUTES = new Set(["/privacy", "/terms"]);

const RealtimeEventsBridge = () => {
  useRealtimeEvents();
  return null;
};

const AppFrame = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname();
  const { mobileChatOpen } = useAppSelector(chatSelector);
  const isAuthPage = AUTH_ROUTES.has(pathname);
  const isFullPage = FULL_PAGE_ROUTES.has(pathname);
  const isChatsRoute = pathname === "/";

  if (isFullPage) {
    return (
      <div className="min-h-dvh w-screen overflow-y-auto bg-wa-backdrop">
        {children}
      </div>
    );
  }

  if (isAuthPage) {
    return (
      <div className="relative min-h-dvh w-screen overflow-y-auto bg-wa-backdrop">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-72 overflow-hidden"
        >
          <svg
            viewBox="0 0 1440 300"
            preserveAspectRatio="none"
            className="h-full w-full"
            fill="none"
          >
            <defs>
              <linearGradient id="authWaveGrad" x1="0" y1="0" x2="1440" y2="280" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#0ea5a0" />
                <stop offset="50%" stopColor="#00a884" />
                <stop offset="100%" stopColor="#007a63" />
              </linearGradient>
            </defs>
            {/* Soft secondary layered wave */}
            <path
              d="M0,0 H1440 V252 C1220,298 1020,204 760,248 C500,292 260,208 0,244 Z"
              fill="#008f76"
              fillOpacity="0.24"
            />
            {/* Primary seamless gradient wave */}
            <path
              d="M0,0 H1440 V232 C1240,278 1020,188 760,232 C500,276 260,192 0,228 Z"
              fill="url(#authWaveGrad)"
            />
          </svg>
        </div>
        <div className="relative z-10 min-h-dvh w-full">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh w-full max-w-full flex-col-reverse overflow-hidden bg-wa-sidebar pt-[env(safe-area-inset-top)] sm:flex-row sm:pt-0">
      <div className={isChatsRoute && mobileChatOpen ? "hidden sm:block" : "contents"}>
        <NavRail />
      </div>
      <main
        className={
          isChatsRoute
            ? "min-h-0 min-w-0 flex-1 overflow-hidden"
            : "min-h-0 min-w-0 flex-1 overflow-y-auto"
        }
      >
        {children}
      </main>
    </div>
  );
};

interface ProvidersProps {
  children: ReactNode;
}

const Providers = ({ children }: ProvidersProps) => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            gcTime: 5 * 60 * 1000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>
          <AuthContextProvider>
            <RealtimeEventsBridge />
            <InviteKeyImporter />
            <CallProvider>
              <AppFrame>{children}</AppFrame>
            </CallProvider>
            <Toaster
              position="top-center"
              toastOptions={{
                className:
                  "!bg-card !text-foreground !border !border-border !shadow-lg",
              }}
            />
          </AuthContextProvider>
        </Provider>
      </QueryClientProvider>
    </ThemeProvider>
  );
};

export default Providers;
