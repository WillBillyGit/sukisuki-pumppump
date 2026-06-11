import { defineChain } from "thirdweb";

export const FACTORY_ADDRESS = "0xBD94E8F79ef1B2dF56408F1f9bc8Ff6E1f30Fd15";

const rpcUrl = import.meta.env.VITE_ALCHEMY_RPC_URL || "https://base.publicnode.com";

export const activeChain = defineChain({ id: 8453, rpc: rpcUrl });
