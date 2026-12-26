# Invest IQ

**Live your retirement through every market since 1871.** Say your age, your savings and what you plan to do, and see one ridge for every starting year in history. See the smallest change that saves a plan, or how much room it has to spare, then live through 1929, 1973 or 2008.

[Open Invest IQ](https://pablomartinezpancorbo.github.io/investment-tooling/)

## What it does

Invest IQ answers three questions: **Am I on track? What would help me most? What will I do when markets fall?**

- **What would help you most.** The monthly spending that lasted in every past case, and what saving more, working a year longer or paying lower charges would each add.
- **155 histories at once.** Your plan is lived from January of every year from 1871, month by month, after inflation.
- **UK rules for 2026/27.** ISA, private pension (55, then 57 from April 2028), State Pension age and amount, income tax, the 25% tax-free part of each pension withdrawal and its lifetime limit.
- **How much you could have.** The lowest, middle and highest sums at your stop-work age across history.
- **Futures from 2027.** 1,000 Monte Carlo futures shuffled from five-year pieces of history, as they were, with weaker returns, or with a crash.
- **Keeping calm.** How often a mix like yours fell by a fifth, how long it took to come back, and what selling would have done.
- **What could you change.** The smallest single change to retirement age, spending or saving that would have been enough, or, if the plan already lasts, how far each can go.
- **No account, and nothing sent.** A plan is stored on your device and in a link you can copy.
- **The Lab** (`lab.html`) holds the original calculators, research tools and lessons, styled by `lab.css` to match.

## How the model works

Each January, a year's spending is taken in this order: State Pension, pension up to the tax-free allowance, ISA, then more pension. Then come twelve months of real returns on a mix of shares and 10-year bonds, rebalanced monthly, less fees. A history fails in the first year the plan can't pay for everything before age 95. Histories that haven't finished yet are drawn but not counted.

### Limits

- It's US market data, and the US did better than most countries.
- Neighbouring starting years overlap, so "93 of 121" isn't a probability.
- Tax bands are assumed to keep pace with prices, though they're frozen until 2031.
- Not modelled: couples, Scottish bands, defined benefit pensions, taxable accounts, tax relief on contributions, care costs, inheritance tax.
- State Pension age uses whole years, so people whose date falls between two ages get the later one.

This is an educational tool, not financial advice.

## Files

| File | What it holds |
|---|---|
| `src/life-engine.js` | The model: tax, pensions, history, rescue search and plan links. No dependencies |
| `src/landscape.js` | The 3D landscape (three.js) |
| `src/page.js`, `index.html`, `life.css` | The page |
| `data/history.json` | Real monthly returns for shares and bonds |
| `tools/build-history.py` | Rebuilds that file from the source data |
| `lab.html`, `src/research-engine.js` | The Lab |

There is no build step. Because the page loads its data, open it through a local server:

```bash
python3 -m http.server      # then open http://localhost:8000
node --test tests/*.test.js # run the tests
```

The Lab still loads React, Babel, Chart.js and fonts from public CDNs. The main page loads nothing from other sites.

## Credits

Market data prepared by [Robert Shiller](https://shillerdata.com/), from [datasets/s-and-p-500](https://github.com/datasets/s-and-p-500) (PDDL). [three.js](https://threejs.org/) (MIT). Inter and Hanken Grotesk (SIL Open Font License). Code under the MIT License.
