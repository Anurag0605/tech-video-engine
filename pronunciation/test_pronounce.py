import pronounce as p, verify as v
lex = p.load(); n = 0
for t, e in lex.items():
    r = p.prepare(e["context"], "elevenlabs", strict=False)
    assert f"/{e['ipa']}" in r["spoken"], (t, r["spoken"]); assert r["display"] == e["context"]; n += 1
for w in ("Zyntrix", "vLLM"):
    r = p.prepare(f"Deploy {w} today.", strict=True)
    if w == "vLLM" or p.english_words() is not None: assert not r["ok"] and w in r["unknown"], r
for w, s, ipa in [("record","verb","rɪˈkɔrd"),("record","noun","ˈrɛkərd"),("live","adj","ˈlaɪv"),("read","past","ˈrɛd")]:
    assert ipa in p.prepare(f"It {{{{{w}|{s}}}}} now.", strict=False)["spoken"]
assert "/etc/nginx" in p.prepare("Open /etc/nginx now.", strict=False)["spoken"]
assert p.prepare("Two APIs.", strict=False)["spoken"].endswith("ˈaɪz/.")
assert p.prepare("Redis & S3", "polly", strict=False)["spoken"].count("<phoneme") == 2
assert v.distance("ˈrɛdɪs", "r ɛ d ɪ s") == 0 and v.distance("ˈrɛdɪs", "rɛdeɪæsəs") > 0.25
print(f"PASS: {n} lexicon cases + context, unknown, path, plural, SSML, distance checks")
