"use client";

import { useState } from "react";
import { ChatPanel } from "@/components/chat-panel";
import { DomainSwitcher } from "@/components/domain-switcher";
import { MemoryPanel } from "@/components/memory-panel";
import { DEFAULT_DOMAIN, type DomainId } from "@/lib/domains";

export default function HomePage() {
  const [domain, setDomain] = useState<DomainId>(DEFAULT_DOMAIN);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand-block">
          <p className="brand">Nexus</p>
          <p className="brand-tag">Multi-domain digital employee</p>
        </div>
        <DomainSwitcher activeDomain={domain} onChange={setDomain} />
      </header>

      <main className="workspace">
        <ChatPanel domain={domain} />
        <MemoryPanel domain={domain} />
      </main>
    </div>
  );
}
