"""Compare what the audio SOUNDS like with the intended phonemes. A screen, not a judge.
pip install torch transformers librosa phonemizer ; apt-get install espeak-ng
Usage: python verify.py word.wav "ˈrɛdɪs"   (wav = the word synthesized alone or cut out)"""
import sys, re

def normalize(ipa):
    ipa = re.sub(r"[ˈˌː\s.ˑ̩]", "", ipa)
    for a, b in [("ɹ","r"),("ɚ","ər"),("ɝ","ər"),("ɜr","ər"),("ɑ","a"),("ɔ","a"),("ɾ","t"),("ᵻ","ɪ"),("ɐ","ə"),("ɡ","g")]:
        ipa = ipa.replace(a, b)
    return ipa

def distance(a, b):
    a, b = normalize(a), normalize(b)
    row = list(range(len(b)+1))
    for i, x in enumerate(a, 1):
        prev, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            prev, row[j] = row[j], min(row[j]+1, row[j-1]+1, prev+(x != y))
    return row[-1] / max(len(a), len(b), 1)

def heard(path, model="facebook/wav2vec2-lv-60-espeak-cv-ft"):
    import torch, librosa
    from transformers import Wav2Vec2Processor, Wav2Vec2ForCTC
    p, m = Wav2Vec2Processor.from_pretrained(model), Wav2Vec2ForCTC.from_pretrained(model)
    audio, _ = librosa.load(path, sr=16000)
    with torch.no_grad():
        ids = m(p(audio, sampling_rate=16000, return_tensors="pt").input_values).logits.argmax(-1)
    return p.batch_decode(ids)[0]

if __name__ == "__main__":
    h = heard(sys.argv[1]); d = distance(sys.argv[2], h)
    # 0.25 is a starting guess: calibrate on your own approved and rejected clips
    print(f"heard={h} distance={d:.2f} -> {'PASS' if d <= 0.25 else 'HUMAN REVIEW'}")
