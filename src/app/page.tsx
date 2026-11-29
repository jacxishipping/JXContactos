"use client";

import { useRef, useState } from "react";
import { ChatPanel, type ChatPanelHandle } from "@/components/chat-panel";
import { ComplianceWorkspace } from "@/components/compliance/compliance-workspace";
import { ContractWorkspace } from "@/components/contract/contract-workspace";
import { UnderwritingWorkspace } from "@/components/underwriting/underwriting-workspace";
import { EngineeringWorkspace } from "@/components/engineering/engineering-workspace";
import { ResearchWorkspace } from "@/components/research/research-workspace";
import { DomainSwitcher } from "@/components/domain-switcher";
import { AiSettings } from "@/components/ai-settings";
import { MemoryPanel } from "@/components/memory-panel";
import { DEFAULT_DOMAIN, type DomainId } from "@/lib/domains";

export default function HomePage() {
  const [domain, setDomain] = useState<DomainId>(DEFAULT_DOMAIN);
  const chatRef = useRef<ChatPanelHandle>(null);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand-block">
          <div className="brand-mark" aria-hidden="true">
            N
          </div>
          <div className="brand-copy">
            <p className="brand">Nexus</p>
            <p className="brand-tag">Multi-domain digital employee</p>
          </div>
        </div>
        <div className="topbar-actions">
          <DomainSwitcher activeDomain={domain} onChange={setDomain} />
          <AiSettings />
        </div>
      </header>

      <div className="domain-stage" key={domain}>
        {domain === "contract" ? (
          <ContractWorkspace
            onAskAgent={(prompt) => chatRef.current?.sendPrompt(prompt)}
          />
        ) : null}

        {domain === "compliance" ? (
          <ComplianceWorkspace
            onAskAgent={(prompt) => chatRef.current?.sendPrompt(prompt)}
          />
        ) : null}

        {domain === "underwriting" ? (
          <UnderwritingWorkspace
            onAskAgent={(prompt) => chatRef.current?.sendPrompt(prompt)}
          />
        ) : null}

        {domain === "engineering" ? (
          <EngineeringWorkspace
            onAskAgent={(prompt) => chatRef.current?.sendPrompt(prompt)}
          />
        ) : null}

        {domain === "research" ? (
          <ResearchWorkspace
            onAskAgent={(prompt) => chatRef.current?.sendPrompt(prompt)}
          />
        ) : null}
      </div>

      <main className="workspace">
        <ChatPanel ref={chatRef} domain={domain} />
        <MemoryPanel domain={domain} />
      </main>
    </div>
  );
}
