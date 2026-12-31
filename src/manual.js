import { chapters } from "./guideContent.js";
const exercise = [
  [
    "Create a practice project",
    "Open Guide in QualiLab, or press ?. Select Guided exercise and choose Create practice project. It adds a separate copy of four fictional interviews. Return to Guide after each step. Switching projects clears undo history.",
  ],
  [
    "Code a passage",
    "Choose Select Maya’s words to highlight “finish complex architecture specs before 11 a.m.” Choose In vivo and then Create and apply. The selected words become a code.",
  ],
  [
    "Find competing themes",
    "Choose Run comparison. Commute Savings AND Async Delays returns Maya, David and Samira. Choose Save query and name it “Time gained and lost”. AND finds both topics anywhere in one source. In Queries → Intersections, choose Overlapping text to check whether the same words carry both codes.",
  ],
  [
    "State the claim",
    "Choose Open supporting quote. Select Add to finding, enter “Working remotely saves time” as a new finding and select Supports. Explain how Maya regained time by avoiding her commute. Choose Save & view.",
  ],
  [
    "Try to disprove it",
    "Choose Open contrasting quote. Link Samira’s wait for help to the same finding and select Challenges. In Findings → Check coverage, exclude Maya. With just these two quotations, zero supporting sources remain. Consider a narrower claim such as “Less commuting saved time, but delays getting help reduced the benefit for a new hire.”",
  ],
  [
    "Save your work",
    "Choose Download practice JSON in Guide, then use Import to open a separate copy. In Findings → Export, choose Interactive review to share a single claim with its quotations and notes. Check the exported text for identifying details before sharing.",
  ],
];
const escape = (t) =>
  t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const num = (i) => String(i + 1).padStart(2, "0");
export function fieldGuide() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QualiLab Pro · Field guide</title>
<style>*{box-sizing:border-box}html{scroll-padding-top:20px}body{margin:0;color:#1d3738;background:#fff;font:16px/1.58 system-ui,-apple-system,sans-serif}header{background:#103635;color:#e5f3ef}header>div,main{width:min(1110px,91%);margin:auto}header>div{padding:26px 0;display:flex;align-items:center;gap:13px}header b{letter-spacing:-.3px;font-size:20px}header span{font-size:13px;color:#a7dbca}button{font:inherit;color:inherit;cursor:pointer;margin-left:auto;background:#19534a;border:1px solid #5f8e86;font-size:13px;padding:8px 14px;border-radius:8px}main{display:grid;grid-template-columns:250px 1fr;gap:7%;align-items:start}aside{position:sticky;top:12px;max-height:95vh;overflow:auto;padding-top:27px;font-size:14px}a{color:#0b6a56;text-underline-offset:3px}aside a{display:flex;gap:13px;text-decoration:none;color:#365656;padding:7px 2px}aside a:hover,aside a[aria-current]{color:#006551;font-weight:620}aside b{color:#668780;font-variant-numeric:tabular-nums;font-size:12px;line-height:23px}article{padding:40px 0}section{margin:0 0 36px;padding:0 0 30px;border-bottom:1px solid #d9e5e1}h1,h2{font-size:clamp(28px,3.7vw,40px);letter-spacing:-1.2px;line-height:1.17;margin:10px 0 14px}h2{font-size:29px}h3{font-size:16px;margin:0 0 4px}p{margin:0;color:#415b5b}.label{font-size:12px;letter-spacing:1.6px;font-weight:680;text-transform:uppercase;color:#16735f}.lead{font-size:18px;color:#385a59;margin-bottom:25px}.tip{margin:20px 0;padding:16px 20px;border-left:3px solid #288d78;background:#eef8f5;color:#164a43}ol{padding:0;list-style:none;margin:0}li{display:grid;grid-template-columns:28px 1fr;gap:14px;margin:22px 0 10px;break-inside:avoid}li>span{background:#e4f3ed;color:#0b705f;width:28px;height:28px;text-align:center;border-radius:50%;line-height:28px;font-size:13px;font-weight:640}a:focus-visible,button:focus-visible{outline:2px solid #269775}section>a{display:inline-block;font-size:13px;margin-top:14px}input{width:97%;border:1px solid #cdded7;border-radius:7px;padding:11px;margin:0 2px 10px;color:inherit;font:inherit}[hidden]{display:none}#nothing{margin-bottom:40px}@media(max-width:780px){aside{position:static;max-height:none;display:grid;grid-template-columns:1fr 1fr;gap:0 12px;font-size:13px}aside a{gap:4px}aside input{grid-column:1/-1}main{display:block}header>div{gap:6px}header b{font-size:16px}header span{font-size:12px}header button{padding:6px 9px;font-size:12px}article{padding-top:25px}.lead{font-size:16px}li{gap:10px}body{font-size:15px}}
@media print{header,aside,section>a{display:none}section[hidden]{display:block!important}#nothing{display:none}body{font-size:10.5pt}article{padding:0}main{width:100%;display:block}section{margin:0;break-before:page;border:none;padding:0}section:first-of-type{break-before:auto}h1,h2,h3{break-after:avoid}h2{font-size:20pt}h1{font-size:22pt}.lead{font-size:12pt}li{margin:10pt 0}.tip{margin:8pt 0;padding:8pt}*{print-color-adjust:exact}}</style></head>
<body><header id="top"><div><b>QualiLab Pro</b><span>Field guide · v6</span><button onclick="window.print()">Print guide</button></div></header>
<main><aside aria-label="Guide contents"><input type="search" id="query" aria-label="Search guide topics" placeholder="Search 14 topics">${chapters.map(([k, t], i) => `<a href="#${k}"><b>${num(i)}</b> ${escape(t)}</a>`).join("")}</aside><article>
<p id="nothing" hidden>No matching topics. Try “passage” or “backup”.</p>
${chapters.map(([k, label, , title, lead, list], i) => `<section id="${k}"><div class="label">${num(i)} &nbsp; / &nbsp; ${escape(label)}</div><h${i ? 2 : 1}>${escape(title)}</h${i ? 2 : 1}><p class="lead">${escape(lead)}</p>${i ? "" : '<p class="tip">Open the workbench file in your browser. Choose <b>Guide</b> to follow this exercise interactively, or keep this reference open alongside the app.</p>'}<ol>${(i ? list : exercise).map(([a, b], j) => `<li><span>${j + 1}</span><div><h3>${escape(a)}</h3><p>${escape(b)}</p></div></li>`).join("")}</ol><a href="#top">Back to topics ↑</a></section>`).join("")}
</article></main><script>const q=document.getElementById('query'),a=[...document.querySelectorAll("aside a")],c=[...document.querySelectorAll('section')];q.oninput=()=>{const v=q.value.toLowerCase().trim().split(/\\s+/);let count=0;c.forEach((n,i)=>{n.hidden=a[i].hidden=!v.every(t=>n.textContent.toLowerCase().includes(t));if(!n.hidden)count++});document.getElementById("nothing").hidden=!!count};for(const l of a)l.onclick=()=>{for(const n of a)n.removeAttribute('aria-current');l.setAttribute('aria-current','location')};</script></body></html>`;
}
