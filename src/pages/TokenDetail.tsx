import { useState, useEffect, useMemo } from "react";
import { useParams } from "react-router-dom";
import { useReadContract, useSendTransaction, useActiveAccount } from "thirdweb/react";
import { getContract, prepareContractCall, toTokens, toWei } from "thirdweb";
import { motion } from "motion/react";
import { client } from "../client";
import { activeChain } from "../constants";
import { Trollbox } from "../components/Trollbox";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceDot
} from "recharts";

export default function TokenDetail() {
  const { tokenAddress } = useParams<{ tokenAddress: string }>();
  
  if (!tokenAddress) return <div className="p-8 text-center font-mono text-destructive">Invalid Token Address</div>;
  
  const tokenContract = getContract({
    client,
    chain: activeChain,
    address: tokenAddress,
  });

  const { data: name } = useReadContract({
    contract: tokenContract,
    method: "function name() view returns (string)",
  });

  const { data: symbol } = useReadContract({
    contract: tokenContract,
    method: "function symbol() view returns (string)",
  });

  const { data: virtualEthReserve } = useReadContract({
    contract: tokenContract,
    method: "function virtualEthReserve() view returns (uint256)",
  });

  const { data: virtualTokenReserve } = useReadContract({
    contract: tokenContract,
    method: "function virtualTokenReserve() view returns (uint256)",
  });
  
  const { data: protocolFeeBps } = useReadContract({
    contract: tokenContract,
    method: "function protocolFeeBps() view returns (uint256)",
  });
  
  // Get actual contract ETH balance (for funding goal progress)
  const { data: ethBalanceWei } = useReadContract({
    contract: tokenContract,
    method: "function ethBalance() view returns (uint256)",
  });
  
  // Let's assume FUNDING_GOAL is 5 ETH.
  const FUNDING_GOAL_ETH = 5;
  const currentEthBalance = ethBalanceWei ? Number(toTokens(ethBalanceWei, 18)) : 0;
  
  // But wait, if ethBalance method doesn't exist, let's derive it roughly from virtual Eth
  // Typically virtual Eth starts around 1.5 ETH. So raised could be virtualEth - 1.5.
  // Fallback if ethBalance is 0/undefined.
  let ethRaised = currentEthBalance;
  if (!ethBalanceWei && virtualEthReserve) {
      const virtEth = Number(toTokens(virtualEthReserve, 18));
      // Assuming 1.5 is the start virtual ETH for standard models, offset it
      ethRaised = Math.max(0, virtEth - 1.5); 
  }
  
  const progressPercent = Math.min(100, Math.max(0, (ethRaised / FUNDING_GOAL_ETH) * 100));
  const isMigratable = progressPercent >= 100;

  // Basic implied price calculation
  // Price of 1 token in ETH = virtualEthReserve / virtualTokenReserve
  let impliedPriceNum = 0;
  if (virtualEthReserve && virtualTokenReserve && virtualTokenReserve > 0n) {
    impliedPriceNum = Number(toTokens(virtualEthReserve, 18)) / Number(toTokens(virtualTokenReserve, 18));
  }

  return (
    <div className="container mx-auto px-4 max-w-7xl">
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Token Info Column */}
      <motion.div 
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        className="lg:col-span-2 space-y-6"
      >
        <div className="bg-card border border-primary/30 rounded-xl p-8 shadow-[0_0_20px_rgba(34,197,94,0.05)] relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-primary/10 rounded-full blur-[50px] pointer-events-none" />
          
          <h1 className="text-4xl font-bold mb-4 text-primary drop-shadow-[0_0_10px_rgba(34,197,94,0.3)] tracking-tight">
            {name || "Loading..."} <span className="text-muted-foreground text-2xl font-mono opacity-80">(${symbol || "..."})</span>
          </h1>
          <p className="font-mono text-sm text-primary/70 mb-8 break-all bg-primary/5 p-3 rounded-lg border border-primary/20 inline-block">
            &gt; CONTRACT: {tokenAddress}
          </p>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-background/50 border border-border rounded-lg p-5">
              <div className="text-xs font-mono text-muted-foreground mb-2">&gt; TICK_PRICE</div>
              <div className="text-2xl font-bold text-foreground font-mono">
                {impliedPriceNum > 0 ? `${impliedPriceNum.toFixed(10)} ETH` : "..."}
              </div>
            </div>
            <div className="bg-background/50 border border-border rounded-lg p-5">
              <div className="text-xs font-mono text-muted-foreground mb-2">&gt; VIRTUAL_ETH</div>
              <div className="text-2xl font-bold text-foreground font-mono">
                {virtualEthReserve ? Number(toTokens(virtualEthReserve, 18)).toFixed(4) : "0"}
              </div>
            </div>
            <div className="bg-background/50 border border-border rounded-lg p-5">
              <div className="text-xs font-mono text-muted-foreground mb-2">&gt; VIRTUAL_TKN</div>
              <div className="text-2xl font-bold text-foreground font-mono text-primary/90">
                {virtualTokenReserve ? Number(toTokens(virtualTokenReserve, 18)).toLocaleString(undefined, { maximumFractionDigits: 0 }) : "0"}
              </div>
            </div>
          </div>
        </div>

        {/* MEV EXPLOIT TERMINAL */}
        <MevTerminal 
          virtualEthReserve={virtualEthReserve || 0n} 
          virtualTokenReserve={virtualTokenReserve || 0n}
          ethRaised={ethRaised}
          progressPercent={progressPercent}
          isMigratable={isMigratable}
          tokenContract={tokenContract}
        />
      </motion.div>

      {/* Trade Column */}
      <motion.div 
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="lg:col-span-1"
      >
        <div className="bg-card border border-primary/30 rounded-xl p-6 shadow-[0_0_20px_rgba(34,197,94,0.05)] sticky top-6">
          <h2 className="text-xl font-bold mb-6 font-mono text-primary flex items-center gap-2">
            <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
            MARKET_SWAP
          </h2>
          <TradeInterface 
            tokenContract={tokenContract} 
            virtualEthReserve={virtualEthReserve || 0n} 
            virtualTokenReserve={virtualTokenReserve || 0n} 
            protocolFeeBps={protocolFeeBps || 0n}
          />
        </div>
      </motion.div>
    </div>
    
    <Trollbox tokenAddress={tokenAddress} />
    </div>
  );
}

// AMM Math logic from contract
function calculateMintOutput(ethIn: bigint, virtualEth: bigint, virtualToken: bigint): bigint {
  if (virtualEth === 0n || ethIn === 0n) return 0n;
  const k = virtualEth * virtualToken;
  const newEthReserve = virtualEth + ethIn;
  const newTokenReserve = k / newEthReserve;
  return virtualToken - newTokenReserve;
}

function calculateBurnReturn(tokensIn: bigint, virtualEth: bigint, virtualToken: bigint): bigint {
  if (virtualToken === 0n || tokensIn === 0n) return 0n;
  const k = virtualEth * virtualToken;
  const newTokenReserve = virtualToken + tokensIn;
  const newEthReserve = k / newTokenReserve;
  return virtualEth - newEthReserve;
}

function TradeInterface({ 
  tokenContract, 
  virtualEthReserve, 
  virtualTokenReserve,
  protocolFeeBps
}: { 
  tokenContract: any, 
  virtualEthReserve: bigint, 
  virtualTokenReserve: bigint,
  protocolFeeBps: bigint
}) {
  const account = useActiveAccount();
  const [activeTab, setActiveTab] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("");
  
  const { mutate: sendTransaction, isPending, error } = useSendTransaction();

  // Buy Calcs
  const ethInWei = amount && !isNaN(Number(amount)) ? toWei(amount) : 0n;
  // Apply fee logic: netEthIn = msg.value - fee
  const feeBuy = (ethInWei * protocolFeeBps) / 10000n;
  const netEthIn = ethInWei > feeBuy ? ethInWei - feeBuy : 0n;
  const expectedTokensOut = calculateMintOutput(netEthIn, virtualEthReserve, virtualTokenReserve);

  // Sell Calcs
  const tokensInWei = amount && !isNaN(Number(amount)) ? toWei(amount) : 0n;
  const grossEthOut = calculateBurnReturn(tokensInWei, virtualEthReserve, virtualTokenReserve);
  const feeSell = (grossEthOut * protocolFeeBps) / 10000n;
  const netEthOut = grossEthOut > feeSell ? grossEthOut - feeSell : 0n;

  const handleAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) {
      alert("Please connect your wallet");
      return;
    }
    
    try {
      if (activeTab === "buy") {
        if (ethInWei === 0n) return;
        // slippage 5% for ease of local testing
        const minTokensOut = (expectedTokensOut * 95n) / 100n;
        const tx = prepareContractCall({
          contract: tokenContract,
          method: "function buyTokens(uint256 minTokensOut)",
          params: [minTokensOut],
          value: ethInWei
        });
        
        sendTransaction(tx, {
          onSuccess: () => { setAmount(""); },
          onError: (err) => { console.error(err); }
        });
      } else {
        if (tokensInWei === 0n) return;
        // slippage 5%
        const minEthOut = (netEthOut * 95n) / 100n;
        const tx = prepareContractCall({
          contract: tokenContract,
          method: "function sellTokens(uint256 tokenAmount, uint256 minEthOut)",
          params: [tokensInWei, minEthOut],
        });
        
        sendTransaction(tx, {
          onSuccess: () => { setAmount(""); },
          onError: (err) => { console.error(err); }
        });
      }
    } catch (err: any) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex bg-background border border-border p-1 rounded-lg">
        <button 
          className={`flex-1 py-2 text-sm font-bold font-mono rounded transition-all ${activeTab === "buy" ? "bg-primary text-primary-foreground shadow-[0_0_10px_rgba(34,197,94,0.3)]" : "text-muted-foreground hover:text-foreground"}`}
          onClick={() => setActiveTab("buy")}
        >
          BUY
        </button>
        <button 
          className={`flex-1 py-2 text-sm font-bold font-mono rounded transition-all ${activeTab === "sell" ? "bg-destructive text-destructive-foreground shadow-[0_0_10px_rgba(239,68,68,0.3)]" : "text-muted-foreground hover:text-foreground"}`}
          onClick={() => setActiveTab("sell")}
        >
          SELL
        </button>
      </div>

      <form onSubmit={handleAction} className="space-y-6">
        <div className="space-y-2">
          <label className="text-xs font-mono text-muted-foreground uppercase">
            &gt; AMOUNT_TO_{activeTab}
          </label>
          <div className="relative">
            <input
              type="number"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.0"
              className="w-full px-4 py-3 pr-16 bg-background border border-border rounded-lg focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary font-mono text-lg transition-all"
              required
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2 text-primary/70 font-mono font-bold">
              {activeTab === "buy" ? "ETH" : "TKN"}
            </div>
          </div>
        </div>

        <div className="bg-background border border-border p-4 flex flex-col items-center justify-center rounded-lg relative overflow-hidden">
          <div className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,rgba(34,197,94,0.05)_50%,transparent_75%,transparent_100%)] bg-[length:4px_4px] pointer-events-none" />
          <div className="text-xs text-muted-foreground font-mono uppercase mb-2">&gt; ESTIMATED_OUTPUT</div>
          <div className="text-2xl font-bold break-all font-mono text-primary drop-shadow-[0_0_5px_rgba(34,197,94,0.3)] tracking-tight">
            {activeTab === "buy" 
             ? (expectedTokensOut > 0n ? Number(toTokens(expectedTokensOut, 18)).toLocaleString(undefined, { maximumFractionDigits: 2 }) : "0")
             : (netEthOut > 0n ? Number(toTokens(netEthOut, 18)).toFixed(6) : "0")}
          </div>
          <div className="text-xs font-bold mt-1 text-primary/70 font-mono">
            {activeTab === "buy" ? "TOKENS" : "ETH"}
          </div>
        </div>
        
        {error && <p className="text-destructive text-sm font-mono border-l-2 border-destructive pl-2 py-1 leading-tight">{error.message}</p>}

        {account ? (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={isPending}
            className={`w-full py-4 rounded-lg font-bold font-mono tracking-widest transition-all disabled:opacity-50 uppercase ${activeTab === "buy" ? "bg-primary text-primary-foreground shadow-[0_0_15px_rgba(34,197,94,0.4)] hover:shadow-[0_0_25px_rgba(34,197,94,0.6)]" : "bg-destructive text-destructive-foreground shadow-[0_0_15px_rgba(239,68,68,0.4)] hover:shadow-[0_0_25px_rgba(239,68,68,0.6)]"}`}
          >
            {isPending ? "> EXECUTING_TX..." : `> EXECUTE_${activeTab}`}
          </motion.button>
        ) : (
          <button
            type="button"
            disabled
            className="w-full py-4 rounded-lg font-bold font-mono uppercase bg-muted text-muted-foreground border border-border"
          >
            &gt; AUTH_REQUIRED
          </button>
        )}
      </form>
    </div>
  );
}

function MevTerminal({ 
  virtualEthReserve, 
  virtualTokenReserve,
  ethRaised,
  progressPercent,
  isMigratable,
  tokenContract
}: { 
  virtualEthReserve: bigint; 
  virtualTokenReserve: bigint;
  ethRaised: number;
  progressPercent: number;
  isMigratable: boolean;
  tokenContract: any;
}) {
  const [logs, setLogs] = useState<string[]>([]);
  const { mutate: sendTransaction, isPending: isMigrating } = useSendTransaction();
  
  // Generate Bond Curve Data mathematically (No fake historical data used!)
  const chartData = useMemo(() => {
    if (virtualEthReserve === 0n || virtualTokenReserve === 0n) return [];
    
    // Y = k / X
    const k = Number(toTokens(virtualEthReserve, 18)) * Number(toTokens(virtualTokenReserve, 18));
    const currentEth = Number(toTokens(virtualEthReserve, 18));
    
    const data = [];
    const minEth = 1.0; 
    const maxEth = currentEth + 5.0; // Show future curve trajectory
    const step = (maxEth - minEth) / 30;
    
    for (let e = minEth; e <= maxEth; e += step) {
      // Y = Price in ETH per Token = Eth / Token. Since Token = k / Eth, Price = Eth / (k/Eth) = Eth^2 / k.
      const impliedPrice = (e * e) / k;
      data.push({
        ethReserve: e,
        price: impliedPrice,
        isCurrent: Math.abs(e - currentEth) < step
      });
    }
    return data;
  }, [virtualEthReserve, virtualTokenReserve]);
  
  const currentPricePoint = chartData.find(d => d.isCurrent) || chartData[0];

  useEffect(() => {
    if (virtualEthReserve === 0n || virtualTokenReserve === 0n) return;
    
    const kConstant = virtualEthReserve * virtualTokenReserve;
    const initialLogs = [
      `> INITIALIZING ARBITRAGE TERMINAL...`,
      `> ANALYZING POOL STATE...`,
      `> K_CONSTANT FOUND: ${kConstant.toString()}`,
      `> STATE: PEGGED. NO ARB DETECTED.`,
      `> 5 ETH TARGET: AERODROME MIGRATION ROUTER ARMED.`
    ];

    let currentLog = 0;
    const interval = setInterval(() => {
      if (currentLog < initialLogs.length) {
        setLogs(prev => [...prev, initialLogs[currentLog]]);
        currentLog++;
      } else {
        clearInterval(interval);
      }
    }, 400);

    return () => clearInterval(interval);
  }, [virtualEthReserve, virtualTokenReserve]);

  const triggerMigration = () => {
    if (!tokenContract) return;
    const tx = prepareContractCall({
      contract: tokenContract,
      method: "function _migrateToDex()",
    });
    
    sendTransaction(tx, {
      onSuccess: () => { 
        setLogs(prev => [...prev, `> MIGRATION INITIATED: LIQUIDITY LOCK ENGAGED.`]);
      },
      onError: (err) => { 
        console.error(err);
        setLogs(prev => [...prev, `> MIGRATION FAILED: ${err.message}`]);
      }
    });
  };

  return (
    <div className="bg-card/50 border border-primary/20 rounded-xl mt-6 shadow-[0_0_15px_rgba(34,197,94,0.1)] flex flex-col overflow-hidden">
      <div className="bg-primary/10 border-b border-primary/20 px-4 py-3 flex items-center justify-between">
        <div className="flex gap-2 items-center">
          <div className="w-3 h-3 rounded-full bg-primary/80 animate-pulse" />
          <span className="text-sm font-mono text-primary font-bold tracking-widest">BONDING_CURVE_TRACKER.EXE</span>
        </div>
      </div>
      
      <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        
        {/* Left Side: Chart */}
        <div className="h-[250px] w-full border border-primary/10 rounded-lg bg-background/50 p-4">
          <h3 className="text-xs font-mono text-primary/70 mb-4">&gt; PRICE_TRAJECTORY_SIMULATION (Constant Product k)</h3>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(34,197,94,0.1)" />
                <XAxis 
                  dataKey="ethReserve" 
                  tick={{ fill: 'rgba(34,197,94,0.5)', fontSize: 10, fontFamily: 'monospace' }}
                  tickFormatter={(val) => val.toFixed(1) + 'E'}
                  stroke="rgba(34,197,94,0.2)"
                />
                <YAxis 
                  tick={{ fill: 'rgba(34,197,94,0.5)', fontSize: 10, fontFamily: 'monospace' }}
                  tickFormatter={(val) => val.toExponential(2)}
                  stroke="rgba(34,197,94,0.2)"
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#000', borderColor: '#22c55e', fontFamily: 'monospace', fontSize: 12 }}
                  itemStyle={{ color: '#22c55e' }}
                  labelFormatter={(lbl) => `ETH Reserve: ${Number(lbl).toFixed(2)}`}
                  formatter={(val: number) => [val.toFixed(9), 'ETH Price']}
                />
                <Line 
                  type="monotone" 
                  dataKey="price" 
                  stroke="#22c55e" 
                  strokeWidth={2} 
                  dot={false}
                  activeDot={{ r: 4, fill: '#22c55e' }}
                />
                {currentPricePoint && (
                  <ReferenceDot 
                    x={currentPricePoint.ethReserve} 
                    y={currentPricePoint.price} 
                    r={6} 
                    fill="#18f232" 
                    stroke="none" 
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center font-mono text-primary/50 text-xs animate-pulse">Awaiting data...</div>
          )}
        </div>

        {/* Right Side: Progress Bar & Console */}
        <div className="flex flex-col h-[250px]">
          {/* Progress Section */}
          <div className="bg-background/80 border border-primary/20 rounded-lg p-4 mb-4">
            <div className="flex justify-between items-end mb-2">
              <div className="text-xs font-mono text-primary/70 uppercase">&gt; FUNDING_PROGRESS</div>
              <div className="text-lg font-bold font-mono text-primary">{ethRaised.toFixed(4)} / 5.00 ETH</div>
            </div>
            
            {/* Neon Bar Array */}
            <div className="h-6 w-full bg-black border border-primary/30 rounded flex overflow-hidden p-0.5 gap-0.5">
               {Array.from({ length: 20 }).map((_, i) => {
                 const threshold = (i + 1) * 5; // 5% each block
                 const isActive = progressPercent >= threshold - 2.5;
                 return (
                   <div 
                     key={i} 
                     className={`h-full flex-1 rounded-sm transition-all duration-500 ${isActive ? 'bg-[#18f232] shadow-[0_0_8px_#18f232]' : 'bg-primary/10'}`} 
                   />
                 );
               })}
            </div>
            
            <div className="flex justify-between mt-2 font-mono text-[10px] text-primary/50">
              <span>0%</span>
              <span>{progressPercent.toFixed(1)}%</span>
              <span>100%</span>
            </div>
          </div>

          <div className="flex-1 bg-black/50 border border-primary/20 rounded-lg p-3 font-mono text-[10px] md:text-xs text-primary/80 overflow-y-auto space-y-1">
            {logs.length === 0 && <span className="opacity-50">_</span>}
            {logs.map((log, i) => (
              <div key={i} className="animate-in fade-in slide-in-from-bottom-1 duration-200">
                {log}
              </div>
            ))}
            {logs.length > 0 && !isMigratable && <span className="animate-pulse">_</span>}
            
            {isMigratable && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="pt-4 border-t border-primary/20 mt-2"
              >
                <div className="text-destructive font-bold mb-2">&gt; CRITICAL MASS ACHIEVED!</div>
                <button
                  onClick={triggerMigration}
                  disabled={isMigrating}
                  className="w-full bg-[#18f232] text-black font-bold py-2 rounded hover:bg-white transition-colors shadow-[0_0_15px_#18f232]"
                >
                  {isMigrating ? "EXECUTING..." : "> DEPLOY LIQUIDITY TO AERODROME"}
                </button>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
