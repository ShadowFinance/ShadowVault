import React from "react";
import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import PrivateSwap from "./pages/PrivateSwap";
import SealedAuction from "./pages/SealedAuction";
import PrivateLend from "./pages/PrivateLend";
import DarkOrderbook from "./pages/DarkOrderbook";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="swap" element={<PrivateSwap />} />
        <Route path="auction" element={<SealedAuction />} />
        <Route path="lend" element={<PrivateLend />} />
        <Route path="orderbook" element={<DarkOrderbook />} />
      </Route>
    </Routes>
  );
}
