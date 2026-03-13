import React from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Shield, Repeat, Gavel, Landmark, BookOpen, LayoutDashboard } from "lucide-react";
import WalletConnect from "./WalletConnect";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/swap", label: "Private Swap", icon: Repeat },
  { to: "/auction", label: "Sealed Auction", icon: Gavel },
  { to: "/lend", label: "Private Lend", icon: Landmark },
  { to: "/orderbook", label: "Dark Orderbook", icon: BookOpen },
];

export default function Layout() {
  return (
    <div className="flex h-screen bg-[#0a0a0f] text-gray-200 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-[#1a1a2e] flex flex-col border-r border-gray-800 flex-shrink-0">
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 py-5 border-b border-gray-800">
          <Shield className="w-8 h-8 text-purple-400" />
          <div>
            <div className="text-lg font-bold text-white tracking-tight">ShadowVault</div>
            <div className="text-xs text-gray-500">Bitcoin Privacy Protocol</div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 px-6 py-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-purple-900/30 text-purple-300 border-r-2 border-purple-400"
                    : "text-gray-400 hover:text-gray-200 hover:bg-white/5"
                }`
              }
            >
              <Icon className="w-5 h-5" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Network Badge */}
        <div className="px-6 py-4 border-t border-gray-800">
          <div className="flex items-center gap-2 bg-blue-900/20 rounded-lg px-3 py-2 border border-blue-800/30">
            <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
            <span className="text-xs text-blue-300 font-medium">Starknet Sepolia</span>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center justify-between px-6 py-4 bg-[#0d0d1a] border-b border-gray-800">
          <div className="flex items-center gap-2">
            <span className="text-xs bg-purple-900/40 text-purple-300 px-2 py-1 rounded-full border border-purple-800/40">
              🔒 Zero-Knowledge Privacy
            </span>
          </div>
          <WalletConnect />
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
