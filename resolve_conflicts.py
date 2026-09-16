
import re
import os

def resolve_conflict(match):
    # match is the entire conflict block
    # We want the content after ======= until >>>>>>>
    content = match.group(0)
    # The conflict format is:
    # <<<<<<< HEAD
    # ...
    # =======
    # ...
    # >>>>>>> hash
    
    # We want the part after ======= and before >>>>>>>
    parts = re.split(r'=======', content)
    if len(parts) >= 2:
        # The content after ======= is in parts[1]
        # We need to remove the >>>>>>> hash part from it
        incoming_content = re.sub(r'>>>>>>>.*', '', parts[1], flags=re.DOTALL)
        return incoming_content.strip()
    return content

def process_file(file_path):
    print(f"Processing {file_path}...")
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Conflict pattern: <<<<<<< HEAD.*?=======.*?>>>>>>>.*?(\n|$)
    # Using re.DOTALL to match newlines
    pattern = re.compile(r'<<<<<<< HEAD.*?=======.*?>>>>>>>.*', re.DOTALL)
    
    # Actually, a simpler way:
    # re.sub(pattern, replacement_function, content)
    
    def replacement_func(match):
        # Extract the part between ======= and >>>>>>>
        block = match.group(0)
        # Find index of =======
        sep_idx = block.find('=======')
        # Find index of >>>>>>>
        end_idx = block.find('>>>>>>>')
        
        if sep_idx != -1 and end_idx != -1:
            return block[sep_idx + 7:end_idx].strip()
        return block

    new_content = pattern.sub(replacement_func, content)
    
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
    "src/components/questions/QuestionEditor.tsx",
    "src/hooks/use-api.ts",
    "src/lib/fetcher.ts"
]

for file in files:
    full_path = os.path.join(r"C:\Users\PC\Documents\ofijan-cms", file)
    if os.path.exists(full_path):
        process_file(full_path)
    else:
        print(f"File not found: {full_path}")
