export type LayoutId =
  | "ledger"
  | "runsheet"
  | "blueprint"
  | "report"
  | "runbook"
  | "api"
  | "proof"
  | "manifesto"
  | "flyer"
  | "zine";

export interface Sheet {
  id: string;
  layout: LayoutId;
  /** Small label above the title. */
  kicker: string;
  title: string;
  /** One line under the title. */
  context: string;
  /** Size on the ground, in metres. */
  w: number;
  h: number;
  format: string;
  paper: string;
  ink: string;
  accent: string;
  /** Colour used for this sheet in the page furniture. */
  swatch: string;
  rough: number;
  fold?: boolean;
  /** Number of copies when the sheet is a scattered pile. */
  pile?: number;
  /** The story shown when the sheet is picked up. */
  text: string;
  facts: ReadonlyArray<readonly [string, string]>;
  /** What is printed on the sheet itself. */
  poster: {
    head: string;
    sub: string;
    rows: ReadonlyArray<readonly [string, string]>;
    foot: string;
  };
}

const A3 = { w: 0.297, h: 0.42, format: "A3" } as const;
const A2 = { w: 0.42, h: 0.594, format: "A2" } as const;
const B2 = { w: 0.5, h: 0.7, format: "50 × 70 cm" } as const;
const A5 = { w: 0.148, h: 0.21, format: "A5" } as const;

/**
 * Career journey sheets aligned with the résumé, LinkedIn draft and
 * achievements profile. Each sheet maps to one of the ten 3D poster layouts.
 */
export const SHEETS: ReadonlyArray<Sheet> = [
  {
    id: "track-record",
    layout: "ledger",
    kicker: "esure Group (Ageas UK) · Jul 2022 – Present",
    title: "Technical Lead, Digital Claims",
    context:
      "Around 21 services across React, NestJS, Java and AWS · Guildford, UK",
    ...A3,
    paper: "#efe6d2",
    ink: "#1c1a17",
    accent: "#c2371f",
    swatch: "#e9c9a0",
    rough: 0.9,
    text: "Full-stack Technical Lead with 6+ years at esure Group (Ageas UK), leading engineering for the Digital Claims estate: around 21 services across React front ends, NestJS BFFs, Java/Spring Boot services, and AWS serverless and Kubernetes infrastructure. They power online First Notification of Loss (FNOL), the Claims Dashboard in My Account and the Document Generation platform. Earlier career spans Stena Group IT, Payen and Absa (Barclays Africa), built on a design foundation from UAL and Open Window.",
    facts: [
      ["Role", "Technical Lead · Jul 2022 – Present"],
      ["Estate", "~21 services · 100+ repos"],
      ["Pull requests", "1,200+"],
      ["Delivered", "870+ items · 250+ docs"],
    ],
    poster: {
      head: "Track record",
      sub: "esure Group · Digital Claims",
      rows: [
        ["~21", "production services"],
        ["1,200+", "pull requests"],
        ["100+", "repositories"],
        ["870+", "delivered items"],
        ["250+", "technical documents"],
      ],
      foot: "Technical Lead · 2022 – Present",
    },
  },
  {
    id: "motor-claims-go-live",
    layout: "runsheet",
    kicker: "Technical Lead · esure Group (Ageas UK)",
    title: "Motor Claims go-live",
    context:
      "Rebuilt Save & Edit journey released safely, plus ~85% Google Maps cost saving",
    ...B2,
    paper: "#f0bf2c",
    ink: "#151412",
    accent: "#151412",
    swatch: "#f0bf2c",
    rough: 0.82,
    text: "Led the controlled 5-service go-live of the rebuilt Motor Claims journey with Save & Edit across React, Node and Java, using customer-based routing (an allow-listed group first, then phased exposure during hypercare) with no impact on real customers. Added Segment and Satismeter analytics to identify and fix claim-journey pain points, and traced a post-launch Google Maps cost spike to propose a fix removing about 85% of that component's API spend.",
    facts: [
      ["Release", "5 services · zero impact"],
      ["Stack", "React · Node · Java"],
      ["Analytics", "Segment · Satismeter"],
      ["Cost saving", "~85% Google Maps spend"],
    ],
    poster: {
      head: "Go-live",
      sub: "Motor Claims · Save & Edit",
      rows: [
        ["01", "Allow-listed routing"],
        ["02", "Phased hypercare"],
        ["03", "Segment & Satismeter"],
        ["04", "~85% Maps API saving"],
      ],
      foot: "5 services, one release",
    },
  },
  {
    id: "claims-dashboard",
    layout: "blueprint",
    kicker: "Technical Lead · esure Group (Ageas UK)",
    title: "Claims Dashboard micro-front-end",
    context:
      "From an iframe to Vite Module Federation on React 19 in the self-serve portal",
    ...A2,
    paper: "#1d4c9c",
    ink: "#eaf1ff",
    accent: "#ffd24a",
    swatch: "#5b8fe6",
    rough: 0.78,
    text: "Delivered the Claims Dashboard as a Vite Module Federation micro-front-end on React 19 and Router v7 inside the self-serve customer portal, replacing a legacy iframe. Wrote the singleton-versus-shared dependency contract and took it through Front-End Guild sign-off, security hardening, regression and non-functional testing, and staged releases to mobile and web.",
    facts: [
      ["Migration", "iframe → Module Federation"],
      ["Runtime", "React 19 · Router v7"],
      ["Contract", "Singleton vs shared"],
      ["Governance", "Front-End Guild sign-off"],
    ],
    poster: {
      head: "Claims Dashboard",
      sub: "Module Federation micro-front-end",
      rows: [
        ["1", "iframe replaced by a federated remote"],
        ["2", "Dependency contract: singleton vs shared"],
        ["3", "Hardened, regression and NFR tested"],
        ["4", "Staged releases to mobile and web"],
      ],
      foot: "Self-serve portal",
    },
  },
  {
    id: "security",
    layout: "report",
    kicker: "Technical Lead & FE Tech Lead · esure Group",
    title: "Security & regulated delivery",
    context:
      "Pen-test remediation, automated patching, 3DS2 / SCA and PCI hardening",
    ...A3,
    paper: "#17191c",
    ink: "#f1ece2",
    accent: "#e2442f",
    swatch: "#e2442f",
    rough: 0.7,
    text: "Made security part of normal delivery across the claims estate: pen-test remediation, a reusable NestJS log-obfuscation library rolled out to every BFF, per-app credentials, and automated patching with Dependabot and OpenRewrite. Earlier as Front End Technical Lead (Nov 2020 – Jul 2022), built 3DS2 / Strong Customer Authentication (PSD2) into the payments middle-API to a hard regulatory deadline and closed a PCI card-data vulnerability in the payment iFrame.",
    facts: [
      ["Estate controls", "Log obfuscation · per-app creds"],
      ["Patching", "Dependabot · OpenRewrite"],
      ["Payments", "3DS2 / SCA (PSD2)"],
      ["Compliance", "PCI iFrame hardened"],
    ],
    poster: {
      head: "Security remediation",
      sub: "as part of normal delivery",
      rows: [
        ["01", "Pen-test & log obfuscation"],
        ["02", "Per-app credentials"],
        ["03", "Dependabot & OpenRewrite"],
        ["04", "3DS2 / SCA & PCI iFrame"],
      ],
      foot: "esure Group · Regulated",
    },
  },
  {
    id: "resilience",
    layout: "runbook",
    kicker: "Technical Lead · esure Group (Ageas UK)",
    title: "Ready around the clock",
    context: "Digital Claims on a 24×7 Important Business Service footing",
    ...A2,
    paper: "#e8ecea",
    ink: "#14201a",
    accent: "#0f8a5f",
    swatch: "#35c08e",
    rough: 0.88,
    text: "Set up operational resilience for Digital Claims as an Important Business Service: service ownership, Backstage cataloguing, a 24×7 support model and training plan. Designed and ran Kubernetes chaos-style resilience tests (pod and node termination), built synthetic canaries for every brand, established Grafana, Prometheus, Loki and Dynatrace observability, and authored 20+ service overviews and playbooks.",
    facts: [
      ["Support", "24×7 IBS support model"],
      ["Resilience", "K8s pod & node tests"],
      ["Observability", "Grafana · Prometheus · Dynatrace"],
      ["Documentation", "20+ overviews & playbooks"],
    ],
    poster: {
      head: "24×7",
      sub: "Important Business Service",
      rows: [
        ["Service ownership & Backstage", "agreed"],
        ["24×7 support model & training", "in place"],
        ["Kubernetes resilience tests", "run"],
        ["Synthetic canaries, every brand", "live"],
        ["Overviews & playbooks", "20+"],
      ],
      foot: "Digital Claims · operational resilience",
    },
  },
  {
    id: "bff",
    layout: "api",
    kicker: "Technical Lead · esure Group (Ageas UK)",
    title: "The BFF layer, from scratch",
    context:
      "NestJS xAPIs on EKS behind API Gateway & Kong, plus Amazon Lex & Connect",
    ...B2,
    paper: "#f3f0e8",
    ink: "#121212",
    accent: "#2b50e0",
    swatch: "#6f8cff",
    rough: 0.86,
    text: "Built the Digital Claims BFF layer in NestJS from scratch for online claim reporting (FNOL), the Claims Dashboard and Document Generation: JWT/Okta authentication, policy and customer validation, address and vehicle lookups, fraud device recognition, chat and partner integrations. Containerised with Helm on EKS behind API Gateway and Kong, and delivered esure's first conversational interface for claimants on Amazon Lex and Connect.",
    facts: [
      ["Framework", "NestJS on Helm / EKS"],
      ["Gateway", "API Gateway · Kong"],
      ["Capabilities", "Auth · lookups · fraud device"],
      ["Conversational", "Amazon Lex & Connect"],
    ],
    poster: {
      head: "BFF",
      sub: "Back end for front end",
      rows: [
        ["auth", "JWT & Okta authentication"],
        ["validate", "policy and customer"],
        ["lookup", "address and vehicle"],
        ["fraud", "device recognition"],
        ["chat", "Amazon Lex & Connect"],
        ["exchange", "partner integrations"],
      ],
      foot: "Helm on EKS · API Gateway · Kong",
    },
  },
  {
    id: "document-generation",
    layout: "proof",
    kicker: "esure Group · Aug 2020 – Present",
    title: "Document Generation & foundations",
    context:
      "Claims Fulfilment, PrizmDoc viewer, personal-injury workflow & CodeArtifact",
    ...A3,
    paper: "#f5f2ea",
    ink: "#1f1f1f",
    accent: "#d6247a",
    swatch: "#f08fc0",
    rough: 0.9,
    fold: true,
    text: "Led the Claims Fulfilment team and took ownership of the Document Generation platform (NestJS, React, Java events, Step Functions, Lambdas and the PrizmDoc viewer), hardening outbound access, right-sizing infrastructure and prototyping GenAI summarisation. Built on earlier esure foundations (Aug 2020 – Jul 2022): the personal-injury liability workflow across Angular, NestJS and Java, moving npm publishing to AWS CodeArtifact, cloud migration of claims-injury services, and standing up Direct Motor with GitHub Actions and Jenkins.",
    facts: [
      ["Platform", "DocGen · PrizmDoc viewer"],
      ["Serverless", "Step Functions · Lambdas"],
      ["2020 – 2022", "Injury workflow · Direct Motor"],
      ["Tooling", "AWS CodeArtifact · CI/CD"],
    ],
    poster: {
      head: "Document Generation",
      sub: "Claims Fulfilment & foundations",
      rows: [
        ["A", "PrizmDoc viewer & DocGen ownership"],
        ["B", "Outbound access & event architecture"],
        ["C", "Personal-injury liability workflow"],
        ["D", "AWS CodeArtifact & Direct Motor"],
        ["E", "GenAI summarisation prototype"],
      ],
      foot: "Proof",
    },
  },
  {
    id: "front-end-guild",
    layout: "manifesto",
    kicker: "Front-End Guild Lead · 2023 – Present",
    title: "Front-End Guild",
    context:
      "Standards, micro-front-end contract and 2026 roadmap across product teams",
    ...B2,
    paper: "#dd3f2b",
    ink: "#fff3e2",
    accent: "#161413",
    swatch: "#ff6a55",
    rough: 0.8,
    text: "Founded and lead esure's Front-End Guild (2023 – present), setting front-end standards, architecture contracts and the 2026 roadmap across product teams: micro-front-end governance, design tokens, performance budgets and real-user monitoring, secure-by-default scaffolds and an accessibility gate. Shipped a shared MUI theme library and component-library foundations, and audited the 22-app React estate for Node versions, ownership and risk.",
    facts: [
      ["Founded", "2023 – Present"],
      ["React estate", "22 apps audited"],
      ["Shipped", "Shared MUI theme library"],
      ["Contract", "Module Federation governance"],
    ],
    poster: {
      head: "Front-End Guild",
      sub: "One shared standard · 2023 – Present",
      rows: [
        ["1", "Micro-front-end governance"],
        ["2", "Design tokens & MUI theme"],
        ["3", "Performance budgets & RUM"],
        ["4", "Secure by default"],
        ["5", "Accessibility gate"],
      ],
      foot: "22 React apps audited",
    },
  },
  {
    id: "growing-engineers",
    layout: "flyer",
    kicker: "People & Career · esure · Stena · Payen · Absa",
    title: "Growing engineers & the path here",
    context:
      "Developer → Engineer at esure; earlier at Stena Group IT, Payen & Absa",
    ...A5,
    paper: "#f4a3c0",
    ink: "#1b1136",
    accent: "#2a2bd0",
    swatch: "#f4a3c0",
    rough: 0.92,
    pile: 10,
    text: "Hired senior and junior React developers at esure, onboarded four in one month on individual 8-day upskilling plans, wrote an Angular-to-React retraining plan, and created the Developer → Engineer programme with Blast-Off workshops. Earlier career: React Native Developer (Contract) at Stena Group IT (Feb – Jul 2023, travel assistant, NestJS BFF on OpenShift, Security Champion); Senior Software Engineer at Payen (Jul 2019 – Apr 2020); and Lead Software Engineer at Absa (Barclays Africa), leading the Trade Loan app presented at WEF 2019 and trade-finance rollouts to Kenya and Mauritius. Education: University of the Arts London (2011 – 2014) and Open Window (2008 – 2009).",
    facts: [
      ["esure", "4 onboarded · Developer → Engineer"],
      ["Stena Group IT", "React Native · NestJS (2023)"],
      ["Payen & Absa", "Angular · WEF 2019 Trade Loan"],
      ["Education", "UAL (2011–14) · Open Window"],
    ],
    poster: {
      head: "Blast-Off",
      sub: "Developer → Engineer",
      rows: [
        ["4", "developers onboarded in one month"],
        ["8", "day individual upskilling plans"],
      ],
      foot: "esure · Stena · Payen · Absa · UAL",
    },
  },
  {
    id: "ai-assisted-engineering",
    layout: "zine",
    kicker: "Technical Lead · esure Group (Ageas UK)",
    title: "AI-assisted engineering",
    context:
      "GitHub Copilot workflows, agentic-AI marketplace skills & AIDLC pilot",
    ...A2,
    paper: "#101410",
    ink: "#c8ff4d",
    accent: "#f2f4ec",
    swatch: "#c8ff4d",
    rough: 0.74,
    text: "Introduced AI-assisted engineering into the team at esure: GitHub Copilot-assisted test generation from existing test documentation, agentic-AI skills contributed to the internal marketplace (including an API route generator and a front-end standards evaluator), an AI-driven development lifecycle pilot app, and a competitive-intelligence report on AI in UK insurance claims.",
    facts: [
      ["Copilot", "Test generation from docs"],
      ["Marketplace", "API route generator skill"],
      ["Marketplace", "FE standards evaluator skill"],
      ["Pilot", "AI-driven dev lifecycle app"],
    ],
    poster: {
      head: "AI-assisted engineering",
      sub: "ai-assisted engineering",
      rows: [
        ["x", "Copilot-assisted test generation"],
        ["x", "Skills for the agentic-AI marketplace"],
        ["x", "AI-driven development lifecycle pilot"],
        ["x", "Report: AI in UK insurance claims"],
      ],
      foot: "Issue 10",
    },
  },
];
