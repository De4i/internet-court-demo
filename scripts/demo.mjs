#!/usr/bin/env node
// Internet Court demo runner for GenLayer Studio (studionet, chain 61999).
// Usage:
//   node scripts/demo.mjs deploy
//   node scripts/demo.mjs cases <contractAddress>
//   node scripts/demo.mjs read <contractAddress> <caseId>
// The signing key is loaded from GENLAYER_KEY_FILE (default
// ~/.genlayer-portal/agent-wallet.json, JSON with "private_key") or from
// GENLAYER_PRIVATE_KEY. It is never printed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createAccount, createClient, chains } = require("genlayer-js");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const CONTRACT_PATH = path.join(ROOT, "contracts", "internet_court.py");
const TRANSCRIPT_PATH = path.join(ROOT, "transcripts", "run-log.jsonl");

function loadAccount() {
  if (process.env.GENLAYER_PRIVATE_KEY) {
    return createAccount(process.env.GENLAYER_PRIVATE_KEY);
  }
  const keyFile =
    process.env.GENLAYER_KEY_FILE ||
    path.join(os.homedir(), ".genlayer-portal", "agent-wallet.json");
  const data = JSON.parse(fs.readFileSync(keyFile, "utf8"));
  return createAccount(data.private_key);
}

const account = loadAccount();
const client = createClient({ chain: chains.studionet, account });

function log(record) {
  const line = JSON.stringify({ at: new Date().toISOString(), ...record });
  fs.appendFileSync(TRANSCRIPT_PATH, line + "\n");
  console.log(line);
}

async function writeWithFees(address, functionName, args) {
  const estimate = await client.estimateTransactionFeesForWrite({
    address,
    functionName,
    args,
    value: 0n,
  });
  const hash = await client.writeContract({
    address,
    functionName,
    args,
    value: 0n,
    fees: {
      distribution: estimate.distribution,
      feeValue: estimate.feeValue,
      messageAllocations: estimate.messageAllocations,
    },
  });
  return { hash, feeValue: BigInt(estimate.feeValue).toString() };
}

async function waitFinal(hash) {
  const tx = await client.waitForTransactionReceipt({
    hash,
    waitUntil: "finalized",
    interval: 5000,
    retries: 120,
    fullTransaction: true,
  });
  return tx;
}

function txOutcome(tx) {
  const s = JSON.stringify(tx);
  const result =
    tx?.result ?? tx?.statusName ?? tx?.status ?? tx?.executionResult ?? null;
  return { result, hasError: /error/i.test(s.slice(0, 4000)) && !!tx?.error };
}

function extractContractAddress(tx) {
  const candidates = [
    tx?.contractAddress,
    tx?.txDataDecoded?.contractAddress,
    tx?.data?.contractAddress,
    tx?.recipient,
    tx?.to,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && /^0x[0-9a-fA-F]{40}$/.test(c)) return c;
  }
  const s = JSON.stringify(tx);
  const m = s.match(/"contract_?[Aa]ddress"\s*:\s*"(0x[0-9a-fA-F]{40})"/);
  if (m) return m[1];
  return null;
}

async function deploy() {
  const code = fs.readFileSync(CONTRACT_PATH, "utf8");
  const balanceBefore = await client.getBalance({ address: account.address });
  log({ step: "deploy_start", sender: account.address, balance_wei: balanceBefore.toString(), code_bytes: code.length });
  const schema = await client.getContractSchemaForCode(code);
  log({ step: "schema_ok", methods: Object.keys(schema?.methods || schema || {}) });
  let hash;
  try {
    const estimate = await client.estimateTransactionFees();
    hash = await client.deployContract({
      code,
      args: [],
      fees: {
        distribution: estimate.distribution,
        feeValue: estimate.feeValue,
        messageAllocations: estimate.messageAllocations,
      },
    });
    log({ step: "deploy_sent", tx_hash: hash, feeValue: BigInt(estimate.feeValue).toString() });
  } catch (e) {
    log({ step: "deploy_fee_path_failed", error: String(e?.message || e).slice(0, 300) });
    hash = await client.deployContract({ code, args: [] });
    log({ step: "deploy_sent_no_fees", tx_hash: hash });
  }
  const tx = await waitFinal(hash);
  const address = extractContractAddress(tx);
  const balanceAfter = await client.getBalance({ address: account.address });
  log({
    step: "deploy_finalized",
    tx_hash: hash,
    contract_address: address,
    outcome: txOutcome(tx),
    balance_wei: balanceAfter.toString(),
    spent_wei: (balanceBefore - balanceAfter).toString(),
    tx_keys: Object.keys(tx || {}),
  });
  if (!address) {
    fs.writeFileSync(path.join(ROOT, "transcripts", "deploy-receipt.json"), JSON.stringify(tx, null, 2));
    throw new Error("contract address not found in receipt; see transcripts/deploy-receipt.json");
  }
  const count = await client.readContract({ address, functionName: "case_count", args: [] });
  log({ step: "deploy_verified", contract_address: address, case_count: String(count) });
  return address;
}

const CASES = [
  {
    name: "claimant_win_ethereum_proposer",
    claim:
      "The Wikipedia article on Ethereum states that Ethereum was proposed in 2013 by Vitalik Buterin.",
    evidence_url: "https://en.wikipedia.org/wiki/Ethereum",
    defense: "The article does not say who proposed Ethereum or when.",
  },
  {
    name: "respondent_win_false_inventor",
    claim:
      "The Wikipedia article on Ethereum states that Ethereum was invented by Satoshi Nakamoto in 2009.",
    evidence_url: "https://en.wikipedia.org/wiki/Ethereum",
    defense: "The article credits Vitalik Buterin with proposing Ethereum in 2013, not Satoshi Nakamoto.",
  },
  {
    name: "undetermined_unreachable_evidence",
    claim: "The linked evidence page proves the claimant delivered the goods on time.",
    evidence_url: "https://evidence.example.invalid/delivery-proof",
    defense: "That evidence page does not exist.",
  },
];

async function runCases(address) {
  // A second account acts as respondent so submit_defense passes the
  // claimant-cannot-defend rule. It is derived deterministically for the
  // demo only and holds no funds; defense/resolve are sent by the funded
  // account where a signature from a funded sender is required. Defense
  // needs fees, so fund the respondent from the main account first.
  const { generatePrivateKey } = require("genlayer-js");
  const respondentKey = generatePrivateKey();
  const respondent = createAccount(respondentKey);
  const respondentClient = createClient({ chain: chains.studionet, account: respondent });
  // Fund the respondent with a raw EVM transfer (client.transfer relies on
  // eth_fillTransaction, which Studio RPC does not implement).
  const ethers = await import("ethers").catch(() => null);
  if (!ethers) throw new Error("ethers unavailable for respondent funding (npm install)");
  const provider = new ethers.JsonRpcProvider("https://studio.genlayer.com/api");
  const mainKey = process.env.GENLAYER_PRIVATE_KEY || JSON.parse(fs.readFileSync(process.env.GENLAYER_KEY_FILE || path.join(os.homedir(), ".genlayer-portal", "agent-wallet.json"), "utf8")).private_key;
  const funder = new ethers.Wallet(mainKey, provider);
  const fundTx = await funder.sendTransaction({ to: respondent.address, value: 50000000000000000n });
  await fundTx.wait();
  log({ step: "fund_respondent", respondent: respondent.address, tx_hash: fundTx.hash });

  async function writeAs(c, fn, args) {
    const estimate = await c.estimateTransactionFeesForWrite({ address, functionName: fn, args, value: 0n });
    const hash = await c.writeContract({
      address,
      functionName: fn,
      args,
      value: 0n,
      fees: { distribution: estimate.distribution, feeValue: estimate.feeValue, messageAllocations: estimate.messageAllocations },
    });
    const tx = await waitFinal(hash);
    return { hash, outcome: txOutcome(tx), feeValue: BigInt(estimate.feeValue).toString() };
  }

  const results = [];
  for (const c of CASES) {
    const created = await writeAs(client, "create_case", [c.claim, c.evidence_url]);
    const countAfter = await client.readContract({ address, functionName: "case_count", args: [] });
    const caseId = Number(countAfter) - 1;
    log({ step: "case_created", name: c.name, case_id: caseId, tx_hash: created.hash, outcome: created.outcome });
    const defended = await writeAs(respondentClient, "submit_defense", [caseId, c.defense]);
    log({ step: "defense_submitted", name: c.name, case_id: caseId, tx_hash: defended.hash, outcome: defended.outcome });
    const resolved = await writeAs(client, "resolve_case", [caseId]);
    const verdict = await client.readContract({ address, functionName: "get_verdict", args: [caseId] });
    const full = await client.readContract({ address, functionName: "get_case", args: [caseId] });
    const entry = {
      name: c.name,
      case_id: caseId,
      create_tx: created.hash,
      defense_tx: defended.hash,
      resolve_tx: resolved.hash,
      verdict: JSON.parse(JSON.stringify(verdict)),
      case: JSON.parse(JSON.stringify(full)),
    };
    results.push(entry);
    log({ step: "case_resolved", ...entry });
  }
  fs.writeFileSync(path.join(ROOT, "transcripts", "cases.json"), JSON.stringify(results, null, 2));
  return results;
}

async function main() {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "deploy") {
    await deploy();
  } else if (cmd === "cases") {
    await runCases(a);
  } else if (cmd === "read") {
    const v = await client.readContract({ address: a, functionName: "get_case", args: [Number(b)] });
    console.log(JSON.stringify(v, null, 2));
  } else if (cmd === "balance") {
    const bal = await client.getBalance({ address: account.address });
    console.log(JSON.stringify({ address: account.address, balance_wei: bal.toString() }));
  } else {
    console.log("usage: deploy | cases <address> | read <address> <caseId> | balance");
    process.exit(2);
  }
}

main().catch((e) => {
  log({ step: "fatal", error: String(e?.message || e).slice(0, 800) });
  process.exit(1);
});
