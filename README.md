# Digital Resource Intelligence

Digital Resource Intelligence is an education-focused external resource risk audit product. It helps instructional teams inventory course URLs and identify accessibility, privacy, district-readiness, authentication, AI-use, and instructional-dependency risks.

## Foundation MVP

The current release is a browser-only prototype designed for immediate demos and customer discovery. It requires no paid API and sends no entered course-resource data to a backend.

### Current capabilities

- Paste one URL per line or use `Resource Name | URL | Notes`
- Import resource lists from CSV
- Normalize and deduplicate URLs
- Flag common risk signals such as AI tools, student-input workflows, account requirements, media/accessibility review, and non-HTTPS links
- Classify resources into Green / Yellow / Orange / Red review-priority tiers
- Calculate a course-level readiness score
- Filter the digital resource registry by risk tier
- Export the audit as CSV for district, instructional-design, accessibility, or privacy review
- Load a built-in sample audit for demonstrations
- Responsive, keyboard-accessible interface with visible focus states

## Risk model

Risk tiers represent **review priority**, not legal conclusions.

- **Green** — primarily informational resources with few obvious interaction or data signals
- **Yellow** — interactive/media resources that merit routine accessibility and district-access review
- **Orange** — accounts, student submissions, AI interaction, or other meaningful data-processing signals
- **Red** — multiple higher-risk signals requiring institutional review before required student use

All resources remain marked for accessibility and privacy verification because the MVP does not claim to independently validate vendor conformance or institutional approval.

## Intended commercial workflow

1. Instructor, designer, district, or curriculum provider supplies a course resource list.
2. Digital Resource Intelligence creates an external dependency inventory.
3. Automated triage identifies resources that deserve deeper institutional review.
4. The exported registry supports allowlisting, accessibility review, privacy/vendor review, and remediation planning.
5. Higher-value services or future product tiers can add verified vendor intelligence, recurring monitoring, Canvas ingestion, executive reporting, and institutional governance workflows.

## Running locally

No build system is required. Open `index.html` in a browser or serve the repository with any static web server.

## GitHub Pages

The project is intentionally static and can be hosted directly with GitHub Pages from the repository root after the feature branch is merged.

## Compliance boundary

> Digital Resource Intelligence supports inventory, triage, and compliance readiness. It does not provide legal advice, independently verify vendor compliance, or certify ADA, FERPA, COPPA, WCAG, or district-policy compliance.
