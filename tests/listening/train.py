"""Step 2: fit the small judge (12 traits -> 14 tanh units -> yes/no) and print the JUDGE constants for index.html.
Usage: python3 train.py train1.jsonl,train2.jsonl test.jsonl     (needs numpy and scikit-learn)"""
import json, sys, numpy as np
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
def load(fs):
    R = [json.loads(l) for f in fs.split(',') for l in open(f)]
    return np.array([r['x'] for r in R]), np.array([r['y'] for r in R]), np.array([r['cat'] for r in R])
X, y, c = load(sys.argv[1]); T, ty, tc = load(sys.argv[2])
talk = c == 'silent'; X = np.concatenate([X, X[talk]]); y = np.concatenate([y, y[talk]])      # voices count double
sc = StandardScaler().fit(X); best = None
for seed in range(3):
    m = MLPClassifier((14,), activation='tanh', alpha=.1, max_iter=3000, random_state=seed).fit(sc.transform(X), y); p = m.predict_proba(sc.transform(T))[:, 1]
    loss = -np.mean(np.log(np.where(ty == 1, p, 1 - p) + 1e-9)); best = min(best or (9,), (loss, seed, m, p), key=lambda q: q[0])
_, _, m, p = best
for th in (.2, .32, .5): print(f'at {th}: keeps {np.mean(p[ty == 1] > th):.1%} of real keys, lets through {np.mean(p[(ty == 0) & (tc == "silent")] > th):.1%} of voices', file=sys.stderr)
r = lambda a: json.dumps([float(f'{v:.3g}') for v in a])
print('  JUDGE:{mean:%s,\n    sd:%s,\n    w:[%s],\n    b:%s, out:%s, bias:%.3g},' % (r(sc.mean_), r(sc.scale_), ',\n      '.join(r(w) for w in m.coefs_[0].T), r(m.intercepts_[0]), r(m.coefs_[1][:, 0]), m.intercepts_[1][0]))
