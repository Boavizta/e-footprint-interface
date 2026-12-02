# Unify the editable timeseries builders with the library's `time_builders`

The class-based `builders/timeseries` objects are driven by form inputs and editable in the
interface. They cover exponential growth, constant recurrent values and the recurrent-quantities
weekly pattern. The richer functional helpers of the library's `time_builders` module (linear
growth, sinusoidal or daily fluctuation, calendar and frequency, from a list) are not available
as editable objects.

The candidate: expose the `time_builders` patterns as form-input objects, each with a
`form_inputs` attribute, so that any usage series can be built and edited in the interface.

Parked: the library tutorial already covers how to find and use the helpers, and one user asked
(`user_research/2026-05-19-ecoscan.md`, tracked in `user_research/needs-backlog.md`).

Before promoting it: which patterns users actually need beyond the three editable today, and
whether the library classes or the interface own the new form inputs.
