import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import { useReadContract, useSendTransaction, useActiveAccount, useContractEvents } from "thirdweb/react";
import { getContract, prepareContractCall, toTokens } from "thirdweb";
import { motion } from "motion/react";
import { client } from "../client";
import { activeChain, FACTORY_ADDRESS } from "../constants";
import HeaderBanner from "../assets/images/regenerated_image_1781147128823.png";
import RocketLaunchImage from "../assets/images/rocketlaunch.png";

const factoryContract = getContract({
  client,
  chain: activeChain,
  address: FACTORY_ADDRESS,
});

function formatArgs(args: any) {
  if (!args) return "";
  if (typeof args !== "object") return String(args);
  
  let str = "";
  for (const key of Object.keys(args)) {
    if (isNaN(Number(key))) { 
      const value = args[key];
      let displayValue = "";
      if (typeof value === "bigint") {
         if (value > 1_000_000_000n) displayValue = Number(toTokens(value, 18)).toFixed(4); // assuming eth scale
         else displayValue = value.toString();
      } else if (typeof value === "string" && value.startsWith("0x")) {
         displayValue = value.slice(0, 6) + ".." + value.slice(-4);
      } else {
         displayValue = String(value);
      }
      str += ` ${key.toUpperCase()}: ${displayValue} |`;
    }
  }
  return str.replace(/ \|$/, '');
}

function TokenEventListener({ address, onNewEvent }: { address: string; onNewEvent: (address: string, evt: any) => void }) {
  const contract = getContract({ client, chain: activeChain, address });
  const { data: events } = useContractEvents({ contract });

  useEffect(() => {
    if (events && events.length > 0) {
      events.forEach((evt: any) => onNewEvent(address, evt));
    }
  }, [events, address, onNewEvent]);
  
  return null;
}

function RecentActivityFeed({ tokens }: { tokens: readonly string[] | undefined }) {
  const watchTokens = useMemo(() => {
    if (!tokens) return [];
    return [...tokens].reverse().slice(0, 5);
  }, [tokens]);

  const [feedItems, setFeedItems] = useState<{id: string; hash: string; evtName: string; args: any; blockNumber: bigint; token: string}[]>([]);
  const processedEventIds = useRef(new Set<string>());

  const handleEvent = useCallback((address: string, evt: any) => {
    if (!evt.eventName || !evt.transactionHash) return;
    const id = `${evt.transactionHash}-${evt.logIndex}`;
    
    if (processedEventIds.current.has(id)) return;
    processedEventIds.current.add(id);
    
    setFeedItems(prev => {
      const newItems = [{
        id,
        hash: evt.transactionHash,
        evtName: evt.eventName,
        args: evt.args,
        blockNumber: evt.blockNumber || 0n,
        token: address
      }, ...prev];
      
      newItems.sort((a,b) => Number(b.blockNumber) - Number(a.blockNumber));
      return newItems.slice(0, 50);
    });
  }, []);

  return (
    <section>
      <h2 className="text-2xl font-bold mb-6 font-mono border-b border-border pb-2 flex items-center gap-2">
        <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
        &gt; LIVE_NETWORK_FEED
      </h2>
      
      <div className="bg-card/50 border border-primary/20 rounded-xl p-4 shadow-[0_0_15px_rgba(34,197,94,0.05)] h-64 overflow-y-auto font-mono text-sm space-y-2">
        {watchTokens.map(t => (
           <TokenEventListener key={t} address={t} onNewEvent={handleEvent} />
        ))}
        
        {feedItems.length > 0 ? (
          feedItems.map((item) => (
             <motion.div 
               key={item.id}
               initial={{ opacity: 0, x: -20 }}
               animate={{ opacity: 1, x: 0 }}
               transition={{ delay: 0.1 }}
               className="border-l-2 border-primary/50 pl-3 py-1.5 text-muted-foreground hover:bg-primary/5 hover:text-primary transition-colors flex flex-col md:flex-row md:gap-4 md:items-center"
             >
                <div className="flex gap-3 whitespace-nowrap">
                  <span className="text-primary/40">[{item.hash.slice(0, 8)}]</span>
                  <span className={item.evtName.toLowerCase().includes('buy') ? "text-[#18f232] font-bold" : item.evtName.toLowerCase().includes('sell') ? "text-destructive font-bold" : "text-primary relative"}>{item.evtName}</span>
                </div>
                <div className="flex-1 opacity-80 overflow-hidden text-ellipsis whitespace-nowrap text-xs">
                  {formatArgs(item.args)}
                </div>
                <div className="text-[10px] bg-background px-2 py-0.5 rounded opacity-50">
                  {item.token.slice(0,6)}..{item.token.slice(-4)}
                </div>
             </motion.div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center h-full opacity-50 space-y-2">
             <div className="animate-pulse">&gt; LISTENING TO BLOCKCHAIN GOSSIP PROTOCOL...</div>
             <div className="text-xs">WAITING FOR NETWORK ACTIVITY ON RECENT POOLS</div>
          </div>
        )}
      </div>
    </section>
  );
}

export default function Home() {
  const account = useActiveAccount();
  const { data: allTokens, isLoading } = useReadContract({
    contract: factoryContract,
    method: "function getAllTokens() view returns (address[])",
    params: [],
  });

  return (
    <div className="space-y-16">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full relative rounded-2xl overflow-hidden border border-primary/20 shadow-[0_0_20px_rgba(34,197,94,0.15)]"
      >
        <img 
          src={HeaderBanner} 
          alt="SukiSukiPumpPump Header Banner" 
          className="w-full h-auto object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background/90 to-transparent pointer-events-none" />
      </motion.div>

      <motion.section 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card border border-primary/20 rounded-2xl p-8 shadow-[0_0_15px_rgba(34,197,94,0.1)] flex flex-col md:flex-row gap-8 items-center"
      >
        <div className="flex-1 relative z-10 w-full md:max-w-md lg:max-w-xl">
          <h2 className="text-3xl font-bold mb-6 text-primary drop-shadow-[0_0_8px_rgba(34,197,94,0.5)]">
            // LAUNCH_TOKEN
          </h2>
          {account ? (
            <LaunchTokenForm />
          ) : (
            <p className="text-muted-foreground font-mono">
              &gt; SYSTEM_LOCKED: PLEASE CONNECT WALLET TO INITIATE SEQUENCE.
            </p>
          )}
        </div>
        
        <div className="w-full md:w-1/3 max-w-[300px] aspect-square bg-background/50 border border-dashed border-primary/30 rounded-xl relative overflow-hidden group flex items-center justify-center transition-all hover:bg-primary/5 hover:border-primary/50 cursor-pointer">
          <div className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,rgba(34,197,94,0.05)_50%,transparent_75%,transparent_100%)] bg-[length:10px_10px] pointer-events-none opacity-50" />
          <img src={RocketLaunchImage} alt="Rocket Launch" className="w-full h-full object-cover z-10 relative pointer-events-none group-hover:scale-105 transition-transform duration-500" />
          <div className="absolute inset-0 ring-1 ring-inset ring-primary/20 rounded-xl pointer-events-none z-20" />
        </div>
      </motion.section>

      <RecentActivityFeed tokens={allTokens} />

      <section className="relative">
        <div className="flex justify-between items-start mb-6 border-b border-border pb-2">
          <h2 className="text-2xl font-bold font-mono">
            &gt; ACTIVE_POOLS
          </h2>
          <div className="w-12 h-12 rounded border border-primary/30 flex items-center justify-center overflow-hidden bg-primary/5 shadow-[0_0_10px_rgba(34,197,94,0.1)]">
             <img src={RocketLaunchImage} alt="frame" className="w-full h-full object-cover opacity-60" />
          </div>
        </div>
        {isLoading ? (
          <div className="animate-pulse space-y-4">
            <div className="h-32 bg-muted/50 rounded-xl w-full border border-border"></div>
            <div className="h-32 bg-muted/50 rounded-xl w-full border border-border"></div>
          </div>
        ) : allTokens && allTokens.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {allTokens.map((address, idx) => (
              <TokenCard key={address} address={address} index={idx} />
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground font-mono">&gt; NO DATA FOUND IN DEPLOYMENT REGISTRY.</p>
        )}
      </section>
    </div>
  );
}

function LaunchTokenForm() {
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  
  const { mutate: sendTransaction, isPending, error } = useSendTransaction();

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !symbol) return;
    
    try {
      const tx = prepareContractCall({
        contract: factoryContract,
        method: "function launchToken(string name, string symbol) returns (address)",
        params: [name, symbol],
      });
      
      sendTransaction(tx, {
        onSuccess: () => {
          setName("");
          setSymbol("");
        },
        onError: (err) => {
          console.error(err);
        }
      });
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <form onSubmit={handleLaunch} className="space-y-6 max-w-md">
      <div className="space-y-2">
        <label htmlFor="name" className="block text-sm font-mono text-muted-foreground">
          &gt; TOKEN_NAME
        </label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Suki Coin"
          className="w-full px-4 py-3 bg-background border border-border rounded-lg text-foreground font-mono focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          required
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="symbol" className="block text-sm font-mono text-muted-foreground">
          &gt; TICKER_SYMBOL
        </label>
        <input
          id="symbol"
          type="text"
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          placeholder="e.g., SUKI"
          className="w-full px-4 py-3 bg-background border border-border rounded-lg text-foreground font-mono focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          required
        />
      </div>
      
      {error && <p className="text-destructive text-sm font-mono border-l-2 border-destructive pl-2">{error.message}</p>}
      
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        type="submit"
        disabled={isPending}
        className="w-full px-4 py-3 bg-primary text-primary-foreground font-bold font-mono rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-[0_0_10px_rgba(34,197,94,0.3)] hover:shadow-[0_0_20px_rgba(34,197,94,0.5)] uppercase tracking-wider"
      >
        {isPending ? "> EXECUTING_DEPLOYMENT..." : "> INITIALIZE_DEPLOYMENT"}
      </motion.button>
    </form>
  );
}

function TokenCard({ address, index }: { address: string; index: number }) {
  const tokenContract = getContract({
    client,
    chain: activeChain,
    address,
  });

  const { data: name } = useReadContract({
    contract: tokenContract,
    method: "function name() view returns (string)",
  });

  const { data: symbol } = useReadContract({
    contract: tokenContract,
    method: "function symbol() view returns (string)",
  });

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.05 }}
    >
      <Link to={`/${address}`}>
        <div className="bg-card border border-border hover:border-primary transition-colors rounded-xl p-6 shadow-sm group h-full relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-primary/5 rounded-bl-full group-hover:bg-primary/20 transition-colors pointer-events-none" />
          
          <h3 className="text-xl font-bold group-hover:text-primary transition-colors tracking-tight flex items-center justify-between">
            {name || "Loading..."}
            <span className="text-muted-foreground text-sm font-mono bg-muted px-2 py-0.5 rounded ml-2">
              ${symbol || "..."}
            </span>
          </h3>
          <p className="text-xs font-mono text-muted-foreground mt-4 truncate bg-background p-2 rounded border border-border">
            {address}
          </p>
        </div>
      </Link>
    </motion.div>
  );
}
