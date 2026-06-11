import { createThirdwebClient } from "thirdweb";

// Extract the thirdweb client id from environment variables.
// You must set VITE_THIRDWEB_CLIENT_ID in your .env file
// @ts-ignore
export const client = createThirdwebClient({
  clientId: (import.meta as any).env?.VITE_THIRDWEB_CLIENT_ID || "b372f88325dc012eb4a05f9ac3afaa57", // fallback
});
