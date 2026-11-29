"use client";

import type { RenewalCalendar } from "@/lib/contract/types";

type Props = {
  calendar: RenewalCalendar | null;
};

export function RenewalCalendarView({ calendar }: Props) {
  if (!calendar) {
    return (
      <p className="muted">
        Renewal calendar is derived from extracted end dates and notice periods.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Renewal calendar</p>
          <h3>Upcoming notice deadlines</h3>
        </div>
      </div>

      <ul className="renewal-list">
        {calendar.events.map((event) => (
          <li key={event.id} className="renewal-item">
            <div className="renewal-item-top">
              <strong>{event.label}</strong>
              <span className="renewal-kind">{event.kind}</span>
            </div>
            <p className="renewal-date">
              {event.date
                ? event.date
                : "Date unknown — not invented from incomplete terms"}
              {event.daysUntil !== null
                ? ` · ${event.daysUntil >= 0 ? `in ${event.daysUntil}d` : `${Math.abs(event.daysUntil)}d ago`}`
                : ""}
            </p>
            <p className="muted">{event.notes}</p>
          </li>
        ))}
      </ul>

      {calendar.assumptions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Assumptions</p>
          <ul>
            {calendar.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
