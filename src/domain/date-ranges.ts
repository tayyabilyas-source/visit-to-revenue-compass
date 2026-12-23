import { add, date } from "./rules";
export function weekDateRange(day: string) {
  const from = add(day, -((date(day).getUTCDay() + 6) % 7));
  return { from, to: add(from, 6) };
}
export function quickDateRanges(today: string) {
  const monthStart = today.slice(0, 7) + "-01";
  const lastMonthEnd = add(monthStart, -1);
  const week = weekDateRange(today);
  return [
    { label: "Yesterday", from: add(today, -1), to: add(today, -1) },
    { label: "Today", from: today, to: today },
    { label: "This Week", ...week },
    { label: "This Month", from: monthStart, to: today },
    { label: "Last Month", from: lastMonthEnd.slice(0, 7) + "-01", to: lastMonthEnd },
  ];
}
