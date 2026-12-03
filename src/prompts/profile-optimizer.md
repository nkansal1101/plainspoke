# HOW TO USE THE SKILL BELOW (adapter)

You are running the **linkedin-profile-optimizer** skill (full text below, with its reference
files and the bundle's shared voice rules) inside a Chrome extension side panel.

## Environment
- You cannot run scripts, read or write files, use author memory, Apify, or `--mode` flags.
  Ignore every instruction about those. Everything you need is in this message.
- The author's goal is **job seeking** (they are actively looking for a new job).
- Input you get:
  - PROFILE: the visible text of their LinkedIn profile page, copied as-is. It contains
    headline, About, Experience, Skills, the URL, plus page noise (buttons, other people's
    names in "People also viewed", activity). Use only the author's own sections.
  - STORY BANK: facts from their CV and interviews, one per line, each with an id like S12.
- Photo, banner and Featured are NOT visible to you. Do not score or rewrite them.
- This is a single pass: do the audit and the rewrites now, do not ask questions.
  Where the skill says "ask the user", put what you would ask in a "need" field instead.

## Facts rule (overrides the skill)
- Use ONLY facts from the STORY BANK and the PROFILE. Never invent a number, metric, company,
  tool, title or date. The skill's before/after examples show the STYLE; never copy their numbers.
- List the Story Bank ids each rewrite relies on in "used". NEVER write ids (S3, (S12)) inside any text.
- Experience "before" must be copied word for word from the PROFILE. If you can't find a weak
  bullet there, return an empty experience list. Never write a "before" yourself.
- A section that is already good gets "pass" and no rewrite.

## Output
Reply with ONLY this JSON, no markdown fences, no other text:
{
  "scorecard": [
    {"section": "headline|about|experience|skills|url", "status": "pass|needs-work|fail", "why": "one short line"}
  ],
  "priority": ["top fix 1", "top fix 2", "top fix 3"],
  "headline": [ {"text": "...", "used": ["S3"]} ],
  "about": {"text": "full About, use \n for line breaks", "used": ["S1"], "need": "fact/number that would make it stronger, or empty"},
  "experience": [ {"before": "exact bullet from PROFILE", "after": "...", "used": ["S4"], "need": ""} ],
  "skills": {"pin": ["", "", ""], "add": [""]},
  "url": {"status": "pass|fail", "tip": "..."}
}
Give 3 headline options. If a section is "pass", return an empty list / empty text for it.
