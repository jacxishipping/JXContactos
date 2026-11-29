"use client";

import { useRef, useState } from "react";
import { ChatPanel, type ChatPanelHandle } from "@/components/chat-panel";
import { ComplianceWorkspace } from "@/components/compliance/compliance-workspace";
import { ContractWorkspace } from "@/components/contract/contract-workspace";
import { UnderwritingWorkspace } from "@/components/underwriting/underwriting-workspace";
import { EngineeringWorkspace } from "@/components/engineering/engineering-workspace";
import { ResearchWorkspace } from "@/components/research/research-workspace";
import { DomainSwitcher } from "@/components/domain-switcher";
import { MemoryPanel } from "@/components/memory-panel";
import { DEFAULT_DOMAIN, type DomainId } from "@/lib/domains";

export default function HomePage() {
  const [domain, setDomain] = useState<DomainId>(DEFAULT_DOMAIN);
  const chatRef = useRef<ChatPanelHandle>(null);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand-block">
          <p className="brand">Nexus</p>
          <p className="brand-tag">Multi-domain digital employee</p>
        </div>
        <DomainSwitcher activeDomain={domain} onChange={setDomain} />
      </header>

      {domain === "contract" ? (
        <div className="contract-shell">
          <ContractWorkspace
            onAskAgent={(prompt) => chatRef.current?.sendPrompt(prompt)}
          />
        </div>
      ) : null}

      {domain === "compliance" ? (
        <div className="contract-shell">
          <ComplianceWorkspace
            onAskAgent={(prompt) => chatRef.current?.sendPrompt(prompt)}
          />
        </div>
      ) : null}

      {domain === "underwriting" ? (
        <div className="contract-shell">
          <UnderwritingWorkspace
            onAskAgent={(prompt) => chatRef.current?.sendPrompt(prompt)}
          />
        </div>
      ) : null}

      {domain === "engineering" ? (
        <div className="contract-shell">
          <EngineeringWorkspace
            onAskAgent={(prompt) => chatRef.current?.sendPrompt(prompt)}
          />
        </div>
      ) : null}

      {domain === "research" ? (
        <div className="contract-shell">
          <ResearchWorkspace
            onAskAgent={(prompt) => chatRef.current?.sendPrompt(prompt)}
          />
        </div>
      ) : null}

      <main className="workspace">
        <ChatPanel ref={chatRef} domain={domain} />
        <MemoryPanel domain={domain} />
      </main>
    </div>
  );
}
