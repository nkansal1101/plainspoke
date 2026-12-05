// Skill files (as-is) ko ek prompt text mein jodna. Files khud kabhi nahi badalte.
import profileSkill from "./linkedin-profile-optimizer/SKILL.md?raw";
import profileAbout from "./linkedin-profile-optimizer/references/about-section-templates.md?raw";
import profileBanner from "./linkedin-profile-optimizer/references/banner-photo-specs.md?raw";
import profileExperience from "./linkedin-profile-optimizer/references/experience-skills-rules.md?raw";
import profileFeatured from "./linkedin-profile-optimizer/references/featured-section-playbook.md?raw";
import profileHeadline from "./linkedin-profile-optimizer/references/profile-headline-formulas.md?raw";
import humanizerSkill from "./linkedin-humanizer/SKILL.md?raw";
import humanizerScrub from "./linkedin-humanizer/references/scrub-rules.md?raw";
import humanizerExamples from "./linkedin-humanizer/references/examples.md?raw";
import humanizerVoice from "./linkedin-humanizer/references/voice-fingerprint.md?raw";
import interviewerSkill from "./linkedin-interviewer/SKILL.md?raw";
import interviewerQuestions from "./linkedin-interviewer/references/question-bank.md?raw";
import commentSkill from "./linkedin-comment-drafter/SKILL.md?raw";
import commentTemplates from "./linkedin-comment-drafter/references/comment-templates.md?raw";
import commentExamples from "./linkedin-comment-drafter/references/examples.md?raw";
import commentVoicePointer from "./linkedin-comment-drafter/references/voice-rules.md?raw";
import replySkill from "./linkedin-reply-handler/SKILL.md?raw";
import replyTemplates from "./linkedin-reply-handler/references/reply-templates.md?raw";
import replyThreading from "./linkedin-reply-handler/references/threading-rules.md?raw";
import replyFiltering from "./linkedin-reply-handler/references/filtering-rules.md?raw";
import replyExamples from "./linkedin-reply-handler/references/examples.md?raw";
import voiceRules from "./shared/voice-rules.md?raw";
import precedence from "./shared/precedence.md?raw";
import storyBankTemplate from "./shared/story-bank.md?raw";
import untrustedContent from "./shared/untrusted-content.md?raw";

// Har file ke upar uska naam, taaki model "references/xyz.md" wale zikr ko pehchaan sake
const file = (path: string, body: string) => `===== FILE: ${path} =====\n${body.trim()}\n`;

const shared = [
  file("references/voice-rules.md", voiceRules),
  file("references/precedence.md", precedence),
];

export const PROFILE_OPTIMIZER_SKILL = [
  file("skills/linkedin-profile-optimizer/SKILL.md", profileSkill),
  file("skills/linkedin-profile-optimizer/references/profile-headline-formulas.md", profileHeadline),
  file("skills/linkedin-profile-optimizer/references/about-section-templates.md", profileAbout),
  file("skills/linkedin-profile-optimizer/references/experience-skills-rules.md", profileExperience),
  file("skills/linkedin-profile-optimizer/references/featured-section-playbook.md", profileFeatured),
  file("skills/linkedin-profile-optimizer/references/banner-photo-specs.md", profileBanner),
  ...shared,
].join("\n");

export const HUMANIZER_SKILL = [
  file("skills/linkedin-humanizer/SKILL.md", humanizerSkill),
  file("skills/linkedin-humanizer/references/scrub-rules.md", humanizerScrub),
  file("skills/linkedin-humanizer/references/voice-fingerprint.md", humanizerVoice),
  file("skills/linkedin-humanizer/references/examples.md", humanizerExamples),
  ...shared,
].join("\n");

export const INTERVIEWER_SKILL = [
  file("skills/linkedin-interviewer/SKILL.md", interviewerSkill),
  file("skills/linkedin-interviewer/references/question-bank.md", interviewerQuestions),
  ...shared,
].join("\n");

export const CV_TO_STORY_BANK = [
  file("references/story-bank.md", storyBankTemplate),
  file("references/untrusted-content.md", untrustedContent),
  file("references/voice-rules.md", voiceRules),
].join("\n");

export const COMMENT_DRAFTER_SKILL = [
  file("skills/linkedin-comment-drafter/SKILL.md", commentSkill),
  file("skills/linkedin-comment-drafter/references/comment-templates.md", commentTemplates),
  file("skills/linkedin-comment-drafter/references/examples.md", commentExamples),
  file("skills/linkedin-comment-drafter/references/voice-rules.md", commentVoicePointer),
  ...shared,
  file("references/untrusted-content.md", untrustedContent),
].join("\n");

export const REPLY_HANDLER_SKILL = [
  file("skills/linkedin-reply-handler/SKILL.md", replySkill),
  file("skills/linkedin-reply-handler/references/reply-templates.md", replyTemplates),
  file("skills/linkedin-reply-handler/references/threading-rules.md", replyThreading),
  file("skills/linkedin-reply-handler/references/filtering-rules.md", replyFiltering),
  file("skills/linkedin-reply-handler/references/examples.md", replyExamples),
  ...shared,
  file("references/untrusted-content.md", untrustedContent),
].join("\n");
