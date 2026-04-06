/**
 * Light Reach Pattern Library — operator-led content system.
 * Used by admin Patterns UI and content creation to guide drafts.
 */

export type LrStage = "relate" | "reframe" | "prove" | "invite" | "react";

export type LrFormatSlug =
  | "demo"
  | "workflow_breakdown"
  | "operator_memo"
  | "use_case_stack"
  | "launch_lr"
  | "proof_cta_combo"
  | "before_after"
  | "speed_proof"
  | "cost_compression"
  | "workflow_collapse"
  | "step_reduction"
  | "output_transformation"
  | "poll_split"
  | "keyword_cta"
  | "diagnostic_ask"
  | "system_access"
  | "breakdown_offer"
  | "talking_head"
  | "carousel"
  | "thread";

export type LrPattern = {
  slug: string;
  number: number;
  stage: LrStage;
  name: string;
  coreIdea: string;
  hookExamples: string[];
  bestUseCases: string[];
  bestPlatforms: string[];
  whyItWorks: string;
  /** Filter / apply: ties patterns to format mechanics */
  formatTags: LrFormatSlug[];
  /** Stored on content rows when this pattern is applied */
  primaryFormatMechanic: string;
  /** Optional second-line format hints */
  secondaryFormatMechanics?: string[];
  /** Suggested evidence / outcome for the draft */
  suggestedEvidenceModes?: string[];
  suggestedOutcomeDrivers?: string[];
  suggestedInteractionMode?: string;
};

export type LrFormatEntry = {
  slug: LrFormatSlug;
  name: string;
  structure: string[];
  bestUseCases: string[];
  rule?: string;
};

export const LR_CORE_THESIS =
  "Most teams don't have a tool problem — they have a decision → execution gap.";

export const LR_WHAT_TO_AVOID: string[] = [
  "Generic AI commentary",
  "Feature lists without workflow relevance",
  "Vague productivity advice",
  "Motivational posting without proof",
  "Over-explaining simple ideas",
  "Using every platform the same way",
  "Reacting to every trend without a systems angle",
];

export const LR_QA_CHECKLIST: { category: string; items: string[] }[] = [
  {
    category: "Clarity",
    items: [
      "Is the problem legible in the first line or first seconds?",
      "Is the hook sharper than the explanation?",
    ],
  },
  {
    category: "Positioning",
    items: [
      "Does this sound like Light Reach, or generic B2B SaaS?",
      "Is the decision → execution gap visible?",
    ],
  },
  {
    category: "Proof",
    items: [
      "Is there visible or concrete proof?",
      "If not, is the post at least delivering a strong reframe?",
    ],
  },
  {
    category: "Platform fit",
    items: [
      "Show-first enough for TikTok?",
      "Compressed enough for X?",
      "Contextual enough for LinkedIn?",
    ],
  },
  {
    category: "Conversion",
    items: [
      "If there is a CTA, is it bounded and useful?",
      "If there is no CTA, is the post still strategically valuable?",
    ],
  },
];

export const LR_CONTENT_PRINCIPLES: string[] = [
  "Start with workflow pain, not generic AI commentary.",
  "Use operator language: shipping, ownership, handoffs, friction, ambiguity, execution, decision load.",
  "Show transformation whenever possible.",
  "Explain less, show more (especially short-form).",
  "Every post should ladder upward: relate → authority → proof → invite.",
];

export const LR_WEEKLY_SEQUENCE: {
  day: string;
  patternType: string;
  strategicGoal: string;
}[] = [
  { day: "Day 1", patternType: "Relate", strategicGoal: "Reach and recognition" },
  { day: "Day 2", patternType: "Prove", strategicGoal: "Trust through visible transformation" },
  { day: "Day 3", patternType: "Reframe", strategicGoal: "Authority and model shift" },
  { day: "Day 4", patternType: "Relate", strategicGoal: "Repeat recognition" },
  { day: "Day 5", patternType: "Invite", strategicGoal: "Capture response and signal" },
  { day: "Day 6", patternType: "Prove", strategicGoal: "Reinforce trust" },
  { day: "Day 7", patternType: "React", strategicGoal: "Relevance without identity drift" },
];

/** Section 8 — product-specific pattern and proof shortcuts */
export const LR_PRODUCT_PLAYBOOK: Record<
  "compress" | "foundry" | "actionary",
  { bestFitPatterns: string[]; bestProofTypes: string[]; bestHooks: string[] }
> = {
  compress: {
    bestFitPatterns: [
      "Cost compression",
      "Tool illusion",
      "Step reduction",
      "Feature skepticism",
      "Output transformation",
    ],
    bestProofTypes: [
      "Same task, different model routing",
      "Cost delta",
      "Quality preserved, spend reduced",
    ],
    bestHooks: [
      "Same output. Lower cost.",
      "Routing > better models.",
      "You're overspending because every request gets the same treatment.",
    ],
  },
  foundry: {
    bestFitPatterns: [
      "Translation layer",
      "Ownership gap",
      "Before / after",
      "Workflow collapse",
      "Execution loop",
    ],
    bestProofTypes: [
      "PRD → tasks",
      "Tasks → owners",
      "Fewer handoffs",
      "Clearer execution path",
    ],
    bestHooks: [
      "Specs don't ship. Systems do.",
      "Most teams don't fail at planning. They fail at translation.",
      "This turns a PRD into execution-ready work.",
    ],
  },
  actionary: {
    bestFitPatterns: [
      "Meeting → action transformation",
      "Ownership gap",
      "Step reduction",
      "Workflow collapse",
      "Diagnostic ask",
    ],
    bestProofTypes: [
      "Meeting transcript → actions",
      "Actions → owners",
      "Discussion → execution",
    ],
    bestHooks: [
      "Meetings don't fail because of discussion.",
      "They fail because nothing turns into action.",
      "Watch this meeting become execution.",
    ],
  },
};

export const LR_PLATFORM_RULES: Record<
  "tiktok" | "x" | "linkedin",
  { formula: string; types: string[]; rules: string[] }
> = {
  tiktok: {
    formula: "Outcome → Workflow → Result",
    types: [
      "before/after",
      "screen recordings",
      "meeting-to-action",
      "PRD-to-task",
      "routing cost demos",
    ],
    rules: [
      "Show first, explain second.",
      "Minimal, sharp text overlays.",
      "Visual proof whenever possible.",
    ],
  },
  x: {
    formula: "Insight → Punchline",
    types: [
      "contrarian takes",
      "operator reframes",
      "fast reactions",
      "one-line theses",
    ],
    rules: [
      "One idea only.",
      "Compress hard.",
      "Avoid explanation unless necessary.",
      "Write for repostability.",
    ],
  },
  linkedin: {
    formula: "Context → Mechanism → Business impact",
    types: [
      "operator memos",
      "workflow breakdowns",
      "strategic proof",
      "case-backed explainers",
    ],
    rules: [
      "Slightly longer setup is okay.",
      "Bullets improve scanability.",
      "Always explain team impact.",
      "Pair proof with business consequence.",
    ],
  },
};

export const LR_FORMAT_ENTRIES: LrFormatEntry[] = [
  {
    slug: "demo",
    name: "Demo",
    structure: ["Outcome", "Workflow", "Result"],
    bestUseCases: ["TikTok / Reels", "product surfaces", "transformation clips"],
    rule: "Always show what changed before explaining why it matters.",
  },
  {
    slug: "workflow_breakdown",
    name: "Workflow breakdown",
    structure: [
      "Define outcome",
      "Remove decisions",
      "Assign ownership",
      "Execute",
      "Tighten",
    ],
    bestUseCases: ["LinkedIn carousel", "talking-head explainers", "save-driven content"],
  },
  {
    slug: "operator_memo",
    name: "Operator memo",
    structure: ["pain", "diagnosis", "why teams get this wrong", "clearer model"],
    bestUseCases: ["Short, direct founder/operator voice"],
    rule: "Short, direct, confident, grounded in work.",
  },
  {
    slug: "use_case_stack",
    name: "Use case stack",
    structure: [
      "Don't say: AI improves productivity.",
      "Say: generate PRD → tasks → owners → workflow → fewer handoffs.",
    ],
    bestUseCases: ["Tasks are easier to believe than categories."],
  },
  {
    slug: "launch_lr",
    name: "Launch (Light Reach version)",
    structure: [
      "This removes N decisions from your workflow.",
      "This turns meetings into execution.",
      "This replaces N steps with one system.",
    ],
    bestUseCases: ["Feature drops tied to workflow impact"],
  },
  {
    slug: "proof_cta_combo",
    name: "Proof + CTA combo",
    structure: ["show result", "one-sentence explanation", "CTA immediately after"],
    bestUseCases: ["Bounded conversion after proof"],
  },
];

export const LR_PATTERNS: LrPattern[] = [
  {
    slug: "shipping-problem",
    number: 1,
    stage: "relate",
    name: "Shipping problem",
    coreIdea:
      "Most teams think they have an AI or tooling problem; in reality they have a shipping problem.",
    hookExamples: [
      "Most teams don't have an AI problem.\nThey have a shipping problem.",
      "The issue isn't tools. It's what sits between decisions and output.",
    ],
    bestUseCases: [
      "Broad audience awareness",
      "Opening posts in a sequence",
      "Category-level positioning",
    ],
    bestPlatforms: ["LinkedIn", "X", "TikTok talking-head"],
    whyItWorks:
      "Reframes familiar pain simply and introduces the decision → execution thesis immediately.",
    formatTags: ["operator_memo", "talking_head"],
    primaryFormatMechanic: "lr_relate_shipping_problem",
    suggestedEvidenceModes: ["reasoned"],
    suggestedOutcomeDrivers: ["trust_building", "saves"],
  },
  {
    slug: "decision-overload",
    number: 2,
    stage: "relate",
    name: "Decision overload",
    coreIdea:
      "Teams feel overwhelmed by tools; they're overwhelmed by unfinished decisions and branching paths.",
    hookExamples: [
      "You're not overwhelmed by tools.\nYou're overwhelmed by unfinished decisions.",
      "More tools didn't create speed. They created more choices.",
    ],
    bestUseCases: ["Tool sprawl", "AI workflow fatigue", "Stack critique"],
    bestPlatforms: ["X", "LinkedIn", "Short-form direct address"],
    whyItWorks: "Moves the conversation from software abundance to decision friction.",
    formatTags: ["operator_memo", "thread"],
    primaryFormatMechanic: "lr_relate_decision_overload",
  },
  {
    slug: "tool-illusion",
    number: 3,
    stage: "relate",
    name: "Tool illusion",
    coreIdea:
      "Opening many tools for one task isn't sophistication — it's fragmentation.",
    hookExamples: [
      "Opening five tools for one task is not sophistication.\nIt's a workflow problem.",
      "More tabs rarely means more leverage.",
    ],
    bestUseCases: ["Compress-related content", "Workflow simplification", "Anti-bloat"],
    bestPlatforms: ["X", "LinkedIn"],
    whyItWorks: "Recognizable, modern pain with business relevance.",
    formatTags: ["operator_memo", "demo"],
    primaryFormatMechanic: "lr_relate_tool_illusion",
  },
  {
    slug: "ownership-gap",
    number: 4,
    stage: "relate",
    name: "Ownership gap",
    coreIdea: "Work stalls because no decision has a clear owner — not because the work is hard.",
    hookExamples: [
      "You're not stuck.\nYou're sitting on decisions no one owns.",
      "Most execution delays are ownership delays in disguise.",
    ],
    bestUseCases: ["Foundry", "Team coordination", "Product and ops audiences"],
    bestPlatforms: ["LinkedIn", "X"],
    whyItWorks: "Names a hidden execution bottleneck.",
    formatTags: ["workflow_breakdown", "operator_memo"],
    primaryFormatMechanic: "lr_relate_ownership_gap",
  },
  {
    slug: "ai-reality",
    number: 5,
    stage: "relate",
    name: "AI reality",
    coreIdea: "AI exposed messy workflows — it didn't magically fix them.",
    hookExamples: [
      "AI didn't replace the work.\nIt exposed messy workflows.",
      "The model isn't the mess. The process is.",
    ],
    bestUseCases: ["Anti-hype", "Workflow cleanup", "Operator POV"],
    bestPlatforms: ["X", "LinkedIn", "TikTok"],
    whyItWorks: "Grounded tone without sounding anti-AI.",
    formatTags: ["operator_memo", "talking_head"],
    primaryFormatMechanic: "lr_relate_ai_reality",
  },
  {
    slug: "handoff-fatigue",
    number: 6,
    stage: "relate",
    name: "Handoff fatigue",
    coreIdea: "Too many handoffs dilute ownership and clarity — not laziness.",
    hookExamples: [
      "Speed dies in handoffs.",
      "More handoffs = more uncertainty.",
      "If the work changes hands five times, no one owns the outcome.",
    ],
    bestUseCases: ["Foundry proof", "Process design", "Execution breakdowns"],
    bestPlatforms: ["LinkedIn", "X"],
    whyItWorks: "Names a hidden systems issue in simple language.",
    formatTags: ["workflow_breakdown", "before_after"],
    primaryFormatMechanic: "lr_relate_handoff_fatigue",
  },
  {
    slug: "execution-loop",
    number: 7,
    stage: "reframe",
    name: "Execution loop",
    coreIdea: "Fast teams run a tighter loop: Decide → Execute → Review → Tighten.",
    hookExamples: [
      "Fast teams run this loop:\nDecide → Execute → Review → Tighten",
      "Most teams stop at decide.",
    ],
    bestUseCases: ["LinkedIn thought leadership", "Carousel", "Framework content"],
    bestPlatforms: ["LinkedIn", "X"],
    whyItWorks: "Compresses Light Reach operating philosophy into a system.",
    formatTags: ["carousel", "workflow_breakdown", "operator_memo"],
    primaryFormatMechanic: "lr_reframe_execution_loop",
    secondaryFormatMechanics: ["framework_loop"],
  },
  {
    slug: "judgment-bottleneck",
    number: 8,
    stage: "reframe",
    name: "Judgment bottleneck",
    coreIdea: "The bottleneck is judgment and system design — not raw output.",
    hookExamples: [
      "The bottleneck is no longer production.\nIt's judgment.",
      "AI made production easier. It made judgment more important.",
    ],
    bestUseCases: ["Operator memo", "Founder voice", "Business education"],
    bestPlatforms: ["LinkedIn", "X"],
    whyItWorks: "Shifts from more output to better decisions.",
    formatTags: ["operator_memo"],
    primaryFormatMechanic: "lr_reframe_judgment_bottleneck",
  },
  {
    slug: "context-trap",
    number: 9,
    stage: "reframe",
    name: "Context trap",
    coreIdea: "More context often creates ambiguity; clear decisions speed teams up.",
    hookExamples: [
      "More context slows teams down.\nClear decisions speed them up.",
      "Better output is usually a clarity problem, not a context problem.",
    ],
    bestUseCases: ["LinkedIn explainers", "Foundry", "PRD commentary"],
    bestPlatforms: ["LinkedIn"],
    whyItWorks: "Challenges a common but unhelpful assumption.",
    formatTags: ["operator_memo", "workflow_breakdown"],
    primaryFormatMechanic: "lr_reframe_context_trap",
  },
  {
    slug: "prompt-myth",
    number: 10,
    stage: "reframe",
    name: "Prompt myth",
    coreIdea: "Longer prompts often signal unclear thinking, not stronger execution.",
    hookExamples: [
      "More prompts ≠ better results.\nClarity does.",
      "If the prompt keeps growing, the system is probably unclear.",
    ],
    bestUseCases: ["AI workflow content", "Operator critique", "Short video explainers"],
    bestPlatforms: ["X", "LinkedIn", "TikTok"],
    whyItWorks: "Systems thinking in an AI-native problem frame.",
    formatTags: ["operator_memo", "talking_head"],
    primaryFormatMechanic: "lr_reframe_prompt_myth",
  },
  {
    slug: "system-vs-stack",
    number: 11,
    stage: "reframe",
    name: "System vs stack",
    coreIdea: "Leverage lives in systems and operating logic — not in tool count.",
    hookExamples: [
      "Not a stack.\nA system that removes decisions.",
      "The stack matters less than the operating logic between the tools.",
    ],
    bestUseCases: ["Compress positioning", "Category framing", "Broad POV"],
    bestPlatforms: ["LinkedIn", "X"],
    whyItWorks: "Pulls the audience from products to systems.",
    formatTags: ["operator_memo", "use_case_stack"],
    primaryFormatMechanic: "lr_reframe_system_vs_stack",
  },
  {
    slug: "translation-layer",
    number: 12,
    stage: "reframe",
    name: "Translation layer",
    coreIdea: "Many failures happen between strategy and work — not at either endpoint.",
    hookExamples: [
      "Teams don't fail at deciding.\nThey fail at translating decisions into execution.",
      "The most expensive layer is usually the one no one sees.",
    ],
    bestUseCases: ["Foundry", "Execution ops", "Product–engineering coordination"],
    bestPlatforms: ["LinkedIn"],
    whyItWorks: "Precise wedge for Light Reach.",
    formatTags: ["workflow_breakdown", "operator_memo"],
    primaryFormatMechanic: "lr_reframe_translation_layer",
  },
  {
    slug: "before-after",
    number: 13,
    stage: "prove",
    name: "Before / after",
    coreIdea: "Show state before and after the system change.",
    hookExamples: [
      "Before: 6 handoffs\nAfter: 2\nThis is what speed looks like.",
    ],
    bestUseCases: ["TikTok / Reels", "LinkedIn carousel", "Actionary and Foundry demos"],
    bestPlatforms: ["TikTok", "LinkedIn", "Reels"],
    whyItWorks: "Visual comparison creates credibility.",
    formatTags: ["before_after", "demo", "proof_cta_combo"],
    primaryFormatMechanic: "lr_prove_before_after",
    suggestedEvidenceModes: ["result_evidence", "process_evidence"],
  },
  {
    slug: "speed-proof",
    number: 14,
    stage: "prove",
    name: "Speed proof",
    coreIdea: "Speed came from removing or clarifying decisions — not from hustle alone.",
    hookExamples: [
      "This shipped in 3 days.\nNot because we worked faster.\nBecause we removed 2 unnecessary decisions.",
    ],
    bestUseCases: ["Build in public", "Operator proof", "Case-backed performance"],
    bestPlatforms: ["LinkedIn", "X"],
    whyItWorks: "Reframes speed as a systems outcome.",
    formatTags: ["speed_proof", "operator_memo"],
    primaryFormatMechanic: "lr_prove_speed_proof",
  },
  {
    slug: "cost-compression",
    number: 15,
    stage: "prove",
    name: "Cost compression",
    coreIdea: "Cost dropped from routing and system design — not from vague cheap-tool swaps.",
    hookExamples: [
      "$20/week → $20/month\nSame output. Better routing.",
      "We didn't downgrade quality. We removed waste.",
    ],
    bestUseCases: ["Compress demos", "Cost proof", "LLM usage education"],
    bestPlatforms: ["TikTok", "LinkedIn"],
    whyItWorks: "Legible business outcome.",
    formatTags: ["cost_compression", "demo", "output_transformation"],
    primaryFormatMechanic: "lr_prove_cost_compression",
  },
  {
    slug: "workflow-collapse",
    number: 16,
    stage: "prove",
    name: "Workflow collapse",
    coreIdea: "A long workflow can shrink dramatically when the translation layer works.",
    hookExamples: [
      "Watch this 30-minute workflow disappear.",
      "This used to be three tools and two handoffs.",
    ],
    bestUseCases: ["TikTok / Reels", "Product demos", "Screen recordings"],
    bestPlatforms: ["TikTok", "Reels"],
    whyItWorks: "Highly visual and platform-native.",
    formatTags: ["workflow_collapse", "demo"],
    primaryFormatMechanic: "lr_prove_workflow_collapse",
  },
  {
    slug: "step-reduction",
    number: 17,
    stage: "prove",
    name: "Step reduction",
    coreIdea: "Fewer steps is instantly legible as operational improvement.",
    hookExamples: [
      "We didn't work faster.\nWe removed steps.",
      "Execution speed is often just step reduction.",
    ],
    bestUseCases: ["Short-form education", "Workflow demos", "LinkedIn hybrid"],
    bestPlatforms: ["LinkedIn", "TikTok", "X"],
    whyItWorks: "Makes operations legible.",
    formatTags: ["step_reduction", "workflow_breakdown"],
    primaryFormatMechanic: "lr_prove_step_reduction",
  },
  {
    slug: "output-transformation",
    number: 18,
    stage: "prove",
    name: "Output transformation",
    coreIdea: "Show concrete input → concrete output (PRD→tasks, meeting→actions, routing→cost).",
    hookExamples: [
      "PRD → tasks + owners",
      "Meeting → actions + accountability",
      "Request → cheaper routing + cost reduction",
    ],
    bestUseCases: ["Most product-native Light Reach proof"],
    bestPlatforms: ["TikTok", "LinkedIn", "Demo clips"],
    whyItWorks: "Transformation is visible and specific.",
    formatTags: ["output_transformation", "demo"],
    primaryFormatMechanic: "lr_prove_output_transformation",
  },
  {
    slug: "keyword-cta",
    number: 19,
    stage: "invite",
    name: "Keyword CTA",
    coreIdea: "Lightweight unlock in exchange for a comment.",
    hookExamples: [
      'Comment "flow" and we\'ll send the system.',
      'Comment "system" and we\'ll show the workflow.',
    ],
    bestUseCases: ["TikTok", "LinkedIn light CTA", "Workflow reveal offers"],
    bestPlatforms: ["TikTok", "LinkedIn", "X"],
    whyItWorks: "Low friction while capturing intent.",
    formatTags: ["keyword_cta", "proof_cta_combo"],
    primaryFormatMechanic: "lr_invite_keyword_cta",
    suggestedInteractionMode: "comment_debate",
  },
  {
    slug: "diagnostic-ask",
    number: 20,
    stage: "invite",
    name: "Diagnostic ask",
    coreIdea: "Ask the audience to name their bottleneck — research disguised as content.",
    hookExamples: [
      "What part of your workflow feels heavier than it should?",
      "Where does your process slow down most?",
    ],
    bestUseCases: ["Engagement", "Audience research", "Community"],
    bestPlatforms: ["LinkedIn", "X", "Threads"],
    whyItWorks: "Produces signal, not only engagement.",
    formatTags: ["diagnostic_ask", "poll_split"],
    primaryFormatMechanic: "lr_invite_diagnostic_ask",
  },
  {
    slug: "system-access",
    number: 21,
    stage: "invite",
    name: "System access",
    coreIdea: "Position the workflow as accessible on opt-in.",
    hookExamples: [
      'Want the workflow? Comment "system."',
      "Want the breakdown? We'll send it.",
    ],
    bestUseCases: ["Conversion without hard sell"],
    bestPlatforms: ["TikTok", "LinkedIn"],
    whyItWorks: "Curiosity → bounded next step.",
    formatTags: ["system_access", "keyword_cta"],
    primaryFormatMechanic: "lr_invite_system_access",
  },
  {
    slug: "breakdown-offer",
    number: 22,
    stage: "invite",
    name: "Breakdown offer",
    coreIdea: "Offer to analyze or improve a workflow the audience submits.",
    hookExamples: [
      "Comment your workflow and we'll break it down.",
      "Drop your stack and we'll show where decisions are slowing you down.",
    ],
    bestUseCases: ["Diagnostic positioning", "Operator-led brand"],
    bestPlatforms: ["LinkedIn", "X"],
    whyItWorks: "Positions Light Reach as diagnostic.",
    formatTags: ["breakdown_offer"],
    primaryFormatMechanic: "lr_invite_breakdown_offer",
  },
  {
    slug: "poll-split-decision",
    number: 23,
    stage: "invite",
    name: "Poll / split decision",
    coreIdea: "Force a choice between two workflow behaviors or beliefs.",
    hookExamples: [
      "Do you review AI-generated code before shipping?\n👀 Yes, every line\n🚀 If it passes, I ship it",
    ],
    bestUseCases: ["Participation", "Surface norms and beliefs"],
    bestPlatforms: ["Threads", "LinkedIn", "X"],
    whyItWorks: "Engagement plus belief signal.",
    formatTags: ["poll_split"],
    primaryFormatMechanic: "lr_invite_poll_split",
  },
  {
    slug: "feature-skepticism",
    number: 24,
    stage: "react",
    name: "Feature skepticism",
    coreIdea: "A feature matters only if it reduces decision load or execution friction.",
    hookExamples: [
      "New feature ≠ progress.\nDoes it reduce decisions — or add more?",
    ],
    bestUseCases: ["Hot takes tied to thesis", "Product news"],
    bestPlatforms: ["X", "LinkedIn"],
    whyItWorks: "Stays relevant while reinforcing worldview.",
    formatTags: ["operator_memo", "launch_lr"],
    primaryFormatMechanic: "lr_react_feature_skepticism",
  },
  {
    slug: "market-reframe",
    number: 25,
    stage: "react",
    name: "Market reframe",
    coreIdea: "Move from headline excitement to systems and workflow impact.",
    hookExamples: [
      "Everyone is watching features.\nWe're watching workflow shifts.",
      "The product update is not the story. The behavior change is.",
    ],
    bestUseCases: ["Category / market moves"],
    bestPlatforms: ["LinkedIn", "X"],
    whyItWorks: "High-signal operator move.",
    formatTags: ["operator_memo"],
    primaryFormatMechanic: "lr_react_market_reframe",
  },
  {
    slug: "update-translation",
    number: 26,
    stage: "react",
    name: "Update translation",
    coreIdea: "Interpret small updates through operator impact (fewer handoffs, less friction).",
    hookExamples: [
      "Small update.\nBig reduction in decision friction.",
      "This matters because it removes one more invisible handoff.",
    ],
    bestUseCases: ["Product changelog framing"],
    bestPlatforms: ["LinkedIn", "X"],
    whyItWorks: "Trains the audience to trust your framing.",
    formatTags: ["launch_lr", "operator_memo"],
    primaryFormatMechanic: "lr_react_update_translation",
  },
];

// Fix TypeScript: I added suggestedInteractionMode on one pattern but didn't add to type
// I'll extend LrPattern type with optional suggestedInteractionMode

export type LrGoalFilterId =
  | "relate"
  | "reframe"
  | "prove"
  | "invite"
  | "react";

export const GOAL_FILTER_OPTIONS: {
  id: LrGoalFilterId;
  label: string;
  description: string;
}[] = [
  { id: "relate", label: "Relate", description: "Reach — “this feels true.”" },
  {
    id: "reframe",
    label: "Reframe",
    description: "Authority (not generic “explain”) — “I’ve been thinking about this wrong.”",
  },
  { id: "prove", label: "Prove", description: "Trust — “this actually works.”" },
  { id: "invite", label: "Invite", description: "Conversion — bounded next step." },
  { id: "react", label: "React", description: "Relevance without identity drift." },
];

function stageToPrimaryJob(stage: LrStage): string {
  switch (stage) {
    case "relate":
      return "Relate";
    case "reframe":
      return "Reframe";
    case "prove":
      return "Prove";
    case "invite":
      return "Invite";
    case "react":
      return "React";
    default: {
      const _x: never = stage;
      return _x;
    }
  }
}

export function getPatternBySlug(slug: string): LrPattern | undefined {
  return LR_PATTERNS.find((p) => p.slug === slug);
}

/** Resolve library pattern from stored `primary_format_mechanic` on content. */
export function getPatternByPrimaryFormatMechanic(
  primaryFormatMechanic: string | undefined,
): LrPattern | undefined {
  if (!primaryFormatMechanic?.trim()) return undefined;
  const mec = primaryFormatMechanic.trim();
  return LR_PATTERNS.find((p) => p.primaryFormatMechanic === mec);
}

export function getLrFormatEntryBySlug(
  slug: string,
): LrFormatEntry | undefined {
  return LR_FORMAT_ENTRIES.find((f) => f.slug === slug);
}

export function searchPatterns(query: string): LrPattern[] {
  const q = query.trim().toLowerCase();
  if (!q) return LR_PATTERNS;
  return LR_PATTERNS.filter((p) => {
    const blob = [
      p.name,
      p.coreIdea,
      ...p.hookExamples,
      ...p.bestUseCases,
      p.whyItWorks,
      p.slug,
    ]
      .join(" ")
      .toLowerCase();
    return blob.includes(q);
  });
}

export function filterPatternsByStage(
  patterns: LrPattern[],
  goal: LrGoalFilterId | null,
): LrPattern[] {
  if (!goal) return patterns;
  return patterns.filter((p) => p.stage === goal);
}

export function filterPatternsByFormatSlug(
  patterns: LrPattern[],
  formatSlug: LrFormatSlug | "",
): LrPattern[] {
  if (!formatSlug) return patterns;
  return patterns.filter((p) => p.formatTags.includes(formatSlug));
}

export function allFormatSlugsFromPatterns(): LrFormatSlug[] {
  const s = new Set<LrFormatSlug>();
  for (const p of LR_PATTERNS) {
    for (const t of p.formatTags) s.add(t);
  }
  return [...s].sort((a, b) => a.localeCompare(b));
}

export function buildPatternNotesDraft(p: LrPattern): string {
  const lines: string[] = [];
  lines.push(`[Light Reach pattern: ${p.name} (#${p.number})]`);
  lines.push("");
  lines.push(`Core idea: ${p.coreIdea}`);
  lines.push("");
  lines.push("Thesis to weave (explicit or implicit):");
  lines.push(LR_CORE_THESIS);
  lines.push("");
  lines.push("Hook options:");
  for (const h of p.hookExamples) {
    lines.push(`• ${h.replace(/\n/g, " / ")}`);
  }
  lines.push("");
  lines.push("Best use cases:");
  for (const u of p.bestUseCases) lines.push(`• ${u}`);
  lines.push("");
  lines.push("Platforms: " + p.bestPlatforms.join(", "));
  lines.push("");
  lines.push(`Why it works: ${p.whyItWorks}`);
  lines.push("");
  lines.push("Questions to answer in the post:");
  lines.push("• What decision is slowing this workflow down?");
  lines.push("• What misconception is causing the bottleneck?");
  lines.push("• What changed after the system improved?");
  lines.push("• What should the audience do next?");
  return lines.join("\n");
}

export type AppliedPatternFields = {
  primary_job: string;
  primary_format_mechanic: string;
  secondary_format_mechanics: string;
  attention_hook: string;
  pattern_notes: string;
  evidenceModes?: string[];
  outcome_driver?: string;
  interaction_mode?: string;
};

/** Partial fields merged into the content form (pattern or format scaffold). */
export type LrContentDraftPatch = {
  primary_job?: string;
  primary_format_mechanic?: string;
  secondary_format_mechanics?: string;
  attention_hook?: string;
  pattern_notes?: string;
  evidenceModes?: string[];
  outcome_driver?: string;
  interaction_mode?: string;
};

export function buildFormatNotesDraft(f: LrFormatEntry): string {
  const lines: string[] = [];
  lines.push(`[Light Reach format: ${f.name}]`);
  lines.push("");
  lines.push("Structure:");
  f.structure.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
  lines.push("");
  lines.push("Best for:");
  for (const u of f.bestUseCases) lines.push(`• ${u}`);
  if (f.rule) {
    lines.push("");
    lines.push(`Rule: ${f.rule}`);
  }
  return lines.join("\n");
}

export function applyLrFormatEntryToContentFields(
  f: LrFormatEntry,
): LrContentDraftPatch {
  return {
    primary_format_mechanic: `lr_format_${f.slug}`,
    pattern_notes: buildFormatNotesDraft(f),
  };
}

export function applyLrPatternToContentFields(p: LrPattern): AppliedPatternFields {
  const hooks = p.hookExamples.join("\n\n");
  const secondaries = p.secondaryFormatMechanics?.join("\n") ?? "";
  const ev = p.suggestedEvidenceModes;
  const od = p.suggestedOutcomeDrivers;
  return {
    primary_job: stageToPrimaryJob(p.stage),
    primary_format_mechanic: p.primaryFormatMechanic,
    secondary_format_mechanics: secondaries,
    attention_hook: hooks,
    pattern_notes: buildPatternNotesDraft(p),
    ...(ev?.length ? { evidenceModes: ev } : {}),
    ...(od?.length ? { outcome_driver: od.join("\n") } : {}),
    ...(p.suggestedInteractionMode
      ? { interaction_mode: p.suggestedInteractionMode }
      : {}),
  };
}

export function patternApplyToDraftPatch(
  a: AppliedPatternFields,
): LrContentDraftPatch {
  return {
    primary_job: a.primary_job,
    primary_format_mechanic: a.primary_format_mechanic,
    secondary_format_mechanics: a.secondary_format_mechanics,
    attention_hook: a.attention_hook,
    pattern_notes: a.pattern_notes,
    ...(a.evidenceModes?.length ? { evidenceModes: a.evidenceModes } : {}),
    ...(a.outcome_driver ? { outcome_driver: a.outcome_driver } : {}),
    ...(a.interaction_mode ? { interaction_mode: a.interaction_mode } : {}),
  };
}
