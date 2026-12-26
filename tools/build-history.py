"""Turn Shiller's monthly US data into real (after-inflation) monthly returns.
Usage: python3 tools/build-history.py path/to/data.csv > data/history.json
Source: https://github.com/datasets/s-and-p-500 (PDDL), prepared by Robert Shiller.
Stocks: price change plus a twelfth of the annual dividend. Bonds: a 10-year par bond, repriced a month later.
"""
import csv, json, sys

rows = [r for r in csv.DictReader(open(sys.argv[1])) if r['Dividend'] and r['Consumer Price Index'] and r['Long Interest Rate']]
f = lambda r, k: float(r[k])


def bond(y0, y1, n=119):  # the coupon is y0, the new yield is y1, with 119 months left
    c, m = y0 / 1200, y1 / 1200
    v = (1 + m) ** -n
    return c + (c * (1 - v) / m if m else c * n) + v - 1


stocks, bonds = [], []
for a, b in zip(rows, rows[1:]):
    inflation = f(b, 'Consumer Price Index') / f(a, 'Consumer Price Index')
    stocks.append(round(((f(b, 'SP500') + f(b, 'Dividend') / 12) / f(a, 'SP500') / inflation - 1) * 1e5))
    bonds.append(round(((1 + bond(f(a, 'Long Interest Rate'), f(b, 'Long Interest Rate'))) / inflation - 1) * 1e5))
json.dump({'source': 'Robert Shiller, via github.com/datasets/s-and-p-500 (PDDL)', 'unit': 'real monthly return x 100000', 'from': rows[0]['Date'][:7], 'to': rows[-1]['Date'][:7], 'stocks': stocks, 'bonds': bonds}, sys.stdout, separators=(',', ':'))
