import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { StarknetConfig, publicProvider } from "@starknet-react/core";
import type { Connector } from "@starknet-react/core";
import { sepolia } from "@starknet-react/chains";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { InjectedConnector } from "starknetkit/injected";
import { ArgentMobileConnector } from "starknetkit/argentMobile";
import { WebWalletConnector } from "starknetkit/webwallet";
import App from "./App";
import "./index.css";

const queryClient = new QueryClient();

const connectors = [
  new InjectedConnector({ options: { id: "braavos" } }),
  new InjectedConnector({ options: { id: "argentX" } }),
  new ArgentMobileConnector(),
  new WebWalletConnector({ url: "https://web.argent.xyz" }),
] as unknown as Connector[];

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <StarknetConfig chains={[sepolia]} provider={publicProvider()} connectors={connectors}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </StarknetConfig>
    </QueryClientProvider>
  </React.StrictMode>
);
