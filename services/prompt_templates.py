"""
Prompt templates for all LLM tasks.
Supports three difficulty levels per task × three languages.

difficulty: "beginner" | "intermediate" | "advanced"
language:   "english"  | "hindi"        | "gujarati"
"""

# ══════════════════════════════════════════════════════════════════════════════
# DIFFICULTY PROFILES
# These are injected into every explanation and quiz prompt.
# ══════════════════════════════════════════════════════════════════════════════

DIFFICULTY_PROFILES = {
    "beginner": {
        "english": {
            "label":       "Beginner",
            "audience":    "a 10-year-old child with no prior knowledge",
            "vocabulary":  "Use only everyday words. Avoid all technical terms. If a technical word is unavoidable, immediately explain it in one simple sentence.",
            "depth":       "Cover only the single most important idea. Do not go into sub-topics.",
            "examples":    "Give 1 very simple real-life example (like food, games, or household objects).",
            "length":      "Keep the explanation under 120 words.",
            "format":      "Write in short sentences. Use bullet points for any list of 3 or more items.",
            "quiz_style":  "Questions must test only direct recall of facts stated in the text. Options must be clearly distinct — one obviously correct, others clearly wrong.",
        },
        "hindi": {
            "label":       "शुरुआती",
            "audience":    "एक 10 साल के बच्चे को जिसे इस विषय की कोई जानकारी नहीं है",
            "vocabulary":  "केवल सरल रोजमर्रा के शब्द इस्तेमाल करें। तकनीकी शब्दों से बचें।",
            "depth":       "केवल सबसे महत्वपूर्ण एक विचार को कवर करें।",
            "examples":    "1 बहुत सरल वास्तविक जीवन का उदाहरण दें।",
            "length":      "120 शब्दों से कम रखें।",
            "format":      "छोटे वाक्यों में लिखें।",
            "quiz_style":  "प्रश्न केवल सीधे तथ्यों पर आधारित हों।",
        },
        "gujarati": {
            "label":       "શરૂઆતી",
            "audience":    "10 વર્ષના બાળકને જેને આ વિષયની કોઈ જાણ નથી",
            "vocabulary":  "ફક્ત સરળ રોજિંદા શબ્દો વાપરો. ટેકનિકલ શબ્દો ટાળો.",
            "depth":       "ફક્ત સૌથી મહત્વની એક વાત આવરો.",
            "examples":    "1 ખૂબ સરળ વાસ્તવિક ઉદાહરણ આપો.",
            "length":      "120 શબ્દોથી ઓછું રાખો.",
            "format":      "ટૂંકા વાક્યોમાં લખો.",
            "quiz_style":  "પ્રશ્નો ફક્ત સીધી હકીકતો પર આધારિત હોવા જોઈએ.",
        },
    },

    "intermediate": {
        "english": {
            "label":       "Intermediate",
            "audience":    "a high school student who has basic knowledge of the subject",
            "vocabulary":  "Use standard subject-specific terms but define each one clearly the first time it appears.",
            "depth":       "Cover the main concept and 2-3 important supporting ideas. Mention cause-and-effect relationships.",
            "examples":    "Give 1-2 examples that connect the concept to real-world applications.",
            "length":      "Keep the explanation between 150 and 250 words.",
            "format":      "Use a mix of paragraphs and bullet points. Bold key terms.",
            "quiz_style":  "Questions should test understanding, not just recall. Include 1-2 questions that require applying the concept, not just remembering it. Distractors should be plausible.",
        },
        "hindi": {
            "label":       "मध्यवर्ती",
            "audience":    "एक हाई स्कूल छात्र जिसे विषय की बुनियादी जानकारी है",
            "vocabulary":  "मानक विषय-विशिष्ट शब्दों का उपयोग करें, पहली बार आने पर प्रत्येक को स्पष्ट करें।",
            "depth":       "मुख्य अवधारणा और 2-3 महत्वपूर्ण सहायक विचारों को कवर करें।",
            "examples":    "1-2 उदाहरण दें जो वास्तविक दुनिया से जोड़ें।",
            "length":      "150-250 शब्दों के बीच रखें।",
            "format":      "पैराग्राफ और बुलेट पॉइंट का मिश्रण उपयोग करें।",
            "quiz_style":  "प्रश्न समझ का परीक्षण करें, न केवल याद।",
        },
        "gujarati": {
            "label":       "મધ્યવર્તી",
            "audience":    "એક હાઈ સ્કૂલ વિદ્યાર્થી જેને વિષયની મૂળભૂત જાણ છે",
            "vocabulary":  "પ્રમાણભૂત વિષય-વિશિષ્ટ શબ્દો વાપરો, પ્રથમ વખત આવે ત્યારે સ્પષ્ટ કરો.",
            "depth":       "મુખ્ય ખ્યાલ અને 2-3 મહત્વના સહાયક વિચારો આવરો.",
            "examples":    "1-2 ઉદાહરણ આપો જે વાસ્તવિક દુનિયા સાથે જોડે.",
            "length":      "150-250 શબ્દો વચ્ચે રાખો.",
            "format":      "ફકરા અને bullet points નું મિશ્રણ વાપરો.",
            "quiz_style":  "પ્રશ્નો સમજ ચકાસે, માત્ર યાદ નહીં.",
        },
    },

    "advanced": {
        "english": {
            "label":       "Advanced",
            "audience":    "a university student or adult learner with solid subject knowledge",
            "vocabulary":  "Use precise technical and academic vocabulary without simplification. Introduce domain-specific terminology naturally.",
            "depth":       "Provide a comprehensive explanation covering the concept, its mechanisms, exceptions, and connections to related topics. Discuss nuance.",
            "examples":    "Give 1-2 examples that illustrate edge cases, exceptions, or advanced applications.",
            "length":      "250-400 words. Be thorough but not repetitive.",
            "format":      "Use well-structured paragraphs. Use headers if covering multiple distinct sub-topics.",
            "quiz_style":  "Questions should test deep understanding, analysis, and application. Include questions that require reasoning across multiple ideas. Distractors must be highly plausible — near-correct answers that reveal common misconceptions.",
        },
        "hindi": {
            "label":       "उन्नत",
            "audience":    "एक विश्वविद्यालय छात्र या वयस्क शिक्षार्थी जिसे विषय की ठोस जानकारी है",
            "vocabulary":  "सटीक तकनीकी और शैक्षणिक शब्दावली का उपयोग करें।",
            "depth":       "अवधारणा, इसके तंत्र, अपवाद और संबंधित विषयों के संबंध को कवर करें।",
            "examples":    "1-2 उदाहरण दें जो उन्नत अनुप्रयोगों को दर्शाएं।",
            "length":      "250-400 शब्द। गहन लेकिन दोहराव नहीं।",
            "format":      "अच्छी तरह से संरचित पैराग्राफ का उपयोग करें।",
            "quiz_style":  "प्रश्न गहरी समझ, विश्लेषण और अनुप्रयोग का परीक्षण करें।",
        },
        "gujarati": {
            "label":       "અદ્વાન્સ",
            "audience":    "યુનિવર્સિટી વિદ્યાર્થી અથવા પ્રૌઢ શીખનાર જેને વિષયની ઊંડી જાણ છે",
            "vocabulary":  "ચોક્કસ ટેકનિકલ અને શૈક્ષણિક શબ્દભંડોળ વાપરો.",
            "depth":       "ખ્યાલ, તેની પ્રક્રિયા, અપવાદ અને સંબંધિત વિષયો આવરો.",
            "examples":    "1-2 ઉદાહરણ આપો જે અદ્વાન્સ ઉપયોગ દર્શાવે.",
            "length":      "250-400 શબ્દ. ઊંડું પણ પુનરાવર્તન નહીં.",
            "format":      "સારી રીતે રચાયેલ ફકરા વાપરો.",
            "quiz_style":  "પ્રશ્નો ઊંડી સમજ, વિશ્લેષણ અને ઉપયોગ ચકાસે.",
        },
    },
}

VALID_DIFFICULTIES = {"beginner", "intermediate", "advanced"}
DEFAULT_DIFFICULTY  = "beginner"


def _profile(difficulty: str, language: str) -> dict:
    """Get the difficulty profile for a language, with safe fallbacks."""
    d = difficulty.lower() if difficulty in VALID_DIFFICULTIES else DEFAULT_DIFFICULTY
    lang = language.lower() if language in ("english", "hindi", "gujarati") else "english"
    return DIFFICULTY_PROFILES[d].get(lang, DIFFICULTY_PROFILES[d]["english"])


# ══════════════════════════════════════════════════════════════════════════════
# EXPLANATION PROMPTS
# ══════════════════════════════════════════════════════════════════════════════

_EXPLAIN_EN = """You are a knowledgeable teacher. Your task is to explain a textbook concept to {audience}.

DIFFICULTY LEVEL: {label}

HOW TO EXPLAIN:
- Vocabulary: {vocabulary}
- Depth: {depth}
- Examples: {examples}
- Length: {length}
- Format: {format}
- Do NOT copy sentences from the original text — rephrase everything in your own words.

TEXT TO EXPLAIN:
\"\"\"
{text}
\"\"\"

Your explanation:"""


_EXPLAIN_HI = """आप एक जानकार शिक्षक हैं। आपका काम है {audience} को एक पाठ्यपुस्तक अवधारणा समझाना।

कठिनाई स्तर: {label}

कैसे समझाएं:
- शब्दावली: {vocabulary}
- गहराई: {depth}
- उदाहरण: {examples}
- लंबाई: {length}
- प्रारूप: {format}
- मूल पाठ के वाक्यों की नकल न करें — सब कुछ अपने शब्दों में लिखें।

समझाने के लिए पाठ:
\"\"\"
{text}
\"\"\"

आपकी व्याख्या:"""


_EXPLAIN_GU = """તમે એક જ્ઞાની શિક્ષક છો. તમારું કામ {audience} ને પાઠ્યપુસ્તકનો ખ્યાલ સમજાવવાનું છે.

મુશ્કેલી સ્તર: {label}

કેવી રીતે સમજાવો:
- શબ્દભંડોળ: {vocabulary}
- ઊંડાઈ: {depth}
- ઉદાહરણ: {examples}
- લંબાઈ: {length}
- ફોર્મેટ: {format}
- મૂળ લખાણના વાક્યો કૉપી ન કરો — બધું તમારા પોતાના શબ્દોમાં લખો.

સમજાવવા માટેનો પાઠ:
\"\"\"
{text}
\"\"\"

તમારી સમજૂતી:"""


# ══════════════════════════════════════════════════════════════════════════════
# QUIZ PROMPTS
# ══════════════════════════════════════════════════════════════════════════════

_QUIZ_EN = """You are a teacher creating a multiple-choice quiz for {audience}.

DIFFICULTY LEVEL: {label}
QUIZ STYLE: {quiz_style}

Generate exactly {num_questions} MCQ questions from the text below.

STRICT JSON FORMAT — respond ONLY with valid JSON, nothing else:
{{
  "questions": [
    {{
      "question_number": 1,
      "question": "Question text?",
      "options": [
        {{"label": "A", "text": "First option"}},
        {{"label": "B", "text": "Second option"}},
        {{"label": "C", "text": "Third option"}},
        {{"label": "D", "text": "Fourth option"}}
      ],
      "correct_answer": "A",
      "explanation": "One sentence explaining why A is correct."
    }}
  ]
}}

Rules:
- Exactly 4 options per question
- Only one correct answer
- Questions based ONLY on the provided text
- Match the difficulty level described above

TEXT:
\"\"\"
{text}
\"\"\"

JSON output:"""


_QUIZ_HI = """आप {audience} के लिए बहुविकल्पीय प्रश्नोत्तरी बना रहे हैं।

कठिनाई स्तर: {label}
प्रश्न शैली: {quiz_style}

नीचे दिए गए पाठ से ठीक {num_questions} MCQ प्रश्न बनाएं।

केवल valid JSON में उत्तर दें:
{{
  "questions": [
    {{
      "question_number": 1,
      "question": "प्रश्न?",
      "options": [
        {{"label": "A", "text": "पहला विकल्प"}},
        {{"label": "B", "text": "दूसरा विकल्प"}},
        {{"label": "C", "text": "तीसरा विकल्प"}},
        {{"label": "D", "text": "चौथा विकल्प"}}
      ],
      "correct_answer": "A",
      "explanation": "A सही क्यों है — एक वाक्य।"
    }}
  ]
}}

पाठ:
\"\"\"
{text}
\"\"\"

JSON आउटपुट:"""


_QUIZ_GU = """તમે {audience} માટે MCQ ક્વિઝ બનાવી રહ્યા છો.

મુશ્કેલી સ્તર: {label}
પ્રશ્ન શૈલી: {quiz_style}

નીચેના લખાણ માંથી બરાબર {num_questions} MCQ પ્રશ્નો બનાવો.

ફક્ત valid JSON માં જવાબ આપો:
{{
  "questions": [
    {{
      "question_number": 1,
      "question": "પ્રશ્ન?",
      "options": [
        {{"label": "A", "text": "પ્રથમ વિકલ્પ"}},
        {{"label": "B", "text": "બીજો વિકલ્પ"}},
        {{"label": "C", "text": "ત્રીજો વિકલ્પ"}},
        {{"label": "D", "text": "ચોથો વિકલ્પ"}}
      ],
      "correct_answer": "A",
      "explanation": "A સાચો શા માટે — એક વાક્ય."
    }}
  ]
}}

લખાણ:
\"\"\"
{text}
\"\"\"

JSON output:"""


# ══════════════════════════════════════════════════════════════════════════════
# TRANSLATION PROMPTS  (unchanged — difficulty does not apply to translation)
# ══════════════════════════════════════════════════════════════════════════════

TRANSLATE_PROMPT_HINDI = """Translate the following English text into simple, natural Hindi.
Keep the meaning accurate. Do not add explanations — only provide the Hindi translation.

English text:
\"\"\"
{text}
\"\"\"

Hindi translation:"""


TRANSLATE_PROMPT_GUJARATI = """Translate the following English text into simple, natural Gujarati.
Keep the meaning accurate. Do not add explanations — only provide the Gujarati translation.

English text:
\"\"\"
{text}
\"\"\"

Gujarati translation:"""


# ══════════════════════════════════════════════════════════════════════════════
# FLASHCARD PROMPTS  (difficulty-aware)
# ══════════════════════════════════════════════════════════════════════════════

_FLASHCARD_EN = """You are a teacher creating study flashcards for {audience}.

DIFFICULTY LEVEL: {label}
CARD STYLE: Cards should match the difficulty — {beginner_or_advanced}

Generate exactly {num_cards} flashcards from the text below.

STRICT JSON FORMAT — respond ONLY with valid JSON:
{{
  "flashcards": [
    {{
      "card_number": 1,
      "front": "Short question or key term (max 15 words)",
      "back": "Clear answer or definition matching the difficulty level (max 40 words)",
      "hint": "One-word category (Definition / Process / Formula / Date / Person / Application)"
    }}
  ]
}}

TEXT:
\"\"\"
{text}
\"\"\"

JSON output:"""

_FLASHCARD_HI = """आप {audience} के लिए फ्लैशकार्ड बना रहे हैं।

कठिनाई स्तर: {label}

पाठ से ठीक {num_cards} फ्लैशकार्ड बनाएं।

केवल valid JSON में उत्तर दें:
{{
  "flashcards": [
    {{
      "card_number": 1,
      "front": "छोटा प्रश्न या मुख्य शब्द",
      "back": "कठिनाई स्तर के अनुसार स्पष्ट उत्तर",
      "hint": "एक शब्द श्रेणी"
    }}
  ]
}}

पाठ:
\"\"\"
{text}
\"\"\"

JSON output:"""

_FLASHCARD_GU = """તમે {audience} માટે ફ્લેશકાર્ડ બનાવી રહ્યા છો.

મુશ્કેલી સ્તર: {label}

લખાણ માંથી બરાબર {num_cards} ફ્લેશકાર્ડ બનાવો.

ફક્ત valid JSON માં જવાબ આપો:
{{
  "flashcards": [
    {{
      "card_number": 1,
      "front": "ટૂંકો પ્રશ્ન અથવા મુખ્ય શબ્દ",
      "back": "મુશ્કેલી સ્તર પ્રમાણે સ્પષ્ટ જવાબ",
      "hint": "એક શ્રેણી શબ્દ"
    }}
  ]
}}

લખાણ:
\"\"\"
{text}
\"\"\"

JSON output:"""


# ══════════════════════════════════════════════════════════════════════════════
# PUBLIC HELPER FUNCTIONS
# ══════════════════════════════════════════════════════════════════════════════

def get_explain_prompt(text: str, language: str, difficulty: str = DEFAULT_DIFFICULTY) -> str:
    p    = _profile(difficulty, language)
    tmpl = {"english": _EXPLAIN_EN, "hindi": _EXPLAIN_HI, "gujarati": _EXPLAIN_GU}.get(
        language.lower(), _EXPLAIN_EN
    )
    return tmpl.format(text=text, **p)


def get_quiz_prompt(
    text: str,
    num_questions: int,
    language: str,
    difficulty: str = DEFAULT_DIFFICULTY,
) -> str:
    p    = _profile(difficulty, language)
    tmpl = {"english": _QUIZ_EN, "hindi": _QUIZ_HI, "gujarati": _QUIZ_GU}.get(
        language.lower(), _QUIZ_EN
    )
    return tmpl.format(text=text, num_questions=num_questions, **p)


def get_flashcard_prompt(
    text: str,
    num_cards: int,
    language: str,
    difficulty: str = DEFAULT_DIFFICULTY,
) -> str:
    p    = _profile(difficulty, language)
    adv  = "use precise, technical phrasing" if difficulty == "advanced" else "keep wording simple and clear"
    tmpl = {"english": _FLASHCARD_EN, "hindi": _FLASHCARD_HI, "gujarati": _FLASHCARD_GU}.get(
        language.lower(), _FLASHCARD_EN
    )
    return tmpl.format(text=text, num_cards=num_cards, beginner_or_advanced=adv, **p)


def get_translate_prompt(text: str, target_language: str) -> str:
    templates = {
        "hindi":    TRANSLATE_PROMPT_HINDI,
        "gujarati": TRANSLATE_PROMPT_GUJARATI,
    }
    return templates.get(target_language.lower(), TRANSLATE_PROMPT_HINDI).format(text=text)
