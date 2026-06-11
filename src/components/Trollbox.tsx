import { useState, useRef, useEffect } from "react";
import { useActiveAccount } from "thirdweb/react";

interface Message {
  id: string;
  sender: string;
  text: string;
  timestamp: number;
}

export function Trollbox({ tokenAddress }: { tokenAddress: string }) {
  const account = useActiveAccount();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!account || !inputText.trim()) return;

    const newMessage: Message = {
      id: Date.now().toString(),
      sender: account.address,
      text: inputText.trim(),
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, newMessage]);
    setInputText("");
  };

  const truncateAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  return (
    <div className="bg-card/50 border border-primary/20 rounded-xl mt-8 shadow-[0_0_15px_rgba(34,197,94,0.1)] flex flex-col overflow-hidden">
      <div className="bg-primary/10 border-b border-primary/20 px-4 py-3 flex items-center justify-between">
        <div className="flex gap-2 items-center">
          <div className="w-3 h-3 rounded-full bg-destructive/80 animate-pulse" />
          <span className="text-sm font-mono text-primary font-bold tracking-widest">&gt; TROLLBOX.SH</span>
        </div>
        <div className="text-xs font-mono text-primary/50 uppercase">
          {tokenAddress.slice(0, 8)}
        </div>
      </div>
      
      <div 
        ref={scrollRef}
        className="h-64 p-4 overflow-y-auto font-mono text-sm space-y-3 bg-black/60"
      >
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-primary/40">
            &gt; WAITING FOR SHITPOSTS...
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="flex flex-col animate-in fade-in slide-in-from-bottom-1 duration-200 break-words">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold text-[#18f232]">&lt;{truncateAddress(msg.sender)}&gt;</span>
                <span className="text-[10px] text-primary/50">{new Date(msg.timestamp).toLocaleTimeString()}</span>
              </div>
              <div className="text-primary/90 pl-2 border-l border-primary/20">
                {msg.text}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="p-3 bg-primary/5 border-t border-primary/20">
        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={!account}
            placeholder={account ? "TYPE_MESSAGE..." : "> SYSTEM_LOCKED: CONNECT WALLET TO SHITPOST"}
            className="flex-1 bg-black/80 border border-primary/30 rounded pl-3 py-2 text-primary font-mono placeholder:text-primary/30 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={!account || !inputText.trim()}
            className="bg-primary text-black font-bold font-mono px-4 py-2 rounded hover:bg-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_10px_rgba(34,197,94,0.3)] min-w-[120px]"
          >
            SEND_MSG
          </button>
        </form>
      </div>
    </div>
  );
}
