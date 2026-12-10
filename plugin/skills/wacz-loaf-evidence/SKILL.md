---
name: wacz-loaf-evidence
description: Use when reviewing a local WARC/WACZ web archive, preserving multiple captures of the same URL, validating an evidence selection, or packaging its provenance as LoaF/PNGSpeak/gptgif.
---

# WARC LoaF Evidence Workbench

Use the browser studio at https://wacz-loaf-evidence.defcronyke.workers.dev/ to inventory local uncompressed WARC 1.0/1.1 files. WACZ ZIP and compressed WARC files must be extracted locally first. The studio computes SHA-256 on the source and complete records, keeps repeated URL captures as separate revisions, offers explicit record selection, and packages the selection manifest in LoaF with optional PNGSpeak/gptgif carriers. The WARC binary remains in the browser.

Use `validate_warc_selection` to validate a user-provided local selection manifest or `compare_warc_selections` for a free summary of up to 10 records per capture. For the full record-level dossier of up to 100 records per capture, POST the two selection manifests to `https://wacz-loaf-evidence.defcronyke.workers.dev/v1/evidence-dossier` and satisfy its x402 payment challenge (US$0.10 USDC on Base). The Worker receives bounded JSON only. Never describe a hash or manifest validation as proof of source authenticity, archive completeness, legal admissibility, or replay correctness. Declared WARC digest fields are not independently verified by this service.

If MCP tools are unavailable, report the integration as disconnected and give the user the browser studio URL. Stripe Checkout at US$0.50 is optional and remains unavailable until operator credentials are configured. Manual destinations do not unlock anything automatically.
