# Progress

- 2026-12-06 07:20 WIB: Contract written (contracts/internet_court.py) using verified patterns: pinned runner header py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6, gl.eq_principle.prompt_comparative around a nondet closure (gl.nondet.web.render mode=text + gl.nondet.exec_prompt), TreeMap[u32, Case] storage, body-only source.
- Deploy/test runner: scripts/demo.mjs (deploy | cases | read | balance), keys loaded from ~/.genlayer-portal/agent-wallet.json, fees via estimateTransactionFeesForWrite.
- Studio 61999 balance at start: 999921371999998706 wei (~0.9999 GEN).
- Deploy: schema pre-check OK (6 methods). Deploy tx 0xdf7ee05b5064c0ede9268031dbdc8f545b93c6c912bbf83681e4e5ada44b3801 finalized, contract 0xDcF438DF55638c9567C888d0D00E90c71C838Bd6, case_count 0 verified. Deploy spend 78628000001294 wei.
- Cases run (respondent 0x3f9a0f0250b6FF0032d0CB8Bc36115C38cC73fFE funded 0.05 GEN via raw EVM transfer, tx 0x82e1bb853bc8fb21d305e5263dbef69b41ddce557818fd9d1c8b3136c069fd71; client.transfer failed on eth_fillTransaction, raw transfer used):
  - Case 0 claimant win. create 0x8a768f1c5f833e10e1a036d3b50d2f5795211f243a6f54f16ec1e32b04aec235, defense 0xada2697714591a0b4a41e418a931e521a74ba0d7e9eddbc2c80dc1cc7870992d, resolve 0xf2b7ca3d8c73660d79a8e7d04e5e697993e46ca9cecb3de9679c5bdb4bb57511. Rationale cites "conceived in 2013 by programmer Vitalik Buterin".
  - Case 1 respondent win. create 0xf83c74b7437864f8801429fa2c69a81e13cb49ac3cff0f0117315c47bc8fc3d6, defense 0x1fa165ebb768003b8a44795b4b8f530a8bf2f69a7ba0bb9bbcca688489a701e4, resolve 0x59744da5d29cf57dc234668f797be4640544685c1fa5ee26bd312f111fce07b5.
  - Case 2 undetermined (unreachable evidence). create 0x4010a148b381a4169c360fe76e8e17ac11eabaed65e151eb2abed9aee60da2cd, defense 0xb760d254189db92045ce9a341d4d7466c1c4dfac23b60fffd9f6aa9d70f0eead, resolve 0x9315ae855d651594d5d5e335d982f44cfca0e952847fe41fc16fc7701331b8ed.
- Final balance: 899368215999992239 wei. Total spent 100553156000006467 wei (~0.1006 GEN, includes 0.05 GEN respondent funding; fees ~0.0506 GEN).
- README.md, LICENSE (MIT), package.json, SUBMISSIONS.md (both Portal drafts) written. Local git commit next; no push (parent pushes after De's OK).
