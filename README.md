# Internet Court Demo (GenLayer Intelligent Contract)

A working mini Internet Court built as a GenLayer Intelligent Contract. A claimant opens a factual dispute with a claim and a public evidence URL, a respondent files a defense, and the contract itself fetches the evidence page and judges the dispute with an LLM under GenLayer's Equivalence Principle. The verdict and its rationale are stored on-chain.

Built as a builder contribution demo for GenLayer (Intelligent Contracts + Internet Court Partner Demo Lab). It is a demo, not a production court: it settles simple factual claims against a single public web page.

## Deployed contract

- Network: GenLayer Studio (`studionet`, chain 61999)
- Contract address: `0xDcF438DF55638c9567C888d0D00E90c71C838Bd6`
- Deploy transaction: `0xdf7ee05b5064c0ede9268031dbdc8f545b93c6c912bbf83681e4e5ada44b3801`
- Explorer: https://explorer-studio.genlayer.com

## How it works

1. `create_case(claim, evidence_url)` opens a case. The sender becomes the claimant. Claims are capped at 1000 chars, URLs at 500 chars and must be http(s).
2. `submit_defense(case_id, defense)` lets a respondent (anyone except the claimant) file the defense. First defense wins the slot.
3. `resolve_case(case_id)` runs the judging step:
   - Validators fetch the evidence URL with `gl.nondet.web.render(url, mode="text")` inside a non-deterministic closure.
   - `gl.nondet.exec_prompt` asks an LLM to judge claim vs. defense using only the fetched evidence and to answer with a JSON verdict: `claimant`, `respondent`, or `undetermined`, plus a short rationale.
   - `gl.eq_principle.prompt_comparative` makes validators independently re-run the fetch + judging and agree on the verdict category (and on rationale consistency) before anything is stored.
   - If the evidence page cannot be fetched, the verdict is `undetermined` with an explanatory rationale instead of a failed transaction.
4. `get_case(case_id)`, `get_verdict(case_id)`, and `case_count()` are public views.

Storage is a `TreeMap[u32, Case]`; the contract is a single Python file with a pinned GenVM runner header.

## Example cases (run on Studio, 2026-12-06)

| Case | Claim | Defense | Verdict |
| --- | --- | --- | --- |
| 0 | Wikipedia's Ethereum article states Ethereum was proposed in 2013 by Vitalik Buterin | The article does not say who proposed Ethereum or when | claimant |
| 1 | Wikipedia's Ethereum article states Ethereum was invented by Satoshi Nakamoto in 2009 | The article credits Vitalik Buterin, 2013 | respondent |
| 2 | The linked evidence page proves on-time delivery | That evidence page does not exist (unreachable URL) | undetermined |

Full transcripts (transaction hashes, rationales, on-chain case records) are in `transcripts/cases.json` and `transcripts/run-log.jsonl`.

## Run it yourself

Requirements: Node.js 20+, a GenLayer Studio account funded with test GEN (Studio faucet / `sim_fundAccount`).

```bash
npm install
# Provide a signing key: either GENLAYER_PRIVATE_KEY, or a JSON key file
# with {"private_key": "0x..."} at GENLAYER_KEY_FILE
# (default: ~/.genlayer-portal/agent-wallet.json)
node scripts/demo.mjs deploy          # deploy the contract
node scripts/demo.mjs cases <address> # run the 3 demo cases end-to-end
node scripts/demo.mjs read <address> <caseId>
node scripts/demo.mjs balance
```

Writes estimate fees with `estimateTransactionFeesForWrite` and pass `{distribution, feeValue, messageAllocations}`, which fee-charging GenLayer networks require.

## Layout

- `contracts/internet_court.py` — the Intelligent Contract (single file)
- `scripts/demo.mjs` — deploy + end-to-end case runner (genlayer-js)
- `transcripts/` — recorded deploy/case evidence from the Studio run
- `SUBMISSIONS.md` — draft texts for the GenLayer Portal submissions

## Design notes and limits

- One evidence URL per case; the judge sees the first ~4000 characters of the rendered page text.
- The equivalence principle compares verdict categories, not exact rationale wording, so validators can agree even when phrasing differs.
- No staking, appeals, or multi-round evidence: deliberately out of scope for the demo. Natural extensions: evidence from both sides, appeal with a larger validator set, and a small web UI.
- Verdict quality depends on the evidence page actually containing the disputed fact; ambiguous pages should land on `undetermined`.

## License

MIT
