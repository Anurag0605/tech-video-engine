# Instructions for the implementing AI
1. Never send a raw script to TTS. Call pronounce.prepare(script, engine). Captions use `display`, TTS uses `spoken`.
2. Before that call, list every product name, acronym, identifier and uncommon word and pass it as llm_terms.
3. Mark homographs as {{word|sense}} using senses.json.
4. If ok is false: stop. Research each unknown term (maker's docs or recording first, then recognised dictionary, then community guide). Propose IPA, respelling and source URL. Never call `approve` without a human saying yes.
5. After audio generation run verify.py on each technical term. Anything not PASS goes to human review. Do not silently regenerate more than 3 times.
6. When the user corrects a word, run: python pronounce.py approve "<term>" "<ipa>" "<respelling>"
7. Rerun python test_pronounce.py after any change, and re-listen to the lexicon when the voice or model changes.
8. `proposed` entries are unreviewed drafts. Get them approved before publishing.
