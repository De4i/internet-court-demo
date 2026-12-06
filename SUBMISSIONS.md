# Portal submission drafts (for De's review before submitting)

Repo placeholder: https://github.com/De4i/internet-court-demo (to be pushed after approval)
Deployed contract (Studio studionet, chain 61999): `0xDcF438DF55638c9567C888d0D00E90c71C838Bd6`
Deploy tx: `0xdf7ee05b5064c0ede9268031dbdc8f545b93c6c912bbf83681e4e5ada44b3801`

---

## A. Intelligent Contracts contribution

**Title:** Internet Court: web-evidence dispute resolution as an Intelligent Contract

**Description:**

I built and deployed a mini Internet Court as a GenLayer Intelligent Contract. A claimant opens a factual dispute with a claim and a public evidence URL, a respondent files a defense, and the contract itself fetches the evidence page (`gl.nondet.web.render`) and judges the dispute with an LLM (`gl.nondet.exec_prompt`) under the Equivalence Principle (`gl.eq_principle.prompt_comparative`), so validators independently re-run the fetch and judging and agree on the verdict category before it is stored on-chain. Unreachable evidence resolves as "undetermined" with an explanatory rationale instead of failing.

The contract is a single Python file (pinned GenVM runner, `TreeMap[u32, Case]` storage) with `create_case`, `submit_defense`, `resolve_case`, `get_case`, `get_verdict`, and `case_count`. It is deployed on Studio (studionet) and exercised end-to-end with three cases: a claimant win and a respondent win against the same Wikipedia evidence page, plus an undetermined verdict for an unreachable evidence URL. Each verdict includes an on-chain rationale citing the fetched evidence.

**Evidence:**
- Repo: https://github.com/De4i/internet-court-demo
- Contract: `0xDcF438DF55638c9567C888d0D00E90c71C838Bd6` (Studio explorer: https://explorer-studio.genlayer.com)
- Deploy tx: `0xdf7ee05b5064c0ede9268031dbdc8f545b93c6c912bbf83681e4e5ada44b3801`
- Case 0 (claimant) resolve tx: `0xf2b7ca3d8c73660d79a8e7d04e5e697993e46ca9cecb3de9679c5bdb4bb57511`
- Case 1 (respondent) resolve tx: `0x59744da5d29cf57dc234668f797be4640544685c1fa5ee26bd312f111fce07b5`
- Case 2 (undetermined) resolve tx: `0x9315ae855d651594d5d5e335d982f44cfca0e952847fe41fc16fc7701331b8ed`
- Transcripts: `transcripts/cases.json` in the repo

---

## B. Mission 101: Internet Court Partner Demo Lab (Projects)

**Title:** Internet Court Demo Lab: a working partner-style dispute court on GenLayer

**Description:**

A partner-style demo of an Internet Court built on GenLayer Intelligent Contracts. The demo shows the full dispute lifecycle a partner integration would need: case creation with a claim and evidence URL, a respondent defense slot, and on-chain resolution where validators fetch the public evidence and an LLM judges the dispute under the Equivalence Principle, storing the verdict and rationale on-chain.

What partners can take from this demo:
- A minimal, readable reference implementation (one Python contract, one Node runner) for evidence-based dispute resolution.
- A documented equivalence-principle design: validators agree on the verdict category and rationale consistency, not exact wording.
- Graceful failure handling: unreachable evidence produces an explicit "undetermined" verdict rather than a stuck case.
- A repeatable end-to-end script (`node scripts/demo.mjs deploy`, `node scripts/demo.mjs cases <address>`) that reproduces the three demo cases.

Demo results on Studio (studionet), 2026-12-06: case 0 claimant win (evidence supports the claim), case 1 respondent win (evidence contradicts the claim), case 2 undetermined (evidence unreachable). Contract `0xDcF438DF55638c9567C888d0D00E90c71C838Bd6`. This is a demo with deliberate scope limits (single evidence URL, no staking or appeals); the README lists the extension path toward a production court.

**Evidence:**
- Repo: https://github.com/De4i/internet-court-demo
- Contract: `0xDcF438DF55638c9567C888d0D00E90c71C838Bd6`
- Deploy tx: `0xdf7ee05b5064c0ede9268031dbdc8f545b93c6c912bbf83681e4e5ada44b3801`
- Resolve txs: case 0 `0xf2b7ca3d8c73660d79a8e7d04e5e697993e46ca9cecb3de9679c5bdb4bb57511`, case 1 `0x59744da5d29cf57dc234668f797be4640544685c1fa5ee26bd312f111fce07b5`, case 2 `0x9315ae855d651594d5d5e335d982f44cfca0e952847fe41fc16fc7701331b8ed`
- Transcripts with rationales: `transcripts/cases.json`, `transcripts/run-log.jsonl`
