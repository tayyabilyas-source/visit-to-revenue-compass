const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Karachi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function pakistanClock(at = new Date()) {
  const parts = Object.fromEntries(formatter.formatToParts(at).map((p) => [p.type, p.value]));
  return {
    today: `${parts["year"]}-${parts["month"]}-${parts["day"]}`,
    now: `${parts["hour"]}:${parts["minute"]}`,
  };
}
