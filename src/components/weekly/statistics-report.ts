import { duration, type DayStat } from "./statistics-data";

export function statisticsCsv(rows: DayStat[]) {
  // Dates, enum statuses, and numeric values only: no user text or spreadsheet formulas.
  const header = "Date,Completed tasks,Planned tasks,Completion rate (%),Focus minutes,Focus sessions,Day status,Colored sections";
  return [header, ...rows.map((day) => [day.date,day.completed,day.total,day.total ? Math.round(day.completed / day.total * 100) : "",day.minutes,day.sessions,day.status,day.drawing?.coloredCount ?? ""].join(","))].join("\r\n");
}

export function downloadStatistics(rows: DayStat[]) {
  const blob = new Blob(["\uFEFF", statisticsCsv(rows)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `planner-statistics-${rows[0].date}-${rows.at(-1)?.date}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function printStatistics(rows: DayStat[]) {
  const popup = window.open("", "_blank", "width=850,height=700");
  if (!popup) return false;
  popup.opener = null;
  const doc = popup.document;
  doc.title = "Daily Planner — Statistics Report";
  const style = doc.createElement("style");
  style.textContent = "body{font-family:Arial,sans-serif;color:#493326;margin:32px}h1{font-size:26px;margin:0 0 6px}p{line-height:1.5}table{border-collapse:collapse;width:100%;margin-top:20px;font-size:12px}th,td{text-align:left;padding:9px 5px;border-bottom:1px solid #ddd}th{background:#e4ebdd}thead{display:table-header-group}tr{break-inside:avoid}@page{margin:15mm} @media print{body{margin:0}}";
  doc.head.appendChild(style);
  const add = (tag: string, text: string) => { const el=doc.createElement(tag); el.textContent=text; doc.body.appendChild(el); };
  add("h1","Daily Planner — Statistics Report");
  add("p",rows[0].date + " to " + rows.at(-1)?.date);
  const total = rows.reduce((acc,row)=>({complete:acc.complete+row.completed,total:acc.total+row.total,minutes:acc.minutes+row.minutes}),{complete:0,total:0,minutes:0});
  add("p",`Tasks: ${total.complete} / ${total.total} · Focus: ${duration(total.minutes)} · Completion: ${total.total ? Math.round(total.complete/total.total*100) + "%" : "N/A"}`);
  const table = doc.createElement("table"), head = doc.createElement("thead"), body = doc.createElement("tbody");
  const row = (cells: (string|number)[], header=false) => { const tr=doc.createElement("tr"); for(const value of cells){const td=doc.createElement(header?"th":"td"); td.textContent=String(value);tr.appendChild(td);} return tr; };
  head.appendChild(row(["Date","Tasks done","Tasks planned","Focus minutes","Sessions","Status","Colors (of 7)"],true));
  const readable = { complete:"Completed",incomplete:"Finished incomplete",draft:"Not finalized",none:"No plan" };
  for (const day of rows) body.appendChild(row([day.date,day.completed,day.total,day.minutes,day.sessions,readable[day.status],day.drawing?.coloredCount ?? "—"]));
  table.append(head,body); doc.body.appendChild(table);
  popup.focus();
  popup.print();
  return true;
}
