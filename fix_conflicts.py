
import re
import os

def resolve_file(file_path):
    print(f"Resolving: {file_path}")
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    # This regex finds the conflict markers and the content
    # HEAD (<<<<<<< HEAD)
    # Block A
    # Separator (=======)
    # Block B
    # Tail (>>>>>>>)
    # And keeps Block B
    
    pattern = re.compile(r'<<<<<<< HEAD.*?=======', re.DOTALL)
    # Wait, the separator is =======.
    # The block is from <<<<<<< HEAD to >>>>>>>.
    # The part I want to keep is from ======= to >>>>>>>.
    
    # Let's refine the regex
    # Match the whole conflict block:
    # <<<<<<< HEAD...=======...>>>>>>>
    
    pattern = re.compile(r'<<<<<<< HEAD.*?=======(.*?)>>>>>>>.*?\n', re.DOTALL)
    
    # This might fail if there are nested conflicts or markers, but seems okay for git conflicts.
    
    # Actually, the regex `<<<<<<< HEAD.*?=======(.*?)>>>>>>>.*?\n` will match the marker, then the content B, then the marker.
    # I need to make sure I don't eat up the next part.
    
    # Let's try:
    def replacer(match):
        return match.group(1)

    new_content = pattern.sub(replacer, content)
    
    # Some files might have multiple conflicts, so sub handles all of them.
    
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(new_content)

files = [
    "src/app/(cms)/admin/blueprints/page.tsx",
    "src/app/(cms)/admin/curriculum/page.tsx",
    "src/app/(cms)/admin/dashboard/page.tsx",
    "src/app/(cms)/admin/exams/[id]/questions/page.tsx",
    "src/app/(cms)/admin/questions/page.tsx",
    "src/app/(cms)/admin/settings/page.tsx",
    "src/app/(cms)/admin/study-plans/[id]/page.tsx",
    "src/app/(cms)/admin/study-plans/page.tsx",
    "src/app/(cms)/admin/universities/page.tsx",
    "src/app/api/[...path]/route.ts",
    "src/app/api/ads/route.ts",
    "src/app/api/ads/statistics/route.ts",
    "src/app/layout.tsx",
    "src/components/ai/ai-explanation.tsx",
    "src/components/ai/ai-text-toolbar.tsx",
    "src/components/layout/sidebar-config.ts",
    "src/components/questions/QuestionEditor.tsx",
    "src/hooks/use-api.ts",
    "src/lib/api.ts",
    "src/lib/fetcher.ts"
]

for file in files:
    if os.path.exists(file):
        resolve_file(file)
    else:
        print(f"File not found: {file}")
