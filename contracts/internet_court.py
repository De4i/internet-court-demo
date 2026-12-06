# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *
from dataclasses import dataclass
import json
import typing


@allow_storage
@dataclass
class Case:
    claimant: str
    respondent: str
    claim: str
    evidence_url: str
    defense: str
    status: str  # "open" | "resolved"
    verdict: str  # "" | "claimant" | "respondent" | "undetermined"
    rationale: str


class InternetCourt(gl.Contract):
    """
    Mini Internet Court: an Intelligent Contract that settles simple
    factual disputes against public web evidence.

    Flow:
    1. A claimant opens a case with a claim and an evidence URL.
    2. A respondent may file a defense (first defense wins the slot).
    3. Anyone can trigger resolution: validators fetch the evidence page,
       an LLM judges claim vs. defense against that evidence, and the
       Equivalence Principle (prompt_comparative) makes validators agree
       on the verdict category before it is stored on-chain.
    4. If the evidence page cannot be fetched, the verdict is
       "undetermined" instead of failing the transaction.
    """

    cases: TreeMap[u32, Case]
    next_id: u32

    def __init__(self):
        self.next_id = u32(0)

    @gl.public.write
    def create_case(self, claim: str, evidence_url: str) -> u32:
        claim = claim.strip()
        evidence_url = evidence_url.strip()
        if not claim:
            raise gl.vm.UserError("claim must not be empty")
        if len(claim) > 1000:
            raise gl.vm.UserError("claim too long (max 1000 chars)")
        if not (evidence_url.startswith("http://") or evidence_url.startswith("https://")):
            raise gl.vm.UserError("evidence_url must start with http:// or https://")
        if len(evidence_url) > 500:
            raise gl.vm.UserError("evidence_url too long (max 500 chars)")
        case_id = self.next_id
        self.cases[case_id] = Case(
            claimant=str(gl.message.sender_address),
            respondent="",
            claim=claim,
            evidence_url=evidence_url,
            defense="",
            status="open",
            verdict="",
            rationale="",
        )
        self.next_id = u32(case_id + 1)
        return case_id

    @gl.public.write
    def submit_defense(self, case_id: u32, defense: str) -> None:
        defense = defense.strip()
        if not defense:
            raise gl.vm.UserError("defense must not be empty")
        if len(defense) > 1000:
            raise gl.vm.UserError("defense too long (max 1000 chars)")
        case = self.cases.get(case_id)
        if case is None:
            raise gl.vm.UserError("case not found")
        if case.status != "open":
            raise gl.vm.UserError("case already resolved")
        if case.defense:
            raise gl.vm.UserError("defense already submitted")
        sender = str(gl.message.sender_address)
        if sender == case.claimant:
            raise gl.vm.UserError("claimant cannot submit the defense")
        case.respondent = sender
        case.defense = defense
        self.cases[case_id] = case

    @gl.public.write
    def resolve_case(self, case_id: u32) -> str:
        case = self.cases.get(case_id)
        if case is None:
            raise gl.vm.UserError("case not found")
        if case.status != "open":
            raise gl.vm.UserError("case already resolved")

        # Copy everything the non-deterministic block needs into memory:
        # nondet code cannot touch storage directly.
        claim = case.claim
        defense = case.defense
        evidence_url = case.evidence_url

        def judge() -> str:
            try:
                page = gl.nondet.web.render(evidence_url, mode="text")
                evidence = page if isinstance(page, str) else str(getattr(page, "body", page))
                evidence = evidence.strip()
                if not evidence:
                    raise Exception("empty evidence page")
            except Exception:
                return json.dumps(
                    {
                        "verdict": "undetermined",
                        "rationale": "The evidence page could not be fetched, so the claim cannot be checked.",
                    },
                    sort_keys=True,
                )
            prompt = (
                "You are the judge of a small internet court. Decide a factual dispute "
                "using ONLY the evidence text below.\n\n"
                f"CLAIM (by claimant): {claim}\n\n"
                f"DEFENSE (by respondent): {defense if defense else '(no defense submitted)'}\n\n"
                f"EVIDENCE (fetched from {evidence_url}):\n{evidence[:4000]}\n\n"
                "Rules:\n"
                "- If the evidence supports the claim, verdict is claimant.\n"
                "- If the evidence contradicts the claim or supports the defense, verdict is respondent.\n"
                "- If the evidence does not settle the dispute, verdict is undetermined.\n"
                'Respond with ONLY a JSON object: {"verdict": "claimant|respondent|undetermined", '
                '"rationale": "one or two sentences citing the evidence"}'
            )
            raw = gl.nondet.exec_prompt(prompt)
            verdict = "undetermined"
            rationale = "The judge output could not be parsed."
            try:
                start = raw.find("{")
                end = raw.rfind("}")
                parsed = json.loads(raw[start : end + 1])
                v = str(parsed.get("verdict", "")).strip().lower()
                if v in ("claimant", "respondent", "undetermined"):
                    verdict = v
                r = str(parsed.get("rationale", "")).strip()
                if r:
                    rationale = r[:500]
            except Exception:
                lowered = raw.lower()
                if "claimant" in lowered and "respondent" not in lowered:
                    verdict = "claimant"
                elif "respondent" in lowered and "claimant" not in lowered:
                    verdict = "respondent"
            return json.dumps({"verdict": verdict, "rationale": rationale}, sort_keys=True)

        result = gl.eq_principle.prompt_comparative(
            judge,
            principle=(
                "Both outputs are JSON objects with a verdict field. They are equivalent "
                "if and only if the verdict values are identical (claimant, respondent, or "
                "undetermined) and both rationales are consistent with that verdict and with "
                "the fetched evidence. Two undetermined verdicts caused by an unreachable "
                "evidence page are equivalent."
            ),
        )
        parsed = json.loads(result)
        verdict = str(parsed.get("verdict", "undetermined")).strip().lower()
        if verdict not in ("claimant", "respondent", "undetermined"):
            verdict = "undetermined"
        case.verdict = verdict
        case.rationale = str(parsed.get("rationale", ""))[:500]
        case.status = "resolved"
        self.cases[case_id] = case
        return verdict

    @gl.public.view
    def get_case(self, case_id: u32) -> typing.Any:
        case = self.cases.get(case_id)
        if case is None:
            raise gl.vm.UserError("case not found")
        return {
            "case_id": int(case_id),
            "claimant": case.claimant,
            "respondent": case.respondent,
            "claim": case.claim,
            "evidence_url": case.evidence_url,
            "defense": case.defense,
            "status": case.status,
            "verdict": case.verdict,
            "rationale": case.rationale,
        }

    @gl.public.view
    def get_verdict(self, case_id: u32) -> typing.Any:
        case = self.cases.get(case_id)
        if case is None:
            raise gl.vm.UserError("case not found")
        return {
            "case_id": int(case_id),
            "status": case.status,
            "verdict": case.verdict,
            "rationale": case.rationale,
        }

    @gl.public.view
    def case_count(self) -> u32:
        return self.next_id
