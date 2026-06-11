import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { ConnectButton } from "thirdweb/react";
import { client } from "./client";

import Home from "./pages/Home";
import TokenDetail from "./pages/TokenDetail";

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <nav className="border-b border-border bg-card">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="text-xl font-bold tracking-tight text-primary">
            SukiSukiPumpPump
          </Link>
          <ConnectButton client={client} />
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/:tokenAddress" element={<TokenDetail />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
