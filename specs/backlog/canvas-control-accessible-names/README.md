# Accessible names for model canvas controls

The onboarding journey renderer reports unnamed controls and repeated control names on the model
canvas. The clickable results container was among the controls flagged during delivery.
See the recorded [home journey](../../design/journeys-generated/start-modeling-from-home.html)
and [AI journey](../../design/journeys-generated/start-a-modeling-with-ai.html).

The picker review resolved its tutorial link warnings by adding the scenario name to each link.
The canvas controls need a separate inspection because the same canvas appears in both journeys.
Re-run the journeys, locate each warning in the rendered canvas, and check the role, accessible
name and keyboard behavior. Where several controls share a label, check whether their names
distinguish their targets in context. Verify any fixes against both recorded journeys.

Read the original findings with `git show a677d160:specs/features/library-owned-examples/gates.md`.
