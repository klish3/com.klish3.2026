# LinkedIn Draft — 2 Dec 2026

Drafted from achievements_profile.md and the esure work history. Contains nothing
internal: no ticket IDs, no colleague names, no security specifics. Copy each block
into LinkedIn yourself.

---

## Headline (limit 220)

Technical Lead, Digital Claims @ esure Group (Ageas UK) | React · TypeScript · NestJS · AWS | Micro-Front-Ends · Front-End Guild Lead · AI-Assisted Engineering

---

## About (limit 2,600)

I lead the engineering behind esure's Digital Claims: the online journey customers use to report a motor or home claim, the Claims Dashboard in My Account, and the Document Generation platform our claim handlers rely on. That's around 21 services across React front ends, NestJS BFFs, Java/Spring Boot, and AWS serverless and Kubernetes infrastructure.

Recent work I'm proud of:
• Led the controlled go-live of the rebuilt Motor Claims journey with Save & Edit: five services, phased customer routing and no impact on real customers.
• Moved the Claims Dashboard from an iframe to a Module Federation micro-front-end on React 19.
• Made security part of normal delivery: pen-test remediation, a shared log-obfuscation library for every BFF, and automated patching with Dependabot and OpenRewrite.
• Put Digital Claims on a 24×7 Important Business Service footing, with a support model, resilience testing, canaries and full observability.
• Traced a post-launch Google Maps cost spike and proposed a fix that removed about 85% of that component's API spend.

In 2023 I founded esure's Front-End Guild, which sets front-end standards, architecture contracts and the roadmap across product teams. I hire, onboard and grow engineers, including through a Developer → Engineer programme I designed. I'm also bringing AI-assisted engineering into the team with GitHub Copilot workflows and agentic-AI skills.

Before esure I was Lead Software Engineer at Absa (Barclays Africa). I led the Trade Loan application, whose first live transaction was presented at the World Economic Forum 2019, and helped roll out trade-finance platforms to Kenya and Mauritius. I started out in design and art direction, and it still shapes how I build interfaces.

React · TypeScript · Angular · Node.js/NestJS · Java · AWS · Kubernetes · Terraform

---

## Experience — esure Group (Ageas UK)

Put all three roles under one company entry so they group together. Pick either
"esure Group" or "Ageas UK" and use it for all of them.

### Technical Lead · Jul 2022 – Present · Reigate

Technical lead for Digital Claims: around 21 services covering online claim reporting (FNOL), the customer Claims Dashboard and the Document Generation platform.

• Led the 5-service go-live of the rebuilt Motor Claims journey with Save & Edit, using customer-based routing for a phased, controlled rollout.
• Delivered the Claims Dashboard as a Vite Module Federation micro-front-end on React 19 inside the self-serve customer portal.
• Built the Digital Claims BFF layer in NestJS from scratch: authentication, policy validation, address and vehicle lookups, fraud device recognition, chat and partner integrations.
• Delivered esure's first conversational interface for claimants, built on Amazon Lex and Connect.
• Founded and lead the Front-End Guild (2023 – present): front-end standards, the micro-front-end dependency contract, a shared theme library and an audit of the 22-app React estate.
• Made security part of normal delivery: pen-test remediation, a log-obfuscation library rolled out to every BFF, per-app credentials, and automated patching with Dependabot and OpenRewrite.
• Set up operational resilience for an Important Business Service: a 24×7 "you build it, you run it" support model, Kubernetes resilience testing, synthetic canaries, and Grafana, Prometheus and Dynatrace observability.
• Led the Claims Fulfilment team and took ownership of the Document Generation platform, including the PrizmDoc viewer deployment.
• Added customer-behaviour analytics with Segment and Satismeter to find and fix claim-journey pain points.
• Proposed a fix that removed about 85% of a component's Google Maps API spend.
• Hired senior and junior React developers, onboarded four in one month on individual upskilling plans, and created a Developer → Engineer programme.
• Introduced AI-assisted engineering: Copilot-generated tests and agentic-AI skills for the company's internal marketplace.

Skills: Technical Leadership · React · TypeScript · NestJS · AWS · Kubernetes · Terraform

### Front End Technical Lead · Nov 2020 – Jul 2022 · Reigate

• Built 3DS2 / Strong Customer Authentication (PSD2) into the payments middle-API for esure's 5-star rated insurance products, to a hard regulatory deadline.
• Closed a PCI card-data vulnerability in the payment iFrame.
• Built the personal-injury liability workflow (accept, deny, dispute and challenge) across Angular, NestJS and Java services.
• Moved JavaScript package publishing from npm to AWS CodeArtifact and supported the Jenkins front-end pipeline.
• Migrated the claims-injury services onto esure's newer cloud platform.
• Wrote a learning plan to retrain internal Angular developers as React developers.

Skills: Angular · React · TypeScript · NestJS · AWS

### Full Stack Developer · Aug 2020 – Nov 2020 · Reigate

• Stood up the new Direct Motor Angular application, including its quality gates.
• Built some of the team's first GitHub Actions and Jenkins pipelines.

Skills: Angular · TypeScript · CI/CD

---

## What this changes on the live profile

- Fixes the end date of Front End Technical Lead (it currently shows "Present").
- Drops "tracking and mitigation of 100% of fraudulent claims", which has no source
  in the evidence. The fraud work is now described as fraud device recognition inside
  the BFF bullet.
- Fixes the "Satisment" typo (Satismeter).
- Adds the go-live, micro-front-end, security, resilience, cost-saving, hiring and AI
  work, which the current profile doesn't mention.
- The About section has no "open to work" line, because your open-to-work setting is
  recruiters only and the About section is public.