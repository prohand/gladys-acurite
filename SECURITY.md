# Security policy

## Supported versions

Only the latest release of the AcuRite integration receives security fixes. Update
the integration from Gladys before reporting a problem.

## Reporting a vulnerability

Please do **not** report a security problem in a public issue, pull request or
forum post.

Report it privately through GitHub: open the [Security tab](https://github.com/prohand/gladys-acurite/security)
of this repository, then **Report a vulnerability**.

Include, when you can:

- the version of the integration and of Gladys;
- what an attacker can do, and the steps to reproduce it;
- the log lines that help (remove tokens, passwords and addresses first).

The fix ships as a new version of the integration, and the advisory is published
once users can update.

## Credentials

The integration stores the My AcuRite email and password in the Gladys
configuration (the password as a secret field) and sends them only to
`marapi.myacurite.com`, over HTTPS. It never logs the password nor the My
AcuRite session token.

## Scope

In scope: the code of this repository and the Docker image it publishes.

Out of scope: Gladys Assistant itself (report to
[GladysAssistant/Gladys](https://github.com/GladysAssistant/Gladys/security)) and
the third-party services and APIs this integration talks to (My AcuRite: report
to AcuRite / Chaney Instrument Co.).
