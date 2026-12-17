# WordPress site · planned for Sprints 5–8

This directory describes the CMS handoff. The runnable design prototype is in [prototype](../prototype/). The WordPress build starts after the [design decision](../docs/Design-Review.md).

| Future repository path | Local WordPress destination | Responsibility |
| --- | --- | --- |
| `wordpress/theme/elcomware/` | `wp-content/themes/elcomware/` | Block templates, patterns, styles and navigation |
| `wordpress/plugin/elcomware-core/` | `wp-content/plugins/elcomware-core/` | Service and project records, taxonomies, editor capabilities and enquiry processing |

Install WordPress separately under Laragon. Keep core, uploads, databases, configuration and backups outside this repository. Connect only the two future directories to the local installation. Use separate staging credentials and a test inbox.

The first handoff test is to publish a bilingual page, restore a revision and switch themes without losing project records. Follow the [component map](../docs/WordPress.md) and [release gates](../docs/Roadmap.md) before live collection.
