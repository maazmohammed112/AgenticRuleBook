# Publish a demonstration rule pack

Start with [the template](../pack-template/pack.json). Copy it to a new publisher folder. Choose a two-letter jurisdiction, unique version, display title, coverage window and exclusions. The dates describe the demo pack window only. They are not statutory commencement dates.

Run `node tools/lint-pack.mjs pack-template/pack.json` with your new path. The linter imports the same validator used for fetched packs. It checks structure and references, not tax accuracy or publisher trust. Add tests for both a positive and negative example and an unknown input.

| Field | Meaning |
| --- | --- |
| contract | `open-invoice-pack/1`, a project-specific data format |
| sources | Unique IDs, labels and HTTPS links or the local pack for sample arithmetic terms |
| id_formats | Fixed prefix and digit count, no publisher-supplied regular expression |
| required_fields | Nonempty text when all conditions hold. Empty input differs, absent rule gives no conclusion. |
| tax_codes | Exact code plus conditions, expected percentage in percentage points |
| treatment.rules and split | Compare the specified scalar field to an expected value. State or classification assumptions must be supplied in conditions. |
| rounding | Optional half-up line arithmetic. Inputs have at most four fractional digits. |
| thresholds | Conditional scalar expectations using the same predicates |
| not_covered | Plain-language exclusions |

Each non-arithmetic rule supplies a field, label, help, source and an array named `when`. All predicates must hold. Supported operators are eq, ne, in, not_in, lt, lte, gt, gte, exists and missing. Missing values do not satisfy comparisons. Unrecognized operators reject the pack. See [the India example](../sites/in-gst/pack.json) for condition syntax.

Publish the steward with its own site and public JSON. To integrate a new origin, add it in [sites.mjs](../tools/sites.mjs), adjust the checker instructions and scope examples in the builder, rebuild and check the resulting network. Set the allowed caller origins explicitly. Each revision requires a new digest in both the manifest and caller directory. SHA-256 checks file consistency against a caller pin. It does not establish that a publisher is a government agency.

## What these samples assume

- [India GST portal](https://tutorial.gst.gov.in/userguide/refund/Furnishing_of_Letter_of_Undertaking_for_Export_of_Goods_or_Services.htm) and [CBIC Rule 46 compilation](https://cbic-gst.gov.in/pdf/01042019-CGST-Rules-2017-Part-A-Rules.pdf#page=52) inform the synthetic export example. It checks consistency of the declared route and presence of text. It cannot decide eligibility or validate exact wording. The domestic example assumes [CBIC entry 21(ii)](https://cbic-gst.gov.in/hindi/gst-goods-services-rates.html) already applies. It does not classify services.
- [BZSt ID formats](https://www.bzst.de/SharedDocs/Downloads/DE/Merkblaetter/ust_idnr_aufbau.pdf?__blob=publicationFile&v=7) inform the shape check. The German notice check depends on an explicit assumption about [§13b liability](https://www.gesetze-im-internet.de/ustg_1980/__13b.html) and [§14a(5)](https://www.gesetze-im-internet.de/ustg_1980/__14a.html). This draft does not determine the governing invoice law.
- The US pack offers sample arithmetic only. All statutory coverage is excluded. No sample establishes tax compliance.

Review current primary law and all conditions with a qualified reviewer before public claims or real invoices.
