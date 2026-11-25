# Motion Studio documentation

**Purpose:** VEEMAP engineers draw a digital machine sequence, specify what advances each step, replay it, and review the generated Structured Text (ST) and ladder. The intended finished workflow also exports editable vendor-native logic and proves it in the target emulator. The current app is usable for authoring and offline review, **not for PLC deployment**.

| Start here | What it answers |
|---|---|
| [Engineer’s guide](../motion-studio/README.md) | How to draw, replay a fault, export, and move a project between browsers |
| [Architecture and behavior contract](ARCHITECTURE.md) | What every layer does, and the semantics a new implementation must preserve |
| [Engineering decision record](DECISIONS.md) | What was chosen, why, alternatives not taken, and when to revisit |
| [Verification and release runbook](VERIFICATION.md) | What passed, how to reproduce it, and the evidence required at each release gate |
| [GPT-6.2 Sol / Codex handoff](CODEX-HANDOFF.md) | Copy-ready prompt, first tasks, acceptance criteria, and stop conditions |
| [Repository instructions for Codex](../AGENTS.md) | Standing constraints for changes in this checkout |
| [Research report](../README.md#what-the-four-supplied-papers-actually-show) · [Counter experiment](../pilot/README.md) | Origins of the structured-input idea and what the earlier experiment actually proved |

**Two bodies of work, one independent repo.** `motion-studio/` is the product source. `pilot/` and root `lab.py` are prior evidence, not dependencies. AC12/AS12 and customer projects are outside the scope of this repository.

**Handoff baseline:** app behavior from commit `c6f022a17a8e48a1734dce24a84b08eb7b1ceab0`; native acceptance kit from `d7553892afb063ee828a10c5052cb49ec4d90da1`. This documentation does not change the running app or confer vendor support.
