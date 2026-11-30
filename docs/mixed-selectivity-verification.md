# Mixed selectivity notebook verification

Reviewed 2026-11-30.

- Removed implementations belonging to deleted threshold, network-training, four-condition confusion, and neuron-tuning demonstrations. The active model, geometry, and interaction behavior are preserved.
- Compared model outputs, fitted readouts, deterministic noise, and sampled SVG renderings before and after cleanup. Serialized results are identical across interaction strengths 0, 0.05, 0.5, 1, 1.5, and 2; figure widths 330, 381, 540, and 680; and seven representative viewing angles.
- All 37 current project tests pass. Tests cover the current notebook models, normalization and distances, independent Gaussian error probabilities, decision surfaces, occlusion, labels, navigation, math rendering, and the self-contained offline export. Tests for removed demonstrations were removed with their implementations.
- Browser checks passed for preference reversal, planar mixing, fitted classification, held-out-context generalization, paired-code distances, noise adjustment, and resampling. No browser errors were reported.
- Desktop and 360/390 px layout checks covered graph labels, clipping, overflow, spacing, slider extrema, and representative rotations. Reset shares the control area; coincident numerical labels are deduplicated; nearby labels avoid lines.
- Deployment uses the existing GitHub Pages workflow, which runs the tests before publishing.
