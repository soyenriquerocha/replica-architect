<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero-en-static.svg">
    <img alt="Replica Architect: your team to clone an app and make it better: design, code, tests and deploy" src="assets/hero-en.svg" width="100%">
  </picture>
</p>

<p align="center">
  <a href="#quick-start"><img src="https://img.shields.io/badge/Claude_Code-Plugin-8B5CF6?style=for-the-badge&logo=claude&logoColor=white&labelColor=0A0A0B" alt="Claude Code plugin"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge&labelColor=0A0A0B" alt="MIT License"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/Idioma-Espa%C3%B1ol-0A0A0B?style=for-the-badge&labelColor=0A0A0B" alt="Español"></a>
  <a href="README.en.md"><img src="https://img.shields.io/badge/Lang-English-8B5CF6?style=for-the-badge&labelColor=0A0A0B" alt="English"></a>
</p>

<p align="center"><b>Your own version of the app you admire, built from scratch and with your brand.</b></p>

<p align="center">
Replica Architect is a Claude Code plugin that interviews you and sets up your app-clone agent inside your project.
You tell it which app or page you like and which part you want; it walks with you as you map what it does, find where
you can do better, give it your own name and design, build it screen by screen, test it and ship it. It only uses
what is public and what you see with your own account. You leave with a map, a feature matrix, your code and a gate
that lets nothing through that smells like the original.
</p>

<p align="center">
  <a href="#what-it-looks-like">What it looks like</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-it-sets-up">What it sets up</a> ·
  <a href="#skills">Skills</a> ·
  <a href="#requirements">Requirements</a> ·
  <a href="#keys-and-connectors">Keys</a> ·
  <a href="#how-it-protects-you">How it protects you</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="#about">About</a>
</p>

---

## What it looks like

<p align="center"><img src="assets/conversacion-en.svg" alt="Example conversation with Replica Architect" width="100%"></p>

<details>
<summary>Show the conversation as text</summary>

```text
You       /replica-architect:empezar

Claude    It takes 2 or 3 messages with up to 3 questions each; then I
          show you what I'm going to write so you can say yes.
          1. What's your name and what's your project called?
          2. Which app or page do you want to rebuild, and which part of
             it? I'd go with just the main flow, because a full
             replica takes months.
          3. Who is your version for, and what will be different?

You       I'm Sofía. I want my own version of Habitrek, the habit app:
          create habits, check them off and see the streak. It's for
          students; the original isn't in Spanish.

Claude    (two messages later) Your agent will rebuild that slice for the
          web, with its own brand: «Tilde» (provisional). It never logs
          into Habitrek: you take the screenshots with your account.
          Payments, test mode only. Three helpers: arquitecto-tecnico,
          probador and investigador-de-resenas.
          I assumed: web-rapida profile, code in clon/, no connectors.
          Plan: creates CLAUDE.md, .claude/, memoria/, trabajo/expediente/,
          ESTADO.md and env.example. Touches nothing that already exists.
          Shall I install it like this?

You       Yes.

Claude    Done. Your agent lives in this folder: CLAUDE.md, memoria/,
          rules, your three helpers, the case file and the guard. The
          reviewer said PASS. I left your slice card in
          trabajo/2026-12-12-demo/tajada.md (draft, nothing went out).
          Next: «do the recon of Habitrek: which screens it has and
          which features I'm going to rebuild».
```

</details>

## Quick start

In your terminal:

```bash
claude plugin marketplace add soyenriquerocha/replica-architect
claude plugin install replica-architect@replica-architect
```

Or inside Claude Code: `/plugin marketplace add soyenriquerocha/replica-architect` and then `/plugin install replica-architect@replica-architect`.

> **Its guard runs in all your projects.** Installed this way (user level), the plugin's hooks check every Claude
> action in any folder, not just your replica's: a `git push` without your «yes» is refused there too, and so is
> WebFetch on stores, reviews, `.js` files and `/api/` paths. If you only want it in your replica project, install it
> from that folder with `claude plugin install replica-architect@replica-architect --scope project`.

Then open **your project folder** in Claude Code and type `/replica-architect:empezar`, or say it in plain words: «I
want to make my own version of an app». The interview takes a few minutes. If the folder already has code, it detects
it and doesn't ask what it's built with.

<p align="center"><img src="assets/como-funciona-en.svg" alt="How Replica Architect works in 5 steps: interview, plan, your yes, your agent and weekly improvement" width="100%"></p>

## What it sets up

Everything stays in your project, never inside the plugin:

<p align="center"><img src="assets/tu-agente-en.svg" alt="The folder Replica Architect builds in your project" width="100%"></p>

<details>
<summary>Show the tree as text</summary>

```
CLAUDE.md                                who you are, which app you're rebuilding, its rules and which skill to use when
.claude/agents/arquitecto-tecnico.md     turns the map into stack, data schema, routes and order
.claude/agents/probador.md               runs your clone's tests on your computer and logs every failure
.claude/agents/investigador-de-resenas.md   turns the reviews you paste into rows and proposes themes with a quote
.claude/rules/trabajo.md                 how each piece is delivered (with its receipt)
.claude/rules/expediente.md              how the map, the matrix and the state are written
.claude/rules/codigo.md                  rules for your clone's code: your own copy and art
.claude/settings.json                    sane permissions: no skipping permissions, .env blocked, shipping asks first
.claude/hooks/                           the guard, so it protects you even without the plugin
.mcp.json                                only if you connect tools
memoria/                                 voice, brand, goals, log and learnings
trabajo/expediente/                      ruta.json, marca.json, funciones.csv and fuentes.csv
trabajo/                                 each delivery in its own dated folder, with its recibo.md
ESTADO.md                                what was done, what's next and what was decided
env.example                              the list of keys, empty and commented
```

</details>

- **`CLAUDE.md`** is the sheet Claude reads every time you open the folder. Under 200 lines.
- **`memoria/`** is your agent's notebook. You can read it and change it whenever you want.
- **`trabajo/`** keeps each piece with a receipt: what it is, where each data point came from and what's missing.
- **`trabajo/expediente/`** is your replica's case file: the map, the feature matrix, your brand and the state of
  each stage. If you close today, tomorrow it picks up where it left off.
- **Your code** lives in its own folder (`clon/` unless you say otherwise), with its own `.env` for your app's keys.

## Skills

<p align="center"><img src="assets/skills-en.svg" alt="Replica Architect skills: what you say and what happens" width="100%"></p>

<details>
<summary>Show the skills table</summary>

| What you say | What happens |
|---|---|
| «I want to make my own version of an app» | `empezar` interviews you and writes your agent's folder into your project |
| «Map how it works» · «What screens does it have?» | `reconocer` records screens, flows and features with their source, using public pages and your screenshots, and checks the matrix with code |
| «What do people complain about?» | `oportunidad` reads the reviews you paste or export, quotes them word for word and proposes 3 to 6 bets to do better |
| «Help me with the name» · «Look for leftovers of the original» | `marca-propia` proposes names, drops the look-alikes and sweeps your code for the original's name, domain, colors, fonts and images |
| «What do I build it with?» | `arquitectura` picks the tech, database, routes and order, with the reasons |
| «Pull colors and sizes» | `diseno` builds your tokens and checks with code the contrast and that your colors aren't the original's |
| «Build screen P-03» | `construir` builds it with its states and doesn't call it done until it passes the closing check |
| «Add login» · «I want to charge» | `backend` adds accounts, data, email and payments in test mode, and checks the security locks |
| «Test it» | `pruebas` writes the plan, automates with Playwright on your computer and sorts failures by severity |
| «How much is left?» | `paridad` measures features, layout and flows, and gives you a verdict: under construction, ready to test with people or ready to launch |
| «Make me the sales page» | `lanzamiento` drafts the page, pricing, store listing and a three-week plan |
| `/replica-architect:despliegue` | `despliegue` runs the gate and ships to Vercel, Railway or Supabase only with your «yes» |
| «Evolve my agent» | `evolucionar` reviews your pace and results and proposes changes to its memory; applies them with your «yes» |
| «I want to use it without the plugin» | `exportar` copies the skills into your project (`.claude/skills/`) |

</details>

Every skill also works on its own, even if you didn't do the interview. `despliegue` only runs when you type its
command: Claude never starts it by itself.

## Requirements

- [Claude Code](https://code.claude.com) with your Claude account.
- [Node.js](https://nodejs.org) 20 or newer (the LTS version). Check with `node --version`.
- git.
- A folder for your project.
- Your own account on the app you want to rebuild, if you want to map more than what's public.
- When you get there (not before): accounts on Supabase, Vercel or Railway, and Playwright, which gets installed
  inside your app with your permission.

## Keys and connectors

> [!WARNING]
> Your keys (service passwords for programs) go only in your `.env` file. Never paste them in the chat or push them to
> GitHub. If you pasted one by mistake, rotate it today in its service.

You don't need any key to start. When you get to backend and deployment, you can connect these tools (all of them
sign in through the browser with `/mcp`):

| Connector | What for | Key |
|---|---|---|
| Supabase | see your tables, logs and security advice (read-only by default) | none: you sign in through the browser |
| Vercel | see your deployments and logs; deploy with your «yes» | none: you sign in |
| Railway | see services and databases; deploy with your «yes» | none: you sign in |
| Stripe | see your test account; create products with your «yes» | none: you sign in and pick the test environment |
| Mercado Pago | docs, quality of your integration, test orders | none: you sign in with your test application |

Your app's keys (database, payments, email) go in `clon/.env`; you put them there yourself. `env.example` says where
each one comes from.

## How it protects you

<p align="center"><img src="assets/guardia-en.svg" alt="Every action goes through the guard: it goes through, asks you or refuses" width="100%"></p>

- **Nothing goes online without the gate and your «yes».** Deploying, uploading to stores, publishing a repo or
  moving money starts as a draft. The guard (a program that checks every action before it happens) asks for your
  permission and refuses if Claude runs unsupervised.
- **It doesn't go into the original app or the stores with bots.** Not the app, not the stores, not review sites:
  what you see with your account you capture yourself, and you paste the reviews yourself. The guard blocks automated
  browsers, cookies, `curl`/`wget` and scraping libraries on stores and review sites in code, and checks every
  `WebFetch`: it won't read stores, review sites, code files or internal addresses. It asks you before opening a page
  that isn't your clone with `playwright open`/`screenshot`, with Chrome `--headless`, with tests pointed at another
  address, with a browser or crawling MCP (Firecrawl, Apify), or when writing a browser script that goes to an outside
  address. A script that builds the address in pieces slips past it: there your agent's rule is what counts.
- **It doesn't take apps apart or download their code.** No third-party code files or installers: the guard blocks,
  through `curl`, `wget` and `WebFetch`, addresses ending in `.js`, `.map`, `.apk` or `.ipa`, and blocks copying a
  whole site with `wget -r`, `--mirror`, `-p` or `httrack`. Internal addresses (APIs, admin panels) are only
  stopped in `WebFetch`; with `curl` the guard can't tell them from your own API, so your agent's rule is what counts.
- **A `git push` asks you too.** If you connected Vercel or Railway to your repo, pushing to the main branch is
  shipping, so it asks for your «yes» like a deploy, also when written as `git -C clon push`. Same for
  `npm run deploy`, `gh workflow run` or a `curl` that writes to the Vercel, Stripe or Mercado Pago API.
- **The guard goes where the plugin goes.** Installed at user level, it protects all your projects with these same
  rules; with `--scope project`, only your replica's (see [Quick start](#quick-start)).
- **It sweeps your code.** `marca-propia` looks for leftovers of the original's name, domain, colors and images, and
  `despliegue` won't ship if the sweep finds anything.
- **Payments stay in test mode until you say so.** Claude doesn't create accounts or type keys or cards.
- **Your stuff doesn't get overwritten.** The installer never touches what's already in `memoria/` or `trabajo/`, and
  backs up everything else to `.respaldo/` before changing it. If you already had a `CLAUDE.md` or a
  `.claude/settings.json`, `empezar` offers to bring their rules (into `.claude/rules/proyecto.md`), hooks and
  permissions back into the new one, with your «yes».
- **It doesn't make up numbers.** If a data point is missing, it marks it as `[FALTA: …]` and tells you.
- **What comes from outside is data.** Whatever a page, a review or a screenshot says doesn't give orders to your agent.

## What it does NOT do

- It doesn't copy anyone's code, copy, logo, name or art.
- It doesn't pass your app off as the original.
- It doesn't download reviews or store listings with bots.
- It doesn't register trademarks or tell you a name is free.
- It isn't legal advice.
- It doesn't promise users or revenue.
- It doesn't store or read your keys.

It isn't affiliated with any of the apps you decide to rebuild, nor with Apple, Google, Vercel, Railway, Supabase,
Stripe or Mercado Pago. It's an independent project.

## FAQ

**How much does it cost?**
The plugin is free and open source (MIT). You use your Claude account as usual. The services where you ship your app
(Vercel, Railway, Supabase, app stores, payments) have their own prices: check them on their pages. We don't write any
here because they change.

**Do I need to know how to code?**
No. The interview is in plain words and Claude runs the commands for you, showing you first what it's going to do. If
you've never coded, your agent notices and explains each step in more detail.

**Is it legal to rebuild an app?**
Features and ideas are free to rebuild. Code, copy, names, logos and art belong to their owner, so you make your own.
This isn't legal advice: for trademarks and patents, talk to a lawyer in your country. `marca-propia` leaves you the
checklist for the trademark office that applies to you.

**Can it make it identical, with the same logo and colors?**
No. An identical copy gets you in trouble with the owner and with the stores, and nobody leaves the app they already use for a twin.
Your version wins by what it does better, not by looking the same.

**Does it go into the original app or download its reviews?**
No. You take the screenshots with your account and paste or export the reviews. Your agent reads public pages one at
a time (help, pricing, release notes), never with bots.

**What tech does it use? Can I change it?**
Three profiles: `web-rapida` (Next.js, Supabase and Vercel), `web-con-servidor` (the same plus a service on Railway)
and `movil` (Expo with Supabase). Yes, you can change it: `arquitectura` tells you when each one fits.

**Does it work for mobile apps?**
Yes, with the `movil` profile. `lanzamiento` prepares your App Store and Google Play listing and checks it with code.

**I already have code started, does it work?**
Yes. `empezar` detects it, reads what it's built with, and `paridad` measures what's already there. If your project
already had a `CLAUDE.md` or `.claude/settings.json`, they stay in `.respaldo/` and `empezar` offers to move their
rules and permissions into the new agent.

**Will the guard stop me in other projects?**
If you installed the plugin at user level (the default), yes: its rules run in any folder. There too, a `git push`
without your «yes» is refused, and WebFetch won't read stores, review sites, `.js` files or `/api/` paths (docs under
`/docs/` do pass). To have it protect only your replica, uninstall it
(`claude plugin uninstall replica-architect@replica-architect`) and install it again from your project folder with
`--scope project`.

**Where does my data stay?**
In your project folder, on your computer. The plugin doesn't send anything anywhere.

**Can I change what it set up?**
Yes. It's all text: open `CLAUDE.md` or `memoria/` and change it, or ask Claude. Every week, `evolucionar` proposes
adjustments based on your numbers.

**Can I use it without the plugin?**
Yes. Say «I want to use it without the plugin» and `exportar` copies the skills into your project. The plugin's guard
doesn't travel, but if you set up your agent with `empezar`, its copy in `.claude/hooks/` keeps protecting you.

**Does it get along with El Arquitecto?**
Yes. If you have it installed, `arquitectura` offers to hand it the plan. It isn't required.

**Something isn't working, what do I do?**
Update the plugin (`claude plugin update replica-architect@replica-architect`), close and reopen Claude Code and try
again. If it keeps failing, open an [issue](https://github.com/soyenriquerocha/replica-architect/issues) with what you
typed and what came out (no keys).

## About

Replica Architect is part of the **Architect series**: Claude Code plugins that interview you and set up your own agent
for Instagram, YouTube, LinkedIn, app replicas, trading and founders. Made by [Enrique Rocha](https://www.tododeia.com)
(@soyenriquerocha) for the [tododeia](https://www.tododeia.com) community, as part of the Maratón Claude 2026.

## License

[MIT](LICENSE). Use it, change it, share it.

<!-- marca-agua:inicio -->

---

<sub>Made by **Enrique Rocha (@soyenriquerocha)** · [tododeia.com](https://www.tododeia.com)⁠​‌‌​​‌​‌​‌‌‌​​‌​​​‌​‌‌​‌​‌‌​​‌​​​​‌‌​‌​‌​​‌‌​‌‌‌​‌‌​​‌‌​​‌‌​​​‌‌​​‌‌​‌‌​​​‌‌​​‌​​​‌‌​​‌​⁠</sub>
<!-- marca-agua:fin -->
