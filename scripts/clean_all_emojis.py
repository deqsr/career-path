"""
Clean all emojis from all YAML modules in apps/api/app/content/modules/
"""

import glob
import pathlib
import re

EMOJI_PATTERN = re.compile(
    r"[\U00010000-\U0010ffff\u2600-\u27bf\ufe0f\u200d\u2300-\u23ff\u2b50\u2b55]\s*"
)

for file_path in sorted(glob.glob("apps/api/app/content/modules/*.yaml")):
    p = pathlib.Path(file_path)
    text = p.read_text(encoding="utf-8")
    matches = EMOJI_PATTERN.findall(text)
    if matches:
        print(f"Removing {len(matches)} emojis from {p.name}...")
        cleaned = EMOJI_PATTERN.sub("", text)
        p.write_text(cleaned, encoding="utf-8")
    else:
        print(f"Clean (0 emojis): {p.name}")

print("All module YAMLs are 100% free of emojis!")
