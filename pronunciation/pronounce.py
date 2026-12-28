"""Turn a display script into engine-specific spoken input. Captions keep the display text."""
import json, re, sys, html, datetime, pathlib, functools
HERE = pathlib.Path(__file__).parent
OVERRIDES = HERE / "overrides.json"      # permanent user corrections; back this up
SENSE = re.compile(r"\{\{([^|{}]+)\|([^{}]+)\}\}")
PROTECT = re.compile(r"https?://\S+|(?<!\w)/[\w./-]+")

def load():
    lex = {e["term"]: e for e in json.loads((HERE/"lexicon.json").read_text("utf-8"))}
    if OVERRIDES.exists():
        lex.update(json.loads(OVERRIDES.read_text("utf-8")))
    for t, e in list(lex.items()):          # "sharding" must also match "Sharding"
        if t.islower():
            lex.setdefault(t.capitalize(), {**e, "term": t.capitalize()})
    return lex

def approve(term, ipa, say, source="user correction"):
    data = json.loads(OVERRIDES.read_text("utf-8")) if OVERRIDES.exists() else {}
    data[term] = dict(term=term, ipa=ipa, say=say, source=source, status="approved",
                      locale="en-US", reviewed=datetime.date.today().isoformat())
    OVERRIDES.write_text(json.dumps(data, ensure_ascii=False, indent=1), "utf-8")

@functools.lru_cache(maxsize=None)
def english_words():
    try:
        import cmudict
        return set(cmudict.dict())
    except ImportError:
        print("WARNING: pip install cmudict, or plain unknown words will be missed", file=sys.stderr)
        return None

def unknown_terms(text, lex, extra=()):
    words = english_words()
    rest = SENSE.sub(" ", PROTECT.sub(" ", text))
    for t in sorted(lex, key=len, reverse=True):
        rest = re.sub(rf"(?<![\w-]){re.escape(t)}(?:'s|s)?(?![\w-])", " ", rest)
    out = []
    for w in re.findall(r"[A-Za-z][A-Za-z0-9+#.\-/]*[A-Za-z0-9+#]|[A-Za-z]", rest):
        odd = bool(re.search(r"[A-Z].*[A-Z]|[a-z][A-Z]|\d|[+#./]", w))
        base = re.sub(r"'s$", "", w.lower())
        missing = words is not None and any(p not in words for p in base.split("-"))
        if (odd or missing or w in extra) and w not in out:
            out.append(w)
    return out

def kokoro(ipa):
    for a, b in [("eɪ","A"),("aɪ","I"),("oʊ","O"),("aʊ","W"),("ɔɪ","Y"),("tʃ","ʧ"),("dʒ","ʤ"),("r","ɹ")]:
        ipa = ipa.replace(a, b)
    return ipa

def render(engine, word, ipa, say):
    if engine == "elevenlabs": return f"/{ipa}/"
    if engine in ("azure", "polly"): return f'<phoneme alphabet="ipa" ph="{ipa}">{html.escape(word)}</phoneme>'
    if engine == "kokoro": return f"[{word}](/{kokoro(ipa)}/)"
    if engine == "google": return word
    if engine == "respell": return say
    raise ValueError(engine)

def prepare(script, engine="elevenlabs", llm_terms=(), strict=True):
    lex = load()
    senses = json.loads((HERE/"senses.json").read_text("utf-8"))
    unknown = unknown_terms(script, lex, llm_terms)
    if unknown and strict:
        return dict(ok=False, unknown=unknown)
    terms = "|".join(map(re.escape, sorted(lex, key=len, reverse=True)))
    pat = re.compile(rf"(?P<skip>{PROTECT.pattern})|\{{\{{(?P<w>[^|{{}}]+)\|(?P<s>[^{{}}]+)\}}\}}|(?<![\w-])(?P<t>{terms})(?P<suf>'s|s)?(?![\w-])")
    esc = html.escape if engine in ("azure","polly") else (lambda x, quote=False: x)
    out, hints, last = [], {}, 0
    for m in pat.finditer(script):
        out.append(esc(script[last:m.start()], quote=False)); last = m.end()
        if m["skip"]:
            out.append(esc(m["skip"], quote=False)); continue
        if m["w"]:
            word, (ipa, say) = m["w"], senses[m["w"].lower()][m["s"]]
        else:
            e = lex[m["t"]]; word, ipa, say = m["t"], e["ipa"], e["say"]
            if m["suf"]:
                word += m["suf"]; say += m["suf"]
                ipa += "ɪz" if ipa[-1] in "szʃʒ" else "s" if ipa[-1] in "ptkfθ" else "z"
        hints[word] = ipa
        out.append(render(engine, word, ipa, say))
    out.append(esc(script[last:], quote=False))
    spoken = "".join(out)
    result = dict(ok=True, unknown=unknown, display=SENSE.sub(r"\1", script), spoken=spoken)
    if engine in ("azure","polly"):
        result["spoken"] = f"<speak>{spoken}</speak>"   # Azure also needs version, xml:lang and <voice>
    if engine == "google":
        result["custom_pronunciations"] = [dict(phrase=k, phonetic_encoding="PHONETIC_ENCODING_IPA", pronunciation=v) for k, v in hints.items()]
    return result

if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "approve": approve(*a[1:4]); print("saved")
    else: print(json.dumps(prepare(a[0], *a[1:2]), ensure_ascii=False, indent=1))
