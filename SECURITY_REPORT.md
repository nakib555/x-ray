# X-RAY V2.1 Security Report

## Verified controls

- Source retrieval is contained under the approved root and checks resolved real paths.
- Secret-looking paths are excluded before content indexing.
- Command execution is disabled by default, allowlisted, non-shell, timeout-bounded, output-bounded, and root-relative.
- Browser inspection and mutations are disabled by default.
- Patch proposals require an exact baseline hash.
- Patch writes are now atomic and post-write verified.
- Backups use restricted permissions and integrity manifests.
- Rollback validates backup integrity and refuses a changed target.
- HTTP requires a bearer token, defaults to loopback, and requires explicit remote-bind opt-in.

## Remaining risks

- HTTP is plain HTTP at the process boundary; public deployments need an HTTPS reverse proxy/private network and firewall policy.
- The HTTP token is environment-provided; deployment secret handling is outside the repository.
- Command parsing is whitespace-based and should move to structured argv without shell fallback.
- Command cwd containment should use realpath before spawning.
- Browser URL access is explicitly gated but does not yet include SSRF/network policy controls.
- Secret detection is heuristic and filename-based; it is not a credential scanner.
- No MCP transport integration/security test currently exercises malformed requests, cancellation, or auth regressions.

No security control bypass was introduced in this increment.
