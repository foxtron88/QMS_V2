import pandas as pd
import json
import time
import re
import os

file_path = '/Users/erwanramadhani/Documents/QMS_Apps/Masterdata/MASTER_DATA_QUESTION.xlsx'
output_path = '/Users/erwanramadhani/Documents/QMS_Apps/js/masterdata.js'

def slugify(text):
    text = str(text).upper()
    text = re.sub(r'[^A-Z0-9\s-]', '', text)
    text = re.sub(r'[\s]+', '-', text)
    return text.strip('-')

def main():
    print("Reading Excel...")
    df = pd.read_excel(file_path)

    # Forward fill grouping columns
    df['Unnamed: 1'] = df['Unnamed: 1'].ffill()
    df['Journey'] = df['Journey'].ffill()
    df['Touchpoint'] = df['Touchpoint'].ffill()

    # Drop rows without parameters
    df = df.dropna(subset=['Parameter'])

    configs = []
    base_timestamp = int(time.time() * 1000)
    
    group_idx = 0
    for name, group in df.groupby(['Unnamed: 1', 'Journey', 'Touchpoint'], sort=False):
        area_raw, journey_raw, touchpoint_raw = name
        
        area = f"Airport ({area_raw})"
        journey = str(journey_raw).strip()
        touchpoint = str(touchpoint_raw).strip().lower()
        
        # Generate location code
        loc_prefix = slugify(journey)[:15] # limit length
        tp_short = "PRC" if touchpoint == "process" else ("PRD" if touchpoint == "product" else "PPL")
        loc_code = f"{loc_prefix}-{tp_short}-{base_timestamp % 10000 + group_idx}"
        
        config = {
            "id": f"config-{base_timestamp}-{group_idx}",
            "title": journey,
            "type": "survey",
            "member": "API",
            "area": area,
            "journey": journey,
            "checkpoint": f"Terminal {area_raw}", # e.g. Terminal Departure
            "touchpoint": touchpoint,
            "kewenangan": "Langsung",
            "mandatory": True,
            "locationCode": loc_code,
            "questions": []
        }
        
        q_idx = 0
        for _, row in group.iterrows():
            question_text = str(row['Parameter']).strip()
            
            question = {
                "id": f"q_{base_timestamp}_{group_idx}_{q_idx}",
                "text": question_text,
                "type": "single",
                "mandatory": True
            }
            config['questions'].append(question)
            q_idx += 1
            
        configs.append(config)
        group_idx += 1

    print(f"Generated {len(configs)} configurations with {len(df)} total questions.")
    
    # Write to masterdata.js
    js_content = "const defaultMasterData = " + json.dumps(configs, indent=4, ensure_ascii=False) + ";\n"
    
    # Check if directory exists
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(js_content)
        
    print(f"Successfully written to {output_path}")

if __name__ == "__main__":
    main()
