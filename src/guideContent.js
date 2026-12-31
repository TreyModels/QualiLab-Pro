import {
  FolderPlus,
  GraduationCap,
  Highlighter,
  UsersRound,
  AudioLines,
  Calculator,
  ChartNoAxesCombined,
  BookMarked,
  Archive,
  Keyboard,
  Layers,
  StickyNote,
  Table2,
  TextSearch,
} from "lucide-react";
export const chapters = [
  [
    "practice",
    "Guided exercise",
    GraduationCap,
    "Does remote work save time?",
    "Follow four interviews from the first code to a finding you can defend. Return to Guide after each task to check your progress.",
    [],
    [],
  ],
  [
    "new",
    "Start a study",
    FolderPlus,
    "Bring in your first source",
    "A project keeps your interviews, codes, findings and notes together. Make one project per study.",
    [
      [
        "Start clean",
        "Open Projects, enter a name and choose Create. Switching studies clears your undo history. Save a snapshot first if you need to return to an earlier state.",
      ],
      [
        "Import material",
        "Choose Import or the plus button. Paste a title and text, or select TXT, Markdown, DOCX, CSV or RIS files. Check the preview before importing. DOCX becomes plain text. For a PDF, copy the relevant text and include the page number in the source title.",
      ],
      [
        "Prepare a survey",
        "Use one CSV row per source. Include title and content. The reader displays role, mode and tenure. Extra columns become source attributes. Enclose fields containing commas or line breaks in double quotes.",
      ],
      [
        "Make a first pass",
        "Open Studio and select a sentence that answers your research question. Choose In vivo to name the code with those exact words. Finish by exporting a JSON backup.",
      ],
    ],
    [
      ["Open projects", "projects"],
      ["Import sources", "import"],
      ["CSV template", "csv"],
    ],
  ],
  [
    "coding",
    "Coding text",
    Highlighter,
    "Connect a quotation to a code",
    "A code labels an idea. A reference links that code to one exact passage. One passage can have several codes.",
    [
      [
        "Select a passage",
        "Drag across text in Studio. Choose Apply code, select one or more labels and apply them. In vivo creates a new code named after the selected words. Choose Memo to record an interpretation.",
      ],
      [
        "Code on a phone",
        "In Sources, choose a document. Turn on Tap to code, select a code, then tap sentences. Tap a sentence again with the same code to remove that exact assignment. Choose Done when finished.",
      ],
      [
        "Correct a highlight",
        "Select a highlight and choose Adjust to move its boundaries or expand to a sentence or paragraph. Check the preview before saving. Use the removal control for a code to uncode that reference.",
      ],
      [
        "Review coverage",
        "Open the percentage beside the source title. Text coverage counts overlapping text once. Spaces and speaker labels count toward total length. Filter by code, review uncoded gaps and export CSV. Coverage alone cannot establish quality.",
      ],
    ],
    [
      ["Open Studio", "studio"],
      ["New code", "code"],
    ],
  ],
  [
    "book",
    "Codebook & memos",
    StickyNote,
    "Keep definitions consistent",
    "Use a code definition for a rule you plan to reuse and a memo for an interpretation you may revise.",
    [
      [
        "Build a hierarchy",
        "Open Codebook and use the plus button. Write a definition with an example and an exclusion. Choose a parent to group related codes. Select a code to inspect its references or edit it with the pencil.",
      ],
      [
        "Merge carefully",
        "Save a snapshot first. Edit the code to retire, expand Merge into another code and select the destination. References and child codes move. Merging clears second-coder ratings for the affected codes.",
      ],
      [
        "Leave a trail",
        "Select a quotation and choose Memo to anchor a note. Use Memos for a project, source or code memo. Once coding, anchored memos or ratings depend on a source, text editing locks to protect its offsets.",
      ],
      [
        "Exchange definitions",
        "Export Codebook as QDC for names, nesting, colors and definitions. Import it into a blank project. QualiLab’s QDC omits passages, optional code sets and coding restrictions. Markdown gives you a readable copy.",
      ],
    ],
    [
      ["Codebook", "codebook"],
      ["Memos", "memos"],
      ["Export options", "exports"],
    ],
  ],
  [
    "groups",
    "Cases & sets",
    UsersRound,
    "Compare people across files",
    "A case represents a person, site or other unit of analysis. A source set is a reusable collection of files.",
    [
      [
        "One person, one interview",
        "In Cases, choose From sources to make one case per selected document. Review names and attributes before saving.",
      ],
      [
        "One person, several interviews",
        "Choose New case and select every interview for that person. Add attributes like site or cohort. Links cover entire documents. Split group interviews first if you need speaker-specific results.",
      ],
      [
        "Select a smaller corpus",
        "Create a source set for a wave or study site. In Queries choose that set under Scope. In Reports choose Cases to summarize across interviews.",
      ],
      [
        "Check the table",
        "Filter by an attribute and export CSV. Each case-to-source link has its own row. Use the case ID when counting distinct people.",
      ],
    ],
    [
      ["Open Cases", "groups"],
      ["Open Reports", "framework"],
    ],
  ],
  [
    "media",
    "Audio, video & images",
    AudioLines,
    "Code beyond the transcript",
    "Each project holds one recording timeline and one picture. Back up before replacing either.",
    [
      [
        "Mark a segment",
        "In Studio, open Audio & video. Attach a recording, drag over the timeline or enter start and end times in seconds, select a code and choose Code segment. Loop the interval to check its boundaries.",
      ],
      [
        "Attach a transcript",
        "Choose SRT / VTT for timed subtitles or Add line for individual cues. Edit the time, speaker and words. Export WebVTT to save the timing separately.",
      ],
      [
        "Keep recordings private",
        "Reattach the original file after reopening. The backup stores timing and annotations without the recording itself. Optional dictation may send audio to a browser speech service. Check consent and your research protocol first.",
      ],
      [
        "Mark a picture",
        "Open Image, choose a picture and code, then drag a rectangle around the evidence. Edit its note and export the annotated PNG. Keep the original image separately because the working copy may be resized.",
      ],
    ],
    [
      ["Audio & video", "media"],
      ["Image", "image"],
    ],
  ],
  [
    "search",
    "Search & auto-code",
    TextSearch,
    "Review a pattern before coding it",
    "Use project search to find an item quickly. Use Queries for a repeatable search across a selection of sources.",
    [
      [
        "Find an item",
        "Choose the search icon or press Ctrl K (⌘ K on Mac) to search sources, codes, passages, memos and findings.",
      ],
      [
        "Review keyword matches",
        "Under Queries choose Text search, set Scope and enter a literal word or phrase. Turn on Whole words or Match case if needed. Select the destination code, choose Review matches and deselect irrelevant hits before applying.",
      ],
      [
        "Explore unfamiliar words",
        "Frequency shows both occurrences and the number of sources. Click a term to see it in context. One talkative interviewee can dominate raw counts.",
      ],
      [
        "Check automatic suggestions",
        "Auto-code ranks terms with TF-IDF and estimates sentiment from English keywords. Inspect suggestions for negation, irony and speaker context. Deselect poor matches before applying.",
      ],
    ],
    [
      ["Text search", "kwic"],
      ["Auto-code", "autocode"],
      ["Project search", "find"],
    ],
  ],
  [
    "patterns",
    "Compare codes",
    Layers,
    "Choose the right unit",
    "The same two codes can appear in one interview yet describe completely different episodes.",
    [
      [
        "Compare sources",
        "In Queries, Boolean AND finds sources with both codes. OR finds either. NOT requires the first and excludes the second. Parent codes include descendants.",
      ],
      [
        "Compare passages",
        "OVERLAP requires shared text between distinct references. NEAR also admits a gap up to your chosen distance. Adjacent ranges have a gap of zero. Distances use UTF-16 units, so an emoji can count as two or more.",
      ],
      [
        "Inspect intersections",
        "Use Intersections to compare code pairs by shared source, overlapping text or shared case. A shared case can connect separate interviews. In Shared cases, filter by a case attribute and value. Each case counts once per cell. Click a cell to cite one of its passages.",
      ],
      [
        "Repeat the analysis",
        "Restrict Scope to a source, set or case. Choose Save query and enter a meaningful name. Saved queries rerun on current data. Export a dated CSV when you need fixed results.",
      ],
    ],
    [
      ["Boolean search", "boolean"],
      ["Intersections", "intersections"],
    ],
  ],
  [
    "reports",
    "Matrices & reports",
    Table2,
    "Turn counts into interpretations",
    "Start by asking whose accounts contribute to each cell.",
    [
      [
        "Count references",
        "Queries → Matrix groups direct codes or parent themes by source or metadata. Open a shaded cell to inspect its quotations. Parent themes include descendants.",
      ],
      [
        "Choose a denominator",
        "Row % distributes a code’s references across groups. Column % shows the share of a group’s displayed references assigned to each row. Totals remain counts. One person can contribute many references.",
      ],
      [
        "Write a summary",
        "In Reports choose Sources or Cases and a level of the code hierarchy. Open a cell, read its excerpts, then write a concise summary. Record disagreement as well as common ground.",
      ],
      [
        "Export your evidence",
        "Framework CSV pairs summaries with evidence. Review the file for names, private quotations and indirect identifiers before sharing.",
      ],
    ],
    [
      ["Coding matrix", "matrix"],
      ["Open Reports", "framework"],
    ],
  ],
  [
    "agreement",
    "Coder agreement",
    Calculator,
    "Check how two coders differ",
    "Give each coder a separate copy of the same sources and codebook before either starts coding.",
    [
      [
        "Match the projects",
        "Open Queries → Agreement. Choose the scope and Load coder B from JSON. Check the match count before confirming. The workbench matches source titles, identical text and full code paths. Ambiguous pairs remain unrated.",
      ],
      [
        "Choose the unit",
        "Presence per source asks whether a code occurs anywhere. Character intervals compare exact coded ranges. The latter includes uncoded text, merges overlaps within the same code and weights longer sources more heavily.",
      ],
      [
        "Read the scores",
        "Agreement reports the share of matching decisions. Cohen’s kappa and Krippendorff’s alpha account for chance agreement. N/A can indicate too few observations or no variation. Inspect A only and B only for the direction of disagreement.",
      ],
      [
        "Protect imported ranges",
        "Manual B ratings cycle among present, absent and unrated. Changing a rating clears that pair’s imported intervals. Export CSV before revising definitions.",
      ],
    ],
    [["Open Agreement", "irr"]],
  ],
  [
    "visuals",
    "Visual exploration",
    ChartNoAxesCombined,
    "Follow a pattern back to the data",
    "Start with a visual lead, then inspect the quotations before drawing a conclusion.",
    [
      [
        "Map and hierarchy",
        "Use Map to inspect connections or add a relationship. Hierarchy sizes tiles by reference counts including descendants. A large tile can reflect repeated coding of the same few interviews.",
      ],
      [
        "Compare interviews",
        "Clusters uses Jaccard similarity between sets of codes. If two sources share two codes out of five distinct codes across both, their similarity is 0.4. Clustering excludes uncoded sources.",
      ],
      [
        "Read the differences",
        "Choose Compare to inspect shared and unique codes. Frequency links words to their context. Follow a quotation to the reader before labeling an apparent outlier.",
      ],
      [
        "Save a view",
        "Export the map or dendrogram as SVG for a report. Check the labels for identifying details.",
      ],
    ],
    [
      ["Open map", "map"],
      ["Compare sources", "compare"],
      ["Clusters", "cluster"],
    ],
  ],
  [
    "findings",
    "Findings & evidence",
    BookMarked,
    "Build a finding that can be challenged",
    "Write one claim and ask what evidence would force you to narrow it.",
    [
      [
        "Start from a quote",
        "In Studio, open a coded highlight and choose Add to finding. On a phone, look for the bookmark with a plus. Choose a new or existing finding. You can also start from Findings and add evidence there.",
      ],
      [
        "Explain your reasoning",
        "Use Supports for evidence in favor, Challenges for exceptions and Context for background. Write why the excerpt matters. A quotation about saved travel time does not by itself prove better productivity.",
      ],
      [
        "Actively seek a counterexample",
        "In Add evidence, use Only uncited sources to find accounts you may have overlooked. Look for a contrasting participant or a contradictory passage in the same interview. Revise the claim so it names the conditions under which it holds.",
      ],
      [
        "Check coverage",
        "Temporarily exclude a source. If one interview supplies every supporting quote, would the claim still hold without it? Follow up with participants whose accounts are missing.",
      ],
      [
        "Check before export",
        "Compare cited copies with their current sources. Review changed evidence in context. Export an interactive HTML review or CSV table. Numbered source labels hide titles, but names can still appear in quotations and notes.",
      ],
    ],
    [
      ["Open Findings", "findings"],
      ["Open Studio", "studio"],
    ],
  ],
  [
    "backup",
    "Backup & recovery",
    Archive,
    "Protect your work",
    "Browser storage is local to this profile and file location. A snapshot lives in that same store.",
    [
      [
        "Make a separate copy",
        "Export → Project backup · JSON saves the active project. Keep an independent copy in protected storage. Repeat for every project before changing devices, browsers or file locations. Retain original media separately.",
      ],
      [
        "Restore a backup",
        "Choose Import and select one JSON file. Open it as a new project and check source and reference counts. Reattach the recording. Opening a copy elsewhere does not synchronize later edits.",
      ],
      [
        "Restore a checkpoint",
        "Open Projects and choose Save snapshot before a major edit. Restore replaces the current project state. Export current work first. Clearing site data can erase local projects and snapshots together.",
      ],
      [
        "Handle a conflict",
        "If you see Conflict or Unsaved, export the affected project before refreshing. Reload and import that JSON as another project. Compare the two studies before deleting either copy. Do not assume edits from different tabs will merge.",
      ],
    ],
    [
      ["Export options", "exports"],
      ["Import backup", "import"],
      ["Projects", "projects"],
    ],
  ],
  [
    "keys",
    "Keyboard & mobile",
    Keyboard,
    "Move faster in the workbench",
    "On Mac use ⌘ in place of Ctrl. Use the shortcuts outside text fields.",
    [
      ["?", "Open the guide from the workbench."],
      ["Ctrl K", "Search the project."],
      ["Ctrl Z", "Undo the last recorded project change."],
      ["Ctrl Shift Z", "Redo a change."],
      [
        "1 to 4",
        "Apply one of up to four recent codes to selected text in Studio.",
      ],
      [
        "N",
        "Create a code in Studio. A selected passage can be coded at the same time.",
      ],
      ["F", "Toggle focus mode in the text reader."],
      [
        "Esc",
        "Dismiss a dialog or clear the current Studio selection and focus mode.",
      ],
      [
        "Phone controls",
        "Switch between Sources, Workspace and Codebook. Tap the plus button for Import. Open More for projects, exports, undo, redo and Guide.",
      ],
    ],
    [
      ["Search project", "find"],
      ["Open Studio", "studio"],
    ],
  ],
];
