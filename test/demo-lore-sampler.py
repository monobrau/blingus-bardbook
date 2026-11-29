#!/usr/bin/env python3
"""
Demonstration of the lore sampler logic.
Shows sample assembled prompts for different character/rating combinations.
"""

import json
import random
from pathlib import Path

LORE_DIR = Path(__file__).parent.parent / "js" / "data" / "lore"


def load_lore_file(filename):
    """Load and parse a lore JSON file."""
    path = LORE_DIR / filename
    if not path.exists():
        return None
    with open(path, 'r', encoding='utf-8') as f:
        return json.load(f)


def sample_lore_hooks(speaker_id, outcome, intent, scene, name, rating):
    """
    Sample lore hooks following the PHP sampler logic.
    Returns a formatted string block.
    """
    char_data = load_lore_file(f"{speaker_id}.json")
    shared_data = load_lore_file("shared.json")
    legends_data = load_lore_file("legends.json")
    
    if char_data is None and shared_data is None:
        return ""
    
    all_hooks = []
    if char_data and "hooks" in char_data:
        all_hooks.extend(char_data["hooks"])
    if shared_data and "hooks" in shared_data:
        all_hooks.extend(shared_data["hooks"])
    
    do_not_invent = []
    if char_data and "doNotInvent" in char_data:
        do_not_invent.extend(char_data["doNotInvent"])
    if shared_data and "doNotInvent" in shared_data:
        do_not_invent.extend(shared_data["doNotInvent"])
    
    # Check for radio request
    is_radio = any(kw in scene.lower() or kw in intent.lower() 
                   for kw in ['fm', 'radio', 'studio', 'broadcast', 'blingus fm'])
    
    # Check for tale outcome
    is_tale = outcome in ['toast', 'roleplay', 'introduction', 'motivation', 'eulogy',
                          'bardic', 'song', 'storytime', 'songOfRest']
    
    # Check for tavern scene
    is_tavern = any(kw in scene.lower() 
                    for kw in ['tavern', 'inn', 'camp', 'listening for rumors'])
    
    # Check rating for raunch
    allow_raunch = rating in ['r', 'x', '']
    
    # Filter eligible hooks
    eligible = []
    for hook in all_hooks:
        if 'text' not in hook or 'tag' not in hook:
            continue
        
        tag = hook.get('tag', '')
        raunch_flag = hook.get('raunch', False)
        
        # Skip radio-only unless radio context
        if tag == 'radio-only' and not is_radio:
            continue
        
        # Skip legends (handled separately)
        if tag == 'legend':
            continue
        
        # Skip raunch if rating doesn't allow
        if raunch_flag and not allow_raunch:
            continue
        
        eligible.append(hook)
    
    # Sample legend if appropriate
    legend_hook = None
    if is_tale and legends_data and 'hooks' in legends_data:
        eligible_legends = []
        for hook in legends_data['hooks']:
            if hook.get('tag') != 'legend':
                continue
            if hook.get('raunch', False) and not allow_raunch:
                continue
            topics = hook.get('topics', [])
            
            # Check if legend fits
            if outcome == 'toast' and 'toast' in topics:
                eligible_legends.append(hook)
            elif is_tavern and ('tavern' in topics or 'roleplay' in topics):
                eligible_legends.append(hook)
            elif outcome in ['introduction', 'motivation', 'eulogy'] and 'bardic' in topics:
                eligible_legends.append(hook)
            elif 'song' in topics:
                eligible_legends.append(hook)
        
        if eligible_legends:
            legend_hook = random.choice(eligible_legends)
    
    # Shuffle and sample hooks
    random.shuffle(eligible)
    
    table_real = []
    radio_only = []
    catchphrase = []
    
    for hook in eligible:
        tag = hook.get('tag', '')
        is_catchphrase = hook.get('catchphrase', False)
        
        if tag == 'table-real' and len(table_real) < 5:
            table_real.append(hook)
        elif tag == 'radio-only' and len(radio_only) < 2:
            radio_only.append(hook)
        
        if is_catchphrase and len(catchphrase) < 1:
            catchphrase.append(hook)
    
    sampled = table_real + radio_only + catchphrase
    sampled = sampled[:6]
    
    if legend_hook:
        sampled.append(legend_hook)
    
    if not sampled and not do_not_invent:
        return ""
    
    lines = [
        "",
        "TABLE LORE THIS BATCH:",
    ]
    
    if sampled:
        lines.append("Hooks the generator may lean on when they fit this selection:")
        for hook in sampled:
            text = hook.get('text', '')
            tag = hook.get('tag', '')
            if tag == 'legend':
                lines.append(f"- (LEGEND, earlier era) {text}")
            else:
                lines.append(f"- {text}")
    
    if do_not_invent:
        lines.append("")
        lines.append("DO NOT INVENT (standing bans for this character):")
        for ban in do_not_invent[:5]:
            lines.append(f"- {ban}")
    
    return "\n".join(lines)


def main():
    print("=" * 80)
    print("LORE SAMPLER DEMONSTRATION")
    print("=" * 80)
    print()
    
    test_cases = [
        {
            'speakerId': 'blingus',
            'outcome': 'toast',
            'intent': '',
            'scene': 'Tavern',
            'name': 'Puck',
            'rating': 'pg-13',
            'description': 'Blingus toast to Puck in a tavern (PG-13)'
        },
        {
            'speakerId': 'blingus',
            'outcome': 'roleplay',
            'intent': 'Blingus FM show',
            'scene': 'Radio studio',
            'name': '',
            'rating': '',
            'description': 'Blingus FM radio show (radio-only hooks should be included)'
        },
        {
            'speakerId': 'vadania',
            'outcome': 'roleplay',
            'intent': '',
            'scene': 'Forest trail',
            'name': '',
            'rating': 'g',
            'description': 'Vadania trail watch (G-rated, no raunch hooks)'
        },
        {
            'speakerId': 'bruck',
            'outcome': 'battleCry',
            'intent': '',
            'scene': 'Combat',
            'name': '',
            'rating': '',
            'description': 'Brawn battle cry (table-real hooks only)'
        },
        {
            'speakerId': 'blingus',
            'outcome': 'eulogy',
            'intent': '',
            'scene': 'Campfire',
            'name': 'Harshnag',
            'rating': '',
            'description': 'Blingus eulogy for Harshnag (should include legend hook)'
        },
        {
            'speakerId': 'puck',
            'outcome': 'toast',
            'intent': '',
            'scene': 'Inn',
            'name': '',
            'rating': 'r',
            'description': 'Puck toast at inn (R-rated, raunch hooks allowed)'
        },
    ]
    
    for i, test in enumerate(test_cases, 1):
        print("-" * 80)
        print(f"TEST CASE {i}: {test['description']}")
        print("-" * 80)
        print(f"Speaker: {test['speakerId']}")
        print(f"Outcome: {test['outcome']}")
        print(f"Scene: {test['scene']}")
        print(f"Intent: {test['intent'] or '(none)'}")
        print(f"Name: {test['name'] or '(none)'}")
        print(f"Rating: {test['rating'] or 'unset'}")
        print("\nSAMPLED LORE:")
        print("-" * 80)
        
        lore_block = sample_lore_hooks(
            test['speakerId'],
            test['outcome'],
            test['intent'],
            test['scene'],
            test['name'],
            test['rating']
        )
        
        if not lore_block:
            print("(No lore sampled - files may be missing or no eligible hooks)")
        else:
            print(lore_block)
        
        print("-" * 80)
        print()
    
    print("=" * 80)
    print("DEMONSTRATION COMPLETE")
    print()
    print("Expected behaviors:")
    print("1. Blingus toast should include Blingus + shared table-real hooks")
    print("2. FM show should include radio-only hooks")
    print("3. Vadania G-rated should exclude raunch hooks")
    print("4. Brawn battle cry should have table-real hooks, no legends")
    print("5. Eulogy should include exactly 1 legend hook")
    print("6. R-rated toast should allow raunch hooks")
    print("7. All cases should include doNotInvent bans")
    print("8. Hooks should be limited to roughly 4-6 per batch")
    print()


if __name__ == '__main__':
    main()
