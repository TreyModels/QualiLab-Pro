export function createDefaultProject(
  id = "proj_default",
  name = "Remote Work Study",
) {
  const docs = [
    {
      id: "doc_1",
      title: "P01 - Maya Chen",
      role: "Engineering",
      tenure: "Senior",
      mode: "Remote",
      content: `Interviewer: How has the shift to fully remote work changed your weekly workflow?

Maya: Honestly, my uninterrupted deep work blocks have doubled. Before, I lost at least ninety minutes every morning to the train commute and hallway catch-ups. Now I finish complex architecture specs before 11 a.m. and take a walk at lunch without feeling watched.

Interviewer: Where do you still feel friction?

Maya: Async delays can stall a pull request for a whole day when teammates sit in different time zones. Also, because my laptop sits three feet from my sofa, it is dangerously easy to check Slack at 9 p.m. and blur the line between work and rest. We fixed some of that by adopting written decision logs in Notion so nobody feels forced to stay online late.`,
    },
    {
      id: "doc_2",
      title: "P02 - David Okafor",
      role: "Design",
      tenure: "Mid-Level",
      mode: "Hybrid",
      content: `Interviewer: What does your hybrid schedule look like right now?

David: Coming into the studio on Tuesdays and Thursdays works well for whiteboard critiques, while Monday, Wednesday, and Friday at home give me real focus time for prototyping. Saving six hours of commute time each week has made a huge difference for my energy and family dinners.

Interviewer: Are there downsides to splitting the week?

David: Sometimes half the team is in the room and half is on Zoom, so remote folks miss the side comments. We also noticed that async feedback on Figma files takes longer to resolve than a ten-minute shoulder tap, so we introduced a short Loom video walkthrough ritual before every design review.`,
    },
    {
      id: "doc_3",
      title: "P03 - Elena Rostova",
      role: "Product",
      tenure: "Lead",
      mode: "Hybrid",
      content: `Interviewer: As a product lead, what has been the hardest part of managing a distributed team?

Elena: Onboarding new hires and informal mentorship are noticeably harder. Senior engineers thrive with schedule flexibility and autonomous deep work, but newer folks hesitate to book a thirty-minute calendar slot just to ask a two-minute question.

Interviewer: Have you seen signs of burnout?

Elena: Yes, back-to-back video calls drain people faster than in-person meetings. When everyone tries to prove visibility by replying instantly on Slack, exhaustion creeps in. Our team created "No-Meeting Wednesdays" and standardized concise RFC docs to cut down status meetings.`,
    },
    {
      id: "doc_4",
      title: "P04 - Samira Patel",
      role: "Engineering",
      tenure: "Junior",
      mode: "Remote",
      content: `Interviewer: You joined the company fully remote. How was your first six months?

Samira: The schedule flexibility is awesome. I love being able to start early and skip a stressful commute. However, onboarding felt isolating at first. Waiting hours for async answers when I was blocked on a local environment bug slowed my confidence.

Interviewer: What helped turn that around?

Samira: Pairing sessions over Huddles and a dedicated onboarding buddy changed everything. Once we set up a shared troubleshooting wiki and daily fifteen-minute check-ins, I felt much more connected and could still protect my afternoons for focused coding.`,
    },
  ];

  const codes = [
    {
      id: "c_autonomy",
      name: "Autonomy & Focus",
      parentId: null,
      color: "#5389e8",
      desc: "Control over focus time, work environment, and daily schedule.",
    },
    {
      id: "c_deepwork",
      name: "Deep Work",
      parentId: "c_autonomy",
      color: "#6198f4",
      desc: "Uninterrupted blocks for cognitively demanding tasks.",
    },
    {
      id: "c_flex",
      name: "Schedule Flexibility",
      parentId: "c_autonomy",
      color: "#27b9c1",
      desc: "Freedom to structure hours around personal rhythms.",
    },
    {
      id: "c_friction",
      name: "Collaboration Friction",
      parentId: null,
      color: "#ed8653",
      desc: "Coordination breakdowns, delays, or communication gaps.",
    },
    {
      id: "c_async",
      name: "Async Delays",
      parentId: "c_friction",
      color: "#ff914d",
      desc: "Waiting on reviews, feedback, or cross-timezone responses.",
    },
    {
      id: "c_onboard",
      name: "Onboarding & Mentorship",
      parentId: "c_friction",
      color: "#e56175",
      desc: "Challenges ramping up new hires or informal learning.",
    },
    {
      id: "c_wellbeing",
      name: "Wellbeing & Boundaries",
      parentId: null,
      color: "#31af88",
      desc: "Energy, work-life boundaries, commute relief, and fatigue.",
    },
    {
      id: "c_burnout",
      name: "Burnout & Always-On",
      parentId: "c_wellbeing",
      color: "#ef7795",
      desc: "Zoom fatigue, late-night Slack checking, visibility pressure.",
    },
    {
      id: "c_commute",
      name: "Commute Savings",
      parentId: "c_wellbeing",
      color: "#36c795",
      desc: "Time and stress reclaimed by not commuting.",
    },
    {
      id: "c_rituals",
      name: "Tooling & Rituals",
      parentId: null,
      color: "#a079e5",
      desc: "Intentional practices, docs, Looms, or meeting norms adopted to adapt.",
    },
  ];

  function makeSpan(sid, docId, codeId, needle) {
    const doc = docs.find((d) => d.id === docId);
    const start = doc.content.indexOf(needle);
    return start === -1
      ? null
      : { id: sid, docId, codeId, start, end: start + needle.length };
  }

  const spans = [
    makeSpan(
      "s1",
      "doc_1",
      "c_deepwork",
      "my uninterrupted deep work blocks have doubled",
    ),
    makeSpan(
      "s2",
      "doc_1",
      "c_commute",
      "lost at least ninety minutes every morning to the train commute",
    ),
    makeSpan(
      "s3",
      "doc_1",
      "c_flex",
      "take a walk at lunch without feeling watched",
    ),
    makeSpan(
      "s4",
      "doc_1",
      "c_async",
      "Async delays can stall a pull request for a whole day when teammates sit in different time zones",
    ),
    makeSpan(
      "s5",
      "doc_1",
      "c_burnout",
      "dangerously easy to check Slack at 9 p.m. and blur the line between work and rest",
    ),
    makeSpan(
      "s6",
      "doc_1",
      "c_rituals",
      "adopting written decision logs in Notion so nobody feels forced to stay online late",
    ),
    makeSpan(
      "s7",
      "doc_2",
      "c_deepwork",
      "Monday, Wednesday, and Friday at home give me real focus time for prototyping",
    ),
    makeSpan(
      "s8",
      "doc_2",
      "c_commute",
      "Saving six hours of commute time each week has made a huge difference for my energy and family dinners",
    ),
    makeSpan(
      "s9",
      "doc_2",
      "c_async",
      "async feedback on Figma files takes longer to resolve than a ten-minute shoulder tap",
    ),
    makeSpan(
      "s10",
      "doc_2",
      "c_rituals",
      "introduced a short Loom video walkthrough ritual before every design review",
    ),
    makeSpan(
      "s11",
      "doc_3",
      "c_onboard",
      "Onboarding new hires and informal mentorship are noticeably harder",
    ),
    makeSpan(
      "s12",
      "doc_3",
      "c_flex",
      "Senior engineers thrive with schedule flexibility and autonomous deep work",
    ),
    makeSpan("s13", "doc_3", "c_deepwork", "autonomous deep work"),
    makeSpan(
      "s14",
      "doc_3",
      "c_burnout",
      "back-to-back video calls drain people faster than in-person meetings. When everyone tries to prove visibility by replying instantly on Slack, exhaustion creeps in",
    ),
    makeSpan(
      "s15",
      "doc_3",
      "c_rituals",
      'created "No-Meeting Wednesdays" and standardized concise RFC docs to cut down status meetings',
    ),
    makeSpan(
      "s16",
      "doc_4",
      "c_flex",
      "The schedule flexibility is awesome. I love being able to start early",
    ),
    makeSpan("s17", "doc_4", "c_commute", "skip a stressful commute"),
    makeSpan("s18", "doc_4", "c_onboard", "onboarding felt isolating at first"),
    makeSpan(
      "s19",
      "doc_4",
      "c_async",
      "Waiting hours for async answers when I was blocked on a local environment bug slowed my confidence",
    ),
    makeSpan(
      "s20",
      "doc_4",
      "c_rituals",
      "Pairing sessions over Huddles and a dedicated onboarding buddy changed everything",
    ),
    makeSpan(
      "s21",
      "doc_4",
      "c_deepwork",
      "protect my afternoons for focused coding",
    ),
  ].filter(Boolean);

  const memos = [
    {
      id: "m1",
      title: "Tenure divide on remote autonomy",
      linkLabel: "Code: Onboarding & Mentorship",
      body: "Senior participants (P01, P03) emphasize deep work gains, whereas junior hires (P04) feel acute friction from async wait times until structured pairing rituals are introduced.",
    },
    {
      id: "m2",
      title: "Rituals as a buffer against burnout",
      linkLabel: "Code: Tooling & Rituals",
      body: "Every participant spontaneously described inventing a lightweight artifact or norm (Notion logs, Looms, No-Meeting Wednesdays, Huddles) to offset remote friction.",
    },
  ];

  const relationships = [
    { id: "r1", from: "c_async", to: "c_onboard", label: "drives" },
    { id: "r2", from: "c_rituals", to: "c_burnout", label: "mitigates" },
    { id: "r3", from: "c_rituals", to: "c_async", label: "mitigates" },
    { id: "r4", from: "c_commute", to: "c_deepwork", label: "enables" },
  ];

  const mediaRegions = [
    {
      id: "mr1",
      start: 2.5,
      end: 8.5,
      codeId: "c_deepwork",
      note: "Speaker describes 3-hour morning focus blocks",
    },
    {
      id: "mr2",
      start: 13.0,
      end: 20.5,
      codeId: "c_async",
      note: "Cross-timezone PR review bottleneck",
    },
    {
      id: "mr3",
      start: 22.0,
      end: 28.0,
      codeId: "c_rituals",
      note: "Written Notion decision logs",
    },
  ];

  const mediaTranscript = [
    {
      id: "mt1",
      time: 2.5,
      speaker: "Maya",
      text: "My uninterrupted deep work blocks have doubled since going remote.",
    },
    {
      id: "mt2",
      time: 13.0,
      speaker: "Maya",
      text: "Async delays can stall a pull request for a whole day across time zones.",
    },
    {
      id: "mt3",
      time: 22.0,
      speaker: "Maya",
      text: "Adopting written decision logs in Notion helped everyone log off on time.",
    },
  ];

  const imageRegions = [
    {
      id: "ir1",
      x: 0.08,
      y: 0.16,
      w: 0.36,
      h: 0.34,
      codeId: "c_deepwork",
      note: "Quiet home-office desk zone",
    },
    {
      id: "ir2",
      x: 0.54,
      y: 0.18,
      w: 0.38,
      h: 0.32,
      codeId: "c_rituals",
      note: "Kanban & async standup board",
    },
    {
      id: "ir3",
      x: 0.28,
      y: 0.6,
      w: 0.44,
      h: 0.26,
      codeId: "c_burnout",
      note: "After-hours notification cluster",
    },
  ];

  const coderB = {};
  docs.forEach((d) =>
    codes.forEach((c) => {
      coderB[`${d.id}|${c.id}`] = spans.some(
        (s) => s.docId === d.id && s.codeId === c.id,
      );
    }),
  );
  coderB["doc_1|c_onboard"] = true;
  coderB["doc_2|c_burnout"] = true;
  coderB["doc_4|c_deepwork"] = false;

  return {
    id,
    name,
    updatedAt: Date.now(),
    docs,
    codes,
    spans,
    memos,
    relationships,
    mediaRegions,
    mediaTranscript,
    imageRegions,
    coderB,
    customImageDataUrl: null,
    snapshots: [],
    nodePositions: {},
  };
}

export const POS_WORDS = new Set([
  "doubled",
  "well",
  "real",
  "focus",
  "saving",
  "huge",
  "difference",
  "energy",
  "thrive",
  "flexibility",
  "autonomous",
  "awesome",
  "love",
  "helped",
  "changed",
  "connected",
  "protect",
  "focused",
  "reduce",
  "explicit",
]);
export const NEG_WORDS = new Set([
  "lost",
  "friction",
  "delays",
  "stall",
  "dangerously",
  "blur",
  "forced",
  "downsides",
  "miss",
  "longer",
  "harder",
  "hesitate",
  "burnout",
  "drain",
  "faster",
  "exhaustion",
  "creeps",
  "stressful",
  "isolating",
  "waiting",
  "blocked",
  "bug",
  "slowed",
  "bottlenecks",
  "fatigue",
]);
export const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "with",
  "have",
  "this",
  "from",
  "your",
  "what",
  "when",
  "where",
  "about",
  "into",
  "they",
  "their",
  "there",
  "been",
  "were",
  "just",
  "more",
  "than",
  "some",
  "also",
  "much",
  "very",
  "interviewer",
  "how",
  "has",
  "are",
  "was",
  "but",
  "not",
  "can",
  "our",
  "all",
  "had",
  "who",
  "one",
  "two",
  "still",
  "does",
  "like",
  "right",
  "now",
  "feel",
  "felt",
  "made",
  "make",
  "take",
  "takes",
  "every",
  "over",
  "being",
  "because",
  "without",
  "before",
  "after",
  "first",
  "most",
  "other",
  "would",
  "could",
  "should",
  "you",
  "she",
  "his",
  "her",
  "its",
  "maya",
  "david",
  "elena",
  "samira",
  "work",
  "team",
  "time",
  "people",
]);
