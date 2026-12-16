# Security policy

PROJECT X-RAY is designed to inspect a selected local project without sending source code to an AI service by itself.

## Safe defaults

- Secret-looking files are excluded from indexing.
- Source paths are contained under `XRAY_ROOT`.
- Browser inspection, command execution, and mutations are disabled by default.
- Commands use an allowlist, `shell: false`, timeouts, and bounded output.
- Patches require a matching hash, explicit approval, and a backup.
- HTTP deployment should be protected by authentication and network controls.

## Reporting a vulnerability

Do not publish credentials, private source, exploit details, or a working destructive command in a public issue. Contact the repository maintainer privately through the security contact configured in the GitHub repository. If no private security contact is configured, open a minimal issue requesting one without sensitive details.
