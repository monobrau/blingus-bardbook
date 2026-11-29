#!/usr/bin/env python3
"""
Test harness for lore sampler v2 fixes.
Replicates the PHP logic without making Anthropic API calls.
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


def has_legend_synonyms(text):
    """Check if text contains legend-trigger synonyms."""
    triggers = [
        'legend', 'legendary', 'old tale', 'history', 'ancient',
        'ballad of heroes', 'saga', 'the old days', 'tell us about',
        'have you heard of', 'hero of old', 'tales of', 'story of',
        'back in', 'years ago', 'long ago', 'once upon'
    ]
    lower = text.lower()
    return any(trigger in lower for trigger in triggers)


def get_legendary_figures(legends_data):
    """Extract all legendary figure names from legends data."""
    if legends_data is None or 'hooks' not in legends_data:
        return []
    figures = []
    for hook in legends_data['hooks']:
        if 'characters' in hook and isinstance(hook['characters'], list):
            for char in hook['characters']:
                figures.append(char.lower().strip())
    return list(set(figures))


def mentions_legendary_figure(name, figures):
    """Check if name mentions a legendary figure (fuzzy match)."""
    lower = name.lower()
    for figure in figures:
        # Exact match
        if figure in lower:
            return figure
        # Match on first or last name
        parts = figure.split()
        for part in parts:
            if len(part) > 3 and part in lower:
                return figure
    return None


def detect_legend_trigger(outcome, intent, scene, name, legendary_figures):
    """Detect legend trigger strength: 'strong' (force), 'weak' (prioritize), or None."""
    # Strong triggers
    strong_intent_phrases = ['a legend of history', 'tell a legend', 'legend of']
    for phrase in strong_intent_phrases:
        if phrase in intent.lower():
            return 'strong'
    
    # Check for named legendary figure
    if name and mentions_legendary_figure(name, legendary_figures):
        return 'strong'
    
    # Weak triggers: synonyms in name or intent
    if has_legend_synonyms(name) or has_legend_synonyms(intent):
        return 'weak'
    
    # Weak triggers: storytelling situations
    weak_intents = ['tall tale', 'once upon a time', 'campfire', 'tavern tale']
    for weak in weak_intents:
        if weak in intent.lower():
            return 'weak'
    
    # Weak triggers: historical-leaning outcomes
    if outcome in ['introduction', 'eulogy']:
        if has_legend_synonyms(name) or has_legend_synonyms(scene):
            return 'weak'
    
    return None


def sample_lore_hooks(speaker_id, outcome, intent, scene, name, rating):
    """
    Sample lore hooks following the improved PHP sampler logic.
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
    
    # Party history outcomes
    is_party_history = outcome in ['toast', 'eulogy', 'songOfRest', 'storytime'] or (
        outcome == 'roleplay' and any(kw in intent.lower() for kw in ['story', 'tale', 'recount'])
    )
    
    subject_is_party = any(kw in name.lower() or kw in intent.lower()
                          for kw in ['party', 'us', 'we', 'our', 'our journey', 'what we'])
    
    is_tale = outcome in ['toast', 'roleplay', 'introduction', 'motivation', 'eulogy',
                          'bardic', 'song', 'storytime', 'songOfRest']
    
    is_tavern = any(kw in scene.lower() for kw in ['tavern', 'inn', 'camp', 'listening for rumors'])
    
    # Check rating for raunch
    allow_raunch = rating in ['r', 'x', '']
    
    # Detect legend triggers
    legendary_figures = get_legendary_figures(legends_data)
    legend_trigger = detect_legend_trigger(outcome, intent, scene, name, legendary_figures)
    force_legend = (legend_trigger == 'strong')
    prioritize_legend = (legend_trigger == 'weak')
    
    # Filter eligible hooks
    eligible = []
    party_event_hooks = []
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
        
        # Track party event hooks
        if tag == 'table-real' and hook.get('era') == 'witchlight':
            party_event_hooks.append(hook)
    
    # Sample legend (only for tale outcomes)
    legend_hook = None
    legend_instruction = ''
    if is_tale and (force_legend or prioritize_legend) and legends_data and 'hooks' in legends_data:
        eligible_legends = []
        matched_figure = mentions_legendary_figure(name, legendary_figures)
        
        for hook in legends_data['hooks']:
            if hook.get('tag') != 'legend':
                continue
            if hook.get('raunch', False) and not allow_raunch:
                continue
            
            # If named figure mentioned, strongly prefer that hook
            score = 0
            if matched_figure and 'characters' in hook:
                for char in hook.get('characters', []):
                    if char.lower() == matched_figure:
                        score = 100
                        break
            
            # Match by scene keywords or topics
            topics = hook.get('topics', [])
            if score < 100:
                if outcome == 'storytime':
                    score += 10
                if outcome == 'toast' and 'toast' in topics:
                    score += 10
                elif is_tavern and ('tavern' in topics or 'roleplay' in topics):
                    score += 10
                elif outcome in ['introduction', 'motivation', 'eulogy'] and 'bardic' in topics:
                    score += 10
                elif 'song' in topics:
                    score += 5
                
                # Scene keyword matching
                scene_keywords = ['desert', 'hell', 'jungle', 'dragon', 'undead', 'giants', 'treasure']
                for keyword in scene_keywords:
                    if keyword in scene.lower() and keyword in topics:
                        score += 5
            
            if score > 0 or prioritize_legend:
                eligible_legends.append({'hook': hook, 'score': score})
        
        if eligible_legends:
            # Sort by score descending
            eligible_legends.sort(key=lambda x: x['score'], reverse=True)
            
            # Pick from top-scored
            top_score = eligible_legends[0]['score']
            top_scored = [item for item in eligible_legends if item['score'] == top_score]
            legend_hook = random.choice(top_scored)['hook']
            
            if force_legend:
                legend_instruction = 'Tell this legend as a tale from an earlier age; these figures are not present in the current scene.'
    
    # Fallback: tale outcomes without forced legend still sample opportunistically
    if legend_hook is None and is_tale and not force_legend and legends_data and 'hooks' in legends_data:
        eligible_legends = []
        for hook in legends_data['hooks']:
            if hook.get('tag') != 'legend':
                continue
            if hook.get('raunch', False) and not allow_raunch:
                continue
            topics = hook.get('topics', [])
            if outcome == 'storytime' or (outcome == 'toast' and 'toast' in topics):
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
    selected_party_event = None
    
    # Guarantee one party event for party-history outcomes
    if is_party_history and party_event_hooks:
        selected_party_event = random.choice(party_event_hooks)
    
    for hook in eligible:
        tag = hook.get('tag', '')
        is_catchphrase = hook.get('catchphrase', False)
        
        # Skip if this is the guaranteed party event
        if selected_party_event and hook == selected_party_event:
            continue
        
        if tag == 'table-real' and len(table_real) < 5:
            table_real.append(hook)
        elif tag == 'radio-only' and len(radio_only) < 2:
            radio_only.append(hook)
        
        if is_catchphrase and len(catchphrase) < 1:
            catchphrase.append(hook)
    
    sampled = table_real
    if selected_party_event:
        sampled.insert(0, selected_party_event)
    sampled.extend(radio_only)
    sampled.extend(catchphrase)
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
        
        if legend_instruction:
            lines.append("")
            lines.append(f"LEGEND INSTRUCTION: {legend_instruction}")
        
        if is_party_history and selected_party_event:
            party_note = (
                "The speaker may recount this party event, especially when the subject is us, the party, or this place."
                if subject_is_party else
                "The speaker may recount this party event when it fits."
            )
            lines.append("")
            lines.append(f"PARTY HISTORY: {party_note}")
    
    if do_not_invent:
        lines.append("")
        lines.append("DO NOT INVENT (standing bans for this character):")
        for ban in do_not_invent[:5]:
            lines.append(f"- {ban}")
    
    return "\n".join(lines)


def run_tests():
    """Run test cases for lore sampler v2."""
    print("=" * 80)
    print("LORE SAMPLER V2 TEST SUITE")
    print("=" * 80)
    print()
    
    test_cases = [
        {
            'name': 'Strong trigger: "A legend of history" in intent',
            'speaker_id': 'blingus',
            'outcome': 'storytime',
            'intent': 'A legend of history',
            'scene': 'Campfire',
            'name': '',
            'rating': '',
            'expect': [
                'forced legend (any)',
                'LEGEND INSTRUCTION present',
                'exactly 1 legend'
            ]
        },
        {
            'name': 'Strong trigger: Named figure (Sal Fenrock)',
            'speaker_id': 'blingus',
            'outcome': 'toast',
            'intent': '',
            'scene': 'Tavern',
            'name': 'Sal Fenrock',
            'rating': '',
            'expect': [
                'forced legend matching Sal Fenrock',
                'LEGEND INSTRUCTION present',
                'exactly 1 legend'
            ]
        },
        {
            'name': 'Strong trigger: Desert scene with storytime',
            'speaker_id': 'blingus',
            'outcome': 'storytime',
            'intent': 'Tell us about the old days',
            'scene': 'Desert ruins',
            'name': '',
            'rating': '',
            'expect': [
                'forced legend',
                'prefer treasure/desert themed legend',
                'LEGEND INSTRUCTION present'
            ]
        },
        {
            'name': 'PG-13 rating excludes raunch legends',
            'speaker_id': 'blingus',
            'outcome': 'toast',
            'intent': 'A legend of history',
            'scene': 'Inn',
            'name': '',
            'rating': 'pg-13',
            'expect': [
                'forced legend',
                'no raunch-flagged legends',
                'LEGEND INSTRUCTION present'
            ]
        },
        {
            'name': 'Party history: Toast with "us" subject',
            'speaker_id': 'blingus',
            'outcome': 'toast',
            'intent': '',
            'scene': 'Camp',
            'name': 'us',
            'rating': '',
            'expect': [
                'at least one Witchlight party event',
                'PARTY HISTORY note present',
                'mentions "us, the party, or this place"'
            ]
        },
        {
            'name': 'Party history: Storytime about the party',
            'speaker_id': 'vadania',
            'outcome': 'storytime',
            'intent': 'Recount our journey',
            'scene': 'Campfire',
            'name': 'the party',
            'rating': '',
            'expect': [
                'at least one Witchlight party event',
                'PARTY HISTORY note present'
            ]
        },
        {
            'name': 'Hit outcome gets NO legend',
            'speaker_id': 'blingus',
            'outcome': 'hit',
            'intent': 'Legend of Sal',
            'scene': 'Combat',
            'name': 'Sal Fenrock',
            'rating': '',
            'expect': [
                'no legend included',
                'no LEGEND INSTRUCTION',
                'table-real hooks only'
            ]
        },
        {
            'name': 'Weak trigger: "ancient history" synonym',
            'speaker_id': 'blingus',
            'outcome': 'roleplay',
            'intent': 'Tell a tale of ancient history',
            'scene': 'Tavern',
            'name': '',
            'rating': '',
            'expect': [
                'legend prioritized (not forced)',
                'likely includes legend',
                'no LEGEND INSTRUCTION (weak trigger)'
            ]
        },
        {
            'name': 'Fuzzy name match: "Yeff" matches "Yeff Silvervein"',
            'speaker_id': 'blingus',
            'outcome': 'eulogy',
            'intent': '',
            'scene': 'Memorial',
            'name': 'Yeff',
            'rating': '',
            'expect': [
                'forced legend matching Yeff Silvervein',
                'LEGEND INSTRUCTION present'
            ]
        },
        {
            'name': 'Weak trigger: "Once upon a time" situation',
            'speaker_id': 'puck',
            'outcome': 'storytime',
            'intent': 'Once upon a time',
            'scene': 'Bedtime',
            'name': '',
            'rating': '',
            'expect': [
                'legend prioritized',
                'likely includes legend'
            ]
        },
    ]
    
    for i, test in enumerate(test_cases, 1):
        print(f"TEST {i}: {test['name']}")
        print("-" * 80)
        print(f"Speaker: {test['speaker_id']}")
        print(f"Outcome: {test['outcome']}")
        print(f"Intent: {test['intent'] or '(none)'}")
        print(f"Scene: {test['scene']}")
        print(f"Name: {test['name'] or '(none)'}")
        print(f"Rating: {test['rating'] or 'unset'}")
        print()
        print("Expected behavior:")
        for exp in test['expect']:
            print(f"  - {exp}")
        print()
        print("SAMPLED OUTPUT:")
        print("-" * 80)
        
        result = sample_lore_hooks(
            test['speaker_id'],
            test['outcome'],
            test['intent'],
            test['scene'],
            test['name'],
            test['rating']
        )
        
        if result:
            print(result)
            
            # Verify expectations
            print()
            print("VERIFICATION:")
            has_legend = '(LEGEND, earlier era)' in result
            has_instruction = 'LEGEND INSTRUCTION:' in result
            has_party_history = 'PARTY HISTORY:' in result
            legend_count = result.count('(LEGEND, earlier era)')
            
            print(f"  ✓ Has legend: {has_legend}")
            print(f"  ✓ Has LEGEND INSTRUCTION: {has_instruction}")
            print(f"  ✓ Has PARTY HISTORY: {has_party_history}")
            print(f"  ✓ Legend count: {legend_count}")
        else:
            print("(No lore sampled)")
        
        print("-" * 80)
        print()
    
    print("=" * 80)
    print("TEST SUITE COMPLETE")
    print()


if __name__ == '__main__':
    run_tests()
