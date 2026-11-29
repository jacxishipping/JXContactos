"use client";

import { DOMAINS, type DomainId } from "@/lib/domains";

type DomainSwitcherProps = {
  activeDomain: DomainId;
  onChange: (domain: DomainId) => void;
  disabled?: boolean;
};

export function DomainSwitcher({
  activeDomain,
  onChange,
  disabled,
}: DomainSwitcherProps) {
  return (
    <div className="domain-switcher" role="tablist" aria-label="Active domain">
      {DOMAINS.map((domain) => {
        const active = domain.id === activeDomain;
        return (
          <button
            key={domain.id}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`domain-panel-${domain.id}`}
            disabled={disabled}
            className={active ? "domain-tab is-active" : "domain-tab"}
            onClick={() => onChange(domain.id)}
            title={domain.description}
          >
            <span className="domain-tab-label">{domain.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
