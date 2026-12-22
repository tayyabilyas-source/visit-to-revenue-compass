import { Fragment, useEffect, useRef } from "react";
import { Plus } from "lucide-react";
import type { Visit } from "../../domain/model";
import { customer, pretty, TODAY, who } from "../../domain/rules";
import { useStrike } from "./context";
export function TimeSchedule({
  dates,
  visits,
  onSelect,
  onPlan,
}: {
  dates: string[];
  visits: Visit[];
  onSelect: (v: Visit) => void;
  onPlan: (d: string) => void;
}) {
  const { db } = useStrike(),
    scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 8 * 64;
  }, [dates[0]]);
  return (
    <div
      className="time-schedule"
      ref={scroll}
      role="region"
      aria-label="Hourly visit schedule"
      tabIndex={0}
    >
      <div
        className="time-grid"
        style={{
          gridTemplateColumns: `54px repeat(${dates.length},minmax(${dates.length > 1 ? "140" : "220"}px,1fr))`,
        }}
      >
        <div className="time-heading">PKT</div>
        {dates.map((d) => (
          <div className={"time-heading " + (d === TODAY ? "today" : "")} key={d}>
            {pretty(d)}
            <small>{d === TODAY ? "Today" : ""}</small>
          </div>
        ))}
        {Array.from({ length: 24 }, (_, hour) => (
          <Fragment key={hour}>
            <div className="hour-label">{String(hour).padStart(2, "0")}:00</div>
            {dates.map((d) => (
              <div className="hour-cell" key={d}>
                <button
                  className="hour-add"
                  aria-label={`Plan visit ${pretty(d)} ${String(hour).padStart(2, "0")}:00`}
                  onClick={() => onPlan(d)}
                >
                  <Plus size={13} />
                </button>
                {visits
                  .filter((v) => v.date === d && Number(v.time.split(":")[0]) === hour)
                  .map((v) => (
                    <button
                      key={v.id}
                      className={
                        "hour-event " +
                        (v.status === "Completed"
                          ? "mint"
                          : v.status === "Cancelled"
                            ? "cancelled"
                            : ["Missed", "Not Completed"].includes(v.status)
                              ? "amber"
                              : "lavender")
                      }
                      onClick={() => onSelect(v)}
                    >
                      <strong>
                        {v.time} · {customer(db, v.customer)?.name}
                      </strong>
                      <span>
                        {v.purpose} · {who(db, v.owner)}
                      </span>
                      <small>
                        {v.status} · {v.mode}
                      </small>
                    </button>
                  ))}
              </div>
            ))}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
