"""
Flashcard prompt templates — added to prompt_templates.py
Add these to backend/services/prompt_templates.py
"""

# ── Flashcard prompts ─────────────────────────────────────────────────────────

FLASHCARD_PROMPT_ENGLISH = """You are a teacher creating study flashcards for students.

Read the text below and generate exactly {num_cards} flashcards.

Each flashcard has:
- A FRONT: a short question or key term (max 15 words)
- A BACK: a clear, concise answer or definition (max 40 words)

STRICT OUTPUT FORMAT — respond ONLY with valid JSON, nothing else:
{{
  "flashcards": [
    {{
      "card_number": 1,
      "front": "Short question or key term?",
      "back": "Clear answer or definition in simple words.",
      "hint": "One-word category hint (e.g. Definition, Process, Formula, Date, Person)"
    }}
  ]
}}

Rules:
- Fronts must be questions or key terms only — no answers on front
- Backs must be concise and student-friendly
- Cover the most important concepts in the text
- Do NOT number the front/back text itself

TEXT:
\"\"\"
{text}
\"\"\"

JSON output:"""


FLASHCARD_PROMPT_HINDI = """आप एक शिक्षक हैं जो छात्रों के लिए अध्ययन फ्लैशकार्ड बना रहे हैं।

नीचे दिए गए पाठ को पढ़ें और ठीक {num_cards} फ्लैशकार्ड बनाएं।

केवल valid JSON में उत्तर दें:
{{
  "flashcards": [
    {{
      "card_number": 1,
      "front": "छोटा प्रश्न या मुख्य शब्द?",
      "back": "सरल शब्दों में स्पष्ट उत्तर।",
      "hint": "एक शब्द श्रेणी (जैसे परिभाषा, प्रक्रिया, सूत्र)"
    }}
  ]
}}

पाठ:
\"\"\"
{text}
\"\"\"

JSON output:"""


FLASHCARD_PROMPT_GUJARATI = """તમે એક શિક્ષક છો જે વિદ્યાર્થીઓ માટે ફ્લેશકાર્ડ બનાવી રહ્યા છો।

નીચે આપેલ લખાણ વાંચો અને બરાબર {num_cards} ફ્લેશકાર્ડ બનાવો।

ફક્ત valid JSON માં જવાબ આપો:
{{
  "flashcards": [
    {{
      "card_number": 1,
      "front": "ટૂંકો પ્રશ્ન અથવા મુખ્ય શબ્દ?",
      "back": "સરળ શબ્દોમાં સ્પષ્ટ જવાબ।",
      "hint": "એક શબ્દ શ્રેણી (જેમ કે વ્યાખ્યા, પ્રક્રિયા, સૂત્ર)"
    }}
  ]
}}

લખાણ:
\"\"\"
{text}
\"\"\"

JSON output:"""


def get_flashcard_prompt(text: str, num_cards: int, language: str) -> str:
    templates = {
        "english":  FLASHCARD_PROMPT_ENGLISH,
        "hindi":    FLASHCARD_PROMPT_HINDI,
        "gujarati": FLASHCARD_PROMPT_GUJARATI,
    }
    template = templates.get(language.lower(), FLASHCARD_PROMPT_ENGLISH)
    return template.format(text=text, num_cards=num_cards)
