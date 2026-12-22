import type { Task } from "@/lib/app-data";

// Printable, Unicode-friendly report: the browser's Save as PDF preserves
// the actual SVG colors without requiring a third-party PDF upload.
export type DailyPlanReport = {
  date: string;
  drawingTitle: string;
  tasks: Task[];
  taskSections: Record<string, string>;
  sectionLabels: Record<string, string>;
  status: "complete" | "incomplete" | "draft";
  coloredCount: number;
  bonusCount: number;
};

export function printDailyPlan(report: DailyPlanReport, drawing: SVGSVGElement | null) {
  const popup = window.open("", "_blank", "width=900,height=780");
  if (!popup) return false;
  popup.opener = null;
  const doc = popup.document;
  doc.title = "Daily Planner — " + report.date;
  const meta = doc.createElement("meta");
  meta.setAttribute("charset", "utf-8");
  doc.head.appendChild(meta);
  const css = doc.createElement("style");
  css.textContent = `
    *{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#493326;margin:32px;background:#fffdf9;font-size:13px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    h1{font-size:28px;letter-spacing:-.4px;margin:0 0 5px}h2{font-size:17px;margin:0 0 10px}p{margin:0;line-height:1.55}.sub{color:#765d49}.hero{display:flex;align-items:center;gap:22px;border:1px solid #e9d9c8;border-radius:20px;padding:18px;margin:20px 0;background:#fffcf6;break-inside:avoid}
    .art{width:205px;flex-shrink:0;text-align:center}.art svg{width:100%;height:auto;max-height:225px;display:block;margin:auto}.summary{min-width:0;flex:1}.status{display:inline-block;font-size:12px;padding:6px 11px;background:#e4ebdd;border-radius:20px;margin-top:8px}.progress{height:9px;border-radius:10px;background:#e8ded2;overflow:hidden;margin:12px 0 6px}.progress span{height:100%;display:block;background:#91b897}
    table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px;table-layout:fixed}th,td{text-align:left;vertical-align:top;padding:10px 8px;border-bottom:1px solid #e9d9c8;overflow-wrap:anywhere}th{background:#e4ebdd;font-weight:600}th:first-child,td:first-child{width:12%;text-align:center}th:nth-child(2){width:43%}th:nth-child(3){width:17%}td:nth-child(2){white-space:pre-wrap}tr{break-inside:avoid}thead{display:table-header-group}.done{color:#527c5b;font-weight:bold}.remaining{color:#a46c5f}.foot{margin-top:20px;color:#8b7868;font-size:11px}@page{size:A4;margin:13mm}@media print{body{margin:0;background:white}}
  `;
  doc.head.appendChild(css);
  const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string) => {
    const node = doc.createElement(tag); if (text !== undefined) node.textContent = text; if (className) node.className = className; return node;
  };
  doc.body.append(element("h1","Daily Planner"), element("p",new Date(report.date + "T12:00:00").toLocaleDateString("en-US",{ weekday:"long",month:"long",day:"numeric",year:"numeric" }),"sub"));
  const hero = element("section",undefined,"hero");
  if (drawing) {
    const art = element("div",undefined,"art");
    const svg = doc.importNode(drawing, true);
    svg.removeAttribute("class");
    svg.setAttribute("xmlns","http://www.w3.org/2000/svg");
    // All geometry originates from the app's original SVG, not user markup.
    art.append(svg, element("p",report.drawingTitle,"sub"));
    hero.appendChild(art);
  }
  const done = report.tasks.filter((task) => task.completed).length;
  const summary = element("div",undefined,"summary");
  summary.append(element("h2",report.drawingTitle), element("p",`${done} / ${report.tasks.length} tasks completed`), element("p",`${report.coloredCount} / 7 sections colored`,"sub"), element("p",`${Math.min(3,report.bonusCount)} / 3 reward details unlocked`,"sub"));
  const bar = element("div",undefined,"progress"), fill = element("span");
  fill.style.width = `${report.tasks.length ? done / report.tasks.length * 100 : 0}%`;
  bar.appendChild(fill); summary.appendChild(bar);
  const status = { complete: "Completed day", incomplete: "Finalized — incomplete", draft: "In progress" } as const;
  summary.appendChild(element("span",status[report.status],"status"));
  hero.appendChild(summary);doc.body.appendChild(hero);
  doc.body.appendChild(element("h2","Daily tasks"));
  const table = element("table"), head = element("thead"), body = element("tbody"), headings = element("tr");
  for (const title of ["Done","Task","Priority","Drawing section"]) headings.appendChild(element("th",title));
  head.appendChild(headings);
  for (const task of report.tasks) {
    const row = element("tr");
    const title = element("td",task.title);
    title.dir = "auto";
    const priority = task.priority === "high" ? "High" : task.priority === "low" ? "Low" : "Medium";
    const hasAvailableSection = Object.keys(report.sectionLabels).some((slot) => !report.tasks.some((other) => other.id !== task.id && report.taskSections[other.id] === slot));
    const linked = report.sectionLabels[report.taskSections[task.id]] ?? (report.taskSections[task.id] ? report.taskSections[task.id] : hasAvailableSection ? "Not linked" : "Reward");
    row.append(element("td",task.completed ? "✓" : "○",task.completed ? "done" : "remaining"),title,element("td",priority),element("td",linked));
    body.appendChild(row);
  }
  if (!report.tasks.length) {
    const empty = element("tr"), cell = element("td","No tasks recorded."); cell.colSpan = 4; empty.appendChild(cell); body.appendChild(empty);
  }
  table.append(head,body); doc.body.appendChild(table);
  doc.body.appendChild(element("p","Exported from your Daily Planner account • Clean printable report","foot"));
  popup.focus();
  popup.print();
  return true;
}
