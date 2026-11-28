# Changelog

Notable changes to dx, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## 2.0.1 (2026-11-28)

The first published 2.0: 2.0.0 was tagged, but its release run stopped at a test that only failed on Linux, so it never reached npm. Everything in 2.0.0 below is in this version.

### Fixed
- Finding the script an npm shim runs (how dx starts Assay when it is installed through npm on Windows) turned Windows separators into the running system's own, so it also works when the tests run on Linux and macOS.

## 2.0.0 (2026-11-28)

Checking a project moves to Assay. dx keeps running and working on a project, hands each check to Assay when it is installed, and says where to get it when it isn't.

### Added
- **Checks by Assay**: a tab of the Stress test page with five cards: **Tests**, **Pages**, **Security**, **Click everything** and **Try an upgrade**, each run by [Assay](https://github.com/haithamexe/assay) and shown with what Assay answered. Without Assay it opens with an install card (the commands, each with Copy, and the link to https://github.com/haithamexe/assay). When Assay asks a person to allow something (`assay allow-run`), dx shows the exact command with a Copy button and never runs it.
- **`dx assay`**: `dx assay test|look|attack|gremlins|try [project]`, with the flags of each check and `--json` for Assay's own answer.
- **`assay_check`**: one MCP tool for the five checks. It replaces the seven tools below.
- **A recording for Assay's attack**: dx writes a HAR of the methods and paths it recorded (never queries, headers or bodies) into its own temp folder for one run, so Assay knows the app's endpoints.
- `GET /api/assay`, `POST /api/assay/run`, `GET /api/assay/job` and `POST /api/assay/job/stop`, and a **Checks by Assay** group in the actions catalog (`assay.status`, `assay.run`, `assay.job`, `assay.job-stop`).

### Removed
- **Running tests and coverage** (`dx test`, `run_tests`, the test panel on the Projects page): use `dx assay test` (`--coverage` for coverage), `assay_check` with `test`, or the Tests card.
- **Visual diff**, with its speed and accessibility per commit (`dx visual`, `visual_diff`, the thumbnails and rings on the Git page, the **Visual diffs** setting and the `visualDiff` and `visualMobile` keys, `~/.dx/visual`): use `dx assay look` or the Pages card. Assay's `look` has no history of captures per commit.
- **The Languages check of the pages** (`translation_check`, `dx chaos languages` without a value, `/api/chaos/locale`): the Pages check reports cut-off, spilling and untranslated text. The live **Pseudo text** and **Right to left** switches stay (`dx chaos languages <project> pseudo|rtl|both|off`).
- **Attack my app** (`dx attack`, `security_check`): use `dx assay attack` or the Security card.
- **Gremlins** (`dx chaos gremlins`, `run_gremlins`): use `dx assay gremlins` or the Click everything card.
- **Behaviour diff** (`dx chaos diff`, `behaviour_diff`): use the Pages check over a range.
- **Try an upgrade** (`dx try`, `try_upgrade`, the Dependencies page flow): use `dx assay try --package react --version 19` or the Try an upgrade card. **Try it** on a package of the Dependencies page now opens that card with the package and its newest version filled in.

### Changed
- **`dx_verify`** runs Assay's tests when Assay is installed: in the project's own folder, with your uncommitted work, only the tests related to your changes. That needs `assay allow-run --here` run by a person in the folder once; until then the verdict shows the command. Without Assay it says where to get it. **`dx_status`** reads the last Assay test run.
- **The pull request's proof** reads Assay's runs (page checks, the security pass, click everything, an upgrade) and counts test runs through Assay. Records from before (`test`, `visual`, `gremlins`, `behaviour`, `attack`, `locale`, `upgrade`) are no longer read.
- **Run tests** on the Projects page and the Health row start Assay's test check and open its card. Home still lists a failed test run, now an Assay one.
- **The agent note** in `CLAUDE.local.md` and the hint a Claude Code session gets before a test command name `assay_check`. `dx runs` lists Assay's runs as `assay.test`, `assay.look`, `assay.attack`, `assay.gremlins` and `assay.try`.
- `npm test` runs the suite through plainkit's `temp-run`: everything the tests put in the temp folder goes into one folder for the run, removed at the end. Before, every run left hundreds of folders behind.
- The DevTools pipe, finding a browser, atomic writes, the home folder and stopping a process tree now come from **plainkit**, a small library with no dependencies that dx shares with Assay. It is `@haithamexe/plainkit` on npm (`^0.1.0`), so a release copies a version range, not a path. Nothing changes in how dx works. On Linux, dx now finds a browser through the PATH, snaps and vendor folders without calling `which`; an empty `DX_HOME` now counts as unset. The YAML reader for API specs (the API page's spec) comes from plainkit too, unchanged.

## 1.15.0 (2026-11-19)

A switch that keeps dx's alerts out of the operating system's notifications, a steadier sheet around the page, and tests that no longer depend on a loaded machine's clock.

### Changed

- **The gap around the sheet is padding on the desk, in the spacing scale.** `--sheet-gap` is now `var(--s4)` (`var(--s2)` on narrow screens) and is applied as padding on `body`, instead of as a margin on `.app`. The look is the same (16 px, 8 px on narrow screens), but the sheet no longer depends on a margin collapsing through its parent, so it stays centred whatever wraps it.
- **The dx app runs on Electron 45.4.1** (was 45.3.2); an app already installed is updated the next time dx opens.

### Added

- **A switch for the system's notifications**: **Settings** has **Also as a notification from the system, outside dx**, on as before. Off, every alert stays inside dx (the toast, the sound and Floppy's line) and dx never asks Windows, macOS or Linux for a notification: not for a `.env` that changed, was staged or was committed, not for an agent that is waiting or stuck, and not for the notice when dx is removed. A project's own "also from the system" choice on its Env & secrets page is kept under it (shown, and greyed out with a note, while the switch is off). `osNotifications` in the config, `settings.set` for AI agents, and carried by `dx state`.

### Fixed

- **A flaky start-up test**: whether a server that never says where it listens counts as ready is now a plain function (`readyWithoutAddress`) checked on a made-up clock, instead of a test that waited on real seconds and failed on loaded macOS and Windows machines. The dashboard's own behaviour is unchanged.
- **A flaky page test**: a browser that never answered while four started at once is tried once more on its own, since that says nothing about the page.

## 1.14.0 (2026-11-15)

Website projects are finished: they travel with `dx state`, show up on Home and in the project filters, find their API spec on the site, and are seen by the MCP tools. Short results now show on the button, and two flaky start-up tests are fixed.

### Added

- **Websites in `dx state`**: the export carries a website project's name, address and environment, its sites and their switches, and its tags and pins; the import plan lists them ("websites: …"), adds the ones that aren't here, and undo puts back exactly what it wrote. Mocks, rules and Chaos settings of a website come along because they are keyed by its `site:<host>` name.
- **Home and the filters know websites**: a website with problems in its recorded history, or whose last check failed, is on Home's list (from what dx already recorded: it makes no call of its own); All projects slices them by status, kind (**Website**, with its own hue), tag and pin like any other project.
- **Find the API spec from the site**: on a website project's API page and Overview, **Look on the site** asks the site's own address for the usual spec paths (`/openapi.json`, `/swagger.json`, `/api-docs`…), only when you press it. One request at a time, no redirects, at most 5 MB, only the project's own site; what it finds is checked like a pasted spec.
- **MCP tools see websites**: `list_projects` lists them, `dx_status` and `activity_log` take a website's name (`dx_status` says where its sites' last checks stand, its mocks, and the problems of the last hour), and `dx_do` already reaches its mocks, rules, sites and checks. Every tool that needs code (`search_code`, git, running, tests) refuses it with the reason and names the ones that work.
- **Real container check**: MongoDB queries in `dx db` ran against a real `mongo:7` container (find, count, distinct, aggregate, stats, show collections; the refused operators stay refused).

### Changed

- **A short result shows on the button**: "Saved", "Copied", "Stopped" and the like, from the older pages' buttons, now appear on the button itself for a moment instead of in a toast; messages that carry details stay toasts.
- **The README screenshots** show the Arcade look, taken from made-up demo projects.

### Fixed

- **A site address could reach this computer**: an IP-literal address (`http://127.0.0.1:…`, link-local, metadata, private ranges on a loopback-only check) skipped the name lookup that guards a site check. Addresses are now checked before and after the lookup, for adding a site and for every fetch.
- **A dev server on a slow machine counted as "quiet" too early**: its readiness was timed from when the preparing steps began, not from when the process started, so a slow install made a starting server look ready. Found as a flaky macOS test and reproduced on purpose.
- **"fetch failed" on an idle connection**: the dashboard's HTTP keep-alive was shorter than the clients' (Node's own fetch reuses a connection for longer), so a request could land on a connection the server had just closed. The keep-alive and header timeouts are longer now.
- **Raycast**: Open Project didn't compile after websites became a kind of project.

## 1.13.0 (2026-11-15)

A website can be a project: add its address from the project picker and the app follows it, without the pages that need code.

### Added

- **A website as a project**: **＋ Add a project…** at the end of the project picker (and **Add a website** on All projects) takes an address, with a name and environment if you like, and adds a project with no folder of code. The whole app follows it: its **Overview** (the address, mocks, activity in the last hour, its sites with their checks and last results, the API spec), **API** (docs, mocks, and rules), **Activity**, and **Stress test** (Chaos mode and the weak phone) all work; its mocks, rules and Chaos mode answer its API calls in the dx browser, and its history is kept under it. What needs the code on this computer isn't offered: **Git, Search, Secrets, Data, Tools, running it**, and the stress-test tools that run from code. Every server route that reads, runs or changes code refuses it with the reason ("… is a website, so this needs its code on this computer"). Several addresses (staging and production) can belong to one website project. `POST /api/projects/url/add|remove`, `projects.url-add`, `projects.url-remove`. Not carried by `dx state` yet.

## 1.12.0 (2026-11-15)

dx searches your code, treats a project's deployed sites like the app running here, shows the result of a button on the button, and has a new look: Arcade, in light and dark.

### Added

- **Home**: dx opens on one list of what needs you across every project, the most urgent first (errors in a running app, an agent waiting, a `.env` git would commit, commits no remote has, a failed test run), each with its one main action. Beside it: what's running now (with Recorded or Not recorded), a Get started card that ticks itself off and goes away, and "dx did this" with Undo where there is one. It keeps itself current. `GET /api/home`.
- **A project in four chunks**: the top of a project's Overview says, for Run, Code, Health and Activity, one thing each with one action, under a row of next steps ("Look at 2 errors", "Push 3 commits"). `GET /api/project/summary` and `GET /api/next`; the attention model is one pure piece of core (`attention.ts`) that Floppy and the MCP tools can read too.
- **Buttons say it themselves** (diegetic feedback, first on Home and the four chunks): a button that runs something shows a spinner, then "✓ Pushed" on itself, then goes back; a failure shakes it (a red pulse with reduced motion) and says why beside it, and screen readers hear the result. No toast.
- **Recent changes** (a tab of Summary, `GET /api/changes`, `POST /api/undo`): one list of what dx, an AI tool and you changed (.gitignore rules, Claude Code setup, settings, saved `.env` files, commits, merges and the other git actions, applied AI fixes, cleanups, pushes and releases), newest first, with a DX, AI or You tag, why, and **Undo** where there is one. A push, a release or a cleanup says plainly that it can't be undone. Undo reads what dx wrote itself and checks it again when pressed (the project must still be one of yours, a rule must still be there, a file must be what dx left); a `.env` you saved keeps its earlier version for a week (readable only by you). Home's "dx did this" reads the same list.
- **A new look, Arcade, in light and dark**: electric violet for actions, pink as dx's own voice ("dx wants to…", AI, Started by AI), a lime marker for the current page, on a deep indigo desk (a violet night in dark mode). Colour now says what a thing is: a project's kind (Next.js violet, Vite cyan, Node server blue, Python orange), its environment (local lime, staging orange, production pink and solid so it stands out), a service's role in the stack map (front end pink, back end violet, data cyan) and each branch's line in the commit graph. Every text pair measures 4.5:1 or better and control borders 3:1. Floppy is violet with a lime sparkle by default (`dx floppy --colour navy` keeps the old one); the dx app window, its stopped page and the desk behind it follow.
- **How much dx does on its own** (Settings): for each thing dx does without being asked, choose **Suggest** (it only says it could), **Ask** (it asks first, each time) or **Do** (it does it and lists it, with Undo where there is one). Four things today, all at Do as before: secret rules in a new project's `.gitignore`, pointing a new project's Claude Code at dx, fetching remotes, and saving the weekly summary. At Ask, dx raises the question on Home ("dx wants to…", Do it or Not now, which puts it off a day); at Suggest it's listed quietly under "dx could also". Whatever you choose, dx never runs Claude Code by itself, and never pushes, releases or deletes by itself. `GET`/`POST /api/autonomy`, `GET /api/proposals`, `POST /api/proposals/resolve`.
- **What dx will send, before it sends it**: Ask Claude to fix and Write message first show what the AI would get, a label and a size for each part (the error and its stack, `src/cart.ts, lines 20 to 80`, your uncommitted changes, 34 lines…), where it goes, and what is never sent (`.env` files, keys, lock files), with Send or Cancel. "Don't show this again" is a preference of this computer. Nothing is sent to preview it.
- **AI activity today** (Recent changes): every use of an AI by a dx button (a fix, a commit message, the Tools chat, mock data) with the project, what parts were sent (labels and sizes, never the text) and what came of it (answered, applied, dismissed, failed). It is also the record that dx sends nothing by itself.
- **What an AI tool changes through dx is tagged AI** in Recent changes (it was "You"): the AI tools' dx server says so in a header (`X-DX-Actor`, a label, never a permission).
- **For AI agents**: `settings.autonomy`, `settings.proposals`, `lookback.ai-uses`, `git.suggest-preview` and `git.fix-preview` are in the action catalog; changing what dx does on its own (`settings.autonomy-set`) and answering a question for the person (`settings.proposal-resolve`) are risky, so an agent can't widen its own freedom.
- **Slice the projects** (All projects): choose by status (running, needs you, unsaved work, behind its remote), kind (Next.js, Vite, Node server, Python…) and tag, with how many projects each choice gives, counted with the others applied, so a choice that would show nothing says 0. Within one facet it's "or", across facets "and". Give a project tags (comma separated, up to 8) and pin it to the top; **Save as a view** keeps a filter under a name, and Needs me, Running, Unsaved work and Pinned are there from the start. The filter lives in the page's address (`#/projects?status=running&tag=client`), so a slice can be bookmarked and shared, with **Copy link**. `GET /api/facets`; tags, pins and views are in `~/.dx/projectmeta.json`.
- **Stack map** (a tab of Projects, for a project that runs as a stack): the services as boxes, coloured by state (running, starting, errors, failed, not running), with their port and what they're doing, and lines for who calls whom with how many requests the callee answered per minute over the last five. Click a service for its last lines, who calls it, why it failed, and Run or Restart; the selected service is in the address too. Lines are the ones written in `.devrc.json`, else worked out from the roles and drawn dashed (front ends call back ends, not workers; back ends reach the data). `GET /api/graph`.
- **For AI agents**: `projects.facets`, `projects.tag`, `projects.pin`, `projects.view-save`, `projects.view-remove` and `run.graph` are in the action catalog.
- **Live**: dx tells the page what changed instead of waiting to be asked (`GET /api/events`, server-sent events). A dev server starting, becoming ready or failing, and every entry in Recent changes, reach Home, a project's Run card and the sidebar at once; the polls stay as a slower safety net. A small "Live" word at the foot of the sidebar says whether it's connected ("Reconnecting…" when not; the window pauses it after 30 seconds hidden and catches up when shown). When dx itself stops, the banner says what time the page's content is from and the page is dimmed.
- **Every failure has one shape**: a stable `code`, the words, and up to two ways out (`problem` beside the old `error` text in every error answer). A dev server that fails now says why on its Run card, with the fix on the card: a port in use names the port and who has it ("Use another port" starts it on a free one, "Show that process" goes to Ports), Docker not running, a missing package or command, a step that failed. While it starts, the card says what it is doing ("Installing packages", "Starting next dev"). A project's summary also lists parts that couldn't be read instead of failing as a whole.
- **Type the name for what's public or permanent**: a public release, a force push and removing dx keep their button off until you type the tag, the branch or `dx`. A draft release stays a plain confirm.
- **Mock this app, in one press**: a project's Run card and the API page show one control for mocks instead of five steps. **Mock this app** makes mocks from what the app called in the last three hours (else from its API spec) and turns mock mode on; with nothing to make them from it says so and waits for the app's first calls (**Use the app at …**), turning mocks on by itself when they arrive. Once there are mocks the control is **N mocks ready · Turn on**, and while on, **Mocked · N endpoints answered by dx · Turn off · Open mocked app** (where dx answers at the app's `.localhost` name rather than its usual address). The API page keeps the mock server, the cache, strict mode and purge under **More** (`POST /api/mocks/quick`, `api.mock-quick`; a project's summary carries `mocks`).
- **A project's deployed sites** (a **Sites** card on its Overview, `GET /api/project/sites`, `POST /api/project/sites/add|remove|check`): give a project the address of a site (`https://staging.shop-website.dev`) and dx does for it what it does for a local app. **Check** looks at the address (status, redirects, https, security headers, cookie flags, server version, which deployment answered), **Page check** loads it in a headless browser and lists errors, failed requests and warnings, **Speed and accessibility** measures it. dx goes only to a site added to that project, only to its address or a path on it, and stops at any redirect to another host.
- **Mocks, rules and Chaos mode on a site**: while you use a project's site in the dx browser, its API calls (`fetch` and XHR to the project's own sites) are answered by the project's mocks, slowed, failed or given other request headers by its rules, and broken by its Chaos mode, the same decisions the proxy makes for a local app (a mocked call is never broken). Calls to other services, page loads, scripts and styles are never touched. Changing an answer, holding a call in Intercept and Chaos's bad data and out-of-order answers aren't available on a site. The history marks the calls **mocked** or with the rule that changed them. Mocks can be made from the calls the dx browser recorded, so **Mock this app** on a project that only has a site says to open it there.
- **For AI agents**: `api.sites`, `api.site-add`, `api.site-remove` and `api.site-check` are in the action catalog; adding, removing and checking a site are risky (`dx_do_risky`), since a check goes to the internet.
- **Search** (a page, `Ctrl Shift F`, `dx search`, `search_code`, `GET /api/search`): find a file by name (fuzzy: `cartserv` finds `CartService.ts`; several words must all be in the path) or a word, phrase or regular expression inside the files, in a project or in all of them. Results are ranked (a definition, a file that is named like it, source over tests and documents), grouped by file with the lines around each match and where in the line it is, with facets by kind and folder that count with the other choice applied, Aa / whole word / regular-expression switches (smart case by default), a preview of the selected match with a little syntax tint, and the arrows and Enter to move and open it in your editor. It reads only what git lists for the project, skips build folders, binaries and lock files, and never reads inside `.env` files, keys or certificates (they can be found by name). The search is in the address, so a result can be shared.
- **Per-site switch for mocks, rules and Chaos**: each site of a project says whether the project's mocks, rules and Chaos mode answer its API calls in the dx browser. Every environment but production starts on; production starts off until you turn it on (`POST /api/project/sites/update`, `api.site-update`). Adding a site again keeps the choice.
- **A site's last checks** (the Sites card): what the last status check, page check and speed check found, and how each compares with the one before ("largest paint 1.4 s, +300 ms, worse"), kept as numbers only (`~/.dx/sitechecks.json`, a dozen per kind). **Page on a weak phone** loads the page as a cheap phone on a slow connection.
- **Sites, tags, pins and saved views come along to another computer** (`dx state`, Settings): a site's address and switch, a project's tags and pin, and the saved views of the projects list (a view of the same name replaces; undo takes them back).
- **Package caches** (Cleanup): npm, pnpm, Yarn, Bun, pip and Go caches with their sizes; **Clean** runs the tool's own command (`npm cache clean --force`, `pnpm store prune`, `go clean -cache`…) after asking, and says what it freed. `machine.caches`, `machine.cache-clean`.
- **MongoDB in `dx db`**: read queries in the shell's own words (`show collections`, `db.orders.find({status: "paid"}).sort({total: -1}).limit(20)`, `.countDocuments`, `.distinct`, `.aggregate`), read into parts and rebuilt as a script from JSON only, so nothing that writes or runs code (`$where`, `$function`, `$out`, `$merge`, any other method) can pass. Not yet tried against a real MongoDB container.
- **Restart one service** of a running stack (a button on the stack map, `run.restart-service`): its process, or its container, starts again while the others keep running. A selected database shows how many statements it logged and the slowest, when Queries per request is on.
- **Answer a Home question from the keyboard**: focus a question, **Y** does it, **A** does it and always does it from now on (a level you can change in Settings and undo in Recent changes), **N** puts it off a day, the arrows move between questions.
- **For AI agents**: `search_code` (MCP), `projects.search`, `projects.search-preview`, `api.site-update`, `machine.caches`, `machine.cache-clean` and `run.restart-service` are in the action catalog; cleaning a cache, restarting a service and changing a site's switch are risky (`dx_do_risky`).
- **Every dx action has a risk tier** (`none`, `reversible`, `asks`, `name`) in `dx_actions`, agreeing with `risky`; the Recent changes page explains them under "How careful dx is".

### Fixed

- **Mocks, rules and Chaos on a site missed a site's calls on a second visit** (found by trying it on a deployed site): a site with a service worker (a PWA) answers its page's calls itself, so the browser never held them for dx. In a tab on a recorded site, dx now bypasses the site's service worker while it decides calls; other tabs keep theirs.
- **The headless dx browser opened a phone-sized window** (800 by 600), so a responsive site could show its mobile page; it now opens at 1280 by 900.

### Changed

- **A button that runs something says what happened on itself** across the older pages too (`busy()`): it shows a check for a moment when it worked; when it didn't, it shakes and says why beside it, with the ways out, instead of a toast. "Open in editor" buttons no longer toast. Other success messages that carry details (counts, names) are still toasts, listed in `docs/design.md` as the standing sweep.
- **Ports, Machine, Secrets, the Code page's unsaved work and Settings' checks** listen to what dx says changed (a dev server starting, a change listed) and look again at once; their polls are the safety net.
- **The Activity page's mock panel uses the same control** as the Run card and the API page.
- **Settings says "Saved · Undo" on the page itself**, at the top of the form for a few seconds, instead of in a toast; a failed save shakes the form and says why there.
- **Run and Stop answer at once** on a project's Run card: it flips to Starting… or Not running as you click, and goes back with a shake if it didn't work.
- **Apps open at their own address**, not a `.localhost` name: Open in browser, the address link, `dx go` and `dx up`, Floppy and the Git page's link all use the app's own `localhost:<port>` (where dx answers there, that is the usual port its docs and builds expect, with its own Host and Origin). Headless page checks and replays use it too wherever dx records there. Where dx can't answer at the app's own address, its `.localhost` name is still the one that records, mocks and breaks calls, and is offered as **Open recorded** (the app then sees that address); Chaos and the phone link use it.
- **More apps are answered at their own address** (`localhost:3000`, not a `.localhost` name): a dev script that names its own port (`next dev -p 3208`, `vite --port 3198`, `PORT=3016 react-scripts start`), runs as `node node_modules/next/dist/bin/next dev`, has a `pre` script, or starts with one-shot steps (`prisma generate && next dev`) is now moved to a free port behind dx, as the simple ones were. On 22 real projects, 12 are covered instead of 9. react-scripts' usual port (3000) is known too.
- **Says why an app isn't recorded**: a running app that dx can't answer for at its own address (a plain `node server.js`, several servers at once, its port already taken) shows "Not recorded" on its card with the reason, instead of its mocks, rules and history silently not applying.

## 1.11.0 (2026-11-15)

dx shows less and does more by itself: a shorter sidebar and short pages, pages that stay current, settings that save themselves, a README that fits on a screen, and Claude Code sessions that run and test through dx. Update with `npm install -g dx-devkit@latest`.

### Added

- **Run as**: beside Run, the other ways to run a project: a production build then its own server (`next start`, `vite preview`, a `serve` script, with `NODE_ENV=production` and `.env.production`), its per-environment scripts (`start:staging`, with `build:staging` first), modes it names in `.devrc.json` (`"modes"`), and the dev server with any `.env.<name>` file laid over `.env`. The card says how it runs, and Restart and Run again run it the same way. `dx go --modes`, `--mode` and `--env`, and `mode`/`env` on the `start_dev_server` MCP tool and the `run.start` action do the same. Values are never shown or logged.
- **Run finds more projects' command**: a `dev`/`run`/`start`/`serve` target in a Makefile, justfile, Taskfile or `deno.json`, and Rails, Laravel, Phoenix, Flask, FastAPI and .NET projects' own commands, so those projects get a Run button.
- **Projects that run in Docker**: a project with only a `docker-compose.yml` (its app built from its own Dockerfile, or an image) gets Run, which starts every service `docker compose up` would, databases first. Compose files indented with four spaces are read too.
- **Floppy on macOS and Linux**: the same Floppy, moods, balloon, line and menu, in a transparent window of the Electron the dx app uses, with no Dock or taskbar button; it starts at sign-in through a LaunchAgent or an autostart entry, and comes with the dx app as on Windows.
- **Remove dx**: a button at the bottom of Settings, and `dx uninstall`, take dx off the computer in one go, whatever kind and version is there: the npm package or a linked build's link (the repository stays), the `dx` and `dx-mcp` commands, the dx app with every Electron version, Floppy, the Start menu and sign-in shortcuts, dx in AI tools, and everything still running from dx, which is what made `npm uninstall -g dx-devkit` fail with EPERM on Windows. What dx keeps in `~/.dx` stays unless you ask for it to go too.

### Changed

- **macOS and Linux: Run, terminals and the editor work when dx is opened from the Dock, a launcher or at sign-in.** Programs started that way get the system's bare PATH, so the dashboard behind the app (and the MCP server an AI app starts) couldn't find `npm`, `node` from nvm or Homebrew, `docker` or `code`. dx now takes your login shell's PATH once (only PATH), and adds the usual install folders that exist.
- **macOS: Open in Terminal** goes through a `.command` file Terminal opens by itself, instead of AppleScript, which needed an Automation permission and failed without a word; a terminal that refuses now moves on to the next one.
- **Claude Code sessions use dx by default** (`dx claude`): the MCP server now tells every client when to prefer dx's tools; `dx claude [project|--all]` writes a note into `CLAUDE.local.md`, allows the dx tools that read or run the project's tests and dev server without a prompt (commits, deletes and `.env` values still ask), and adds a hook that nudges Claude to use `run_tests` or `start_dev_server` when it is about to run `npm test`, `vitest`, `npm run dev` and the like in a shell (it never blocks or approves anything, and costs about 80 ms on other commands). The files are listed in `.git/info/exclude`, so nothing shows as changed; `--undo` takes out only what dx added, and a project dx first sees later gets it by itself. A project's More menu has the same.
- **Two new MCP tools**: `dx_status` (server, errors, last tests and unsaved work in one call) and `dx_verify` (waits for the rebuild, runs the tests related to the change, loads a page: one short verdict with only what failed). The server has 51 tools.
- **A shorter sidebar** (phase 3): Projects, Git, Requests, Stress test, Computer, Summary and Settings. Projects opens the chosen project's overview, with the list of all projects as its other tab; Requests holds API and Activity as tabs; Stress test shows while the project's server runs; Tools, Data, Secrets (with a count of real `.env` problems) and Agents appear only when they have something to show, and every page stays reachable from Jump to… (Ctrl+K, which also finds the old names) and by link. Names are plainer (Git for Code, Computer for This computer, Summary for Look back, Secrets for Env & secrets, and on the tabs: API docs, Resend a request, Change requests, Pause requests, Click everything, Another date, Slow phone, Long text, Compare versions, Unused code). The route ids are unchanged, so links and bookmarks keep working.
- **A short README**: the front page is the pitch, install and a map; the rest moved to `docs/features.md`, `docs/cli.md`, `docs/ai-tools.md`, `docs/install.md`, `docs/files.md`, `docs/development.md` and `docs/releasing.md`.
- **dx does more by itself** (phase 2 of making it less manual): pages stay current without Refresh or Check again buttons (Overview and All projects, Ports, Machine, Env & secrets and Settings' checks look again on their own while the window is visible; the Dependencies audit starts when you open the page and again when its last result is over six hours old); Settings saves a change a moment after you make it and the toast has Undo; every few minutes dx runs `git fetch --prune` (fetch only: never a merge, pull or push, never a prompt) in projects you're working in, so "behind" is true; a project dx sees for the first time with a `.env` git would pick up gets the missing secret rules in its `.gitignore`, and says so (projects dx already knew are never touched); an editor that isn't on this computer is swapped for one that is, and a projects folder is added when none was found; applying an AI fix and creating a release add a journal line; and the last seven days' summary is saved to `~/.dx/summaries` once a week from Monday, without GitHub. All of it is recorded in `dx runs` and quiet under a test's `DX_HOME`.
- **The dx app runs on Electron 45.3.2** (was 45.2.3); an app already installed is updated the next time dx opens.
- **Much less text and fewer things at once** (a review of every page found Overview of a real project at 11 screens, Summary at 8, Machine at 6): page subtitles are a few words (the longest were 40), long explanations are tooltips or gone, empty states are a title, and a row of zeros or "everything is backed up" isn't drawn at all. Overview shows the project, one line for its API spec and a closed "About this project" (read only when you open it; its parts fold too, lists show 5 rows with "Show all N"); Summary lists the same way, with Save to file and the GitHub and everyone's-commits switches in a More menu; Machine opens on the tools that need an update, the projects that don't match (install advice said once, not once per project) and four closed sections with a one-line summary each; Settings opens on the checks, with AI tools, Preferences, moving to another computer, recent runs and Remove dx closed behind them; in Preferences the editor, terminal, GitHub user, scan depth, history and visual-diff options sit under a closed Advanced, and the two alert switches became one. The terminal picker is no longer on Overview and All projects.
- **Jump to anything**: Ctrl+K (⌘K on a Mac) or `/` opens a list to jump to a page, switch project or run one; `?` shows the keyboard shortcuts. There's a "Jump to…" button at the top of the sidebar.
- **Easier on the eyes and hands**: All projects rows keep Run as the one labelled button (editor and terminal are icons now, with names for screen readers); the "not backed up" banner has a chevron and each row a Review link to that project's Code page; Settings opens on what needs attention (the checks that passed fold away) with Copy on each fix command, and is called Settings everywhere; the Agents tiles fit on one row, and Working, Waiting and Stuck filter the graph.
- **Code page**: Staged, Commit and the Shelf stay in view while you stage from the bottom of a long list; a file's discard button shows when you point at its card; a failed load shows the error, not a board that says "Changes 0".
- **A file's diff beside the list**: on a wide screen, opening a file on the Code page shows its diff in a panel beside the board that stays in view, instead of far below it; a long list of changes (over 30 files) is folded by top folder, each with a Stage button, and a folder with a conflict or the open file stays open.
- **Wider pages where it helps**: Code and Activity use more of a large screen; the narrow-screen nav shows its labels from 641 px and, like wide tables and the Agents graph, has a soft edge where it scrolls (those boxes can also be scrolled with the keyboard).
- **A stack's services on its row**: while it starts, a chip per service shows starting, running or failed.
- **Activity with the history off** says so, with a button that turns it on, instead of "Nothing recorded yet".
- **Livelier**: toasts slide in, stay while the pointer is on them, and can carry a button (a commit offers Push); loading sections show grey bars where the content will be; Floppy in the sidebar bobs while something starts, shakes when a running app has an error and glows while apps run; buttons press down and fade between states.
- **Keyboard and screen readers**: the skip link no longer sends you to All projects; the narrow-screen nav links have names, and the current page is scrolled into view; More menus close with Esc (focus returns to their button), move with the arrow keys and close when you tab out; the Agents graph keeps focus when it redraws; error toasts are announced at once.
- **Contrast and touch**: the edges of buttons, fields and selects are 3:1 against their background (they were 1.4 to 1.8); two light-theme badges read better; on touch screens buttons, fields, selects and checkboxes are 44 px; nothing pulses under reduced motion.
- **The dashboard no longer freezes while it works things out** (it also proxies your dev servers, so a freeze stalled them too). Measured on 22 projects: the Env & secrets list held everything up for 3.5 s and now runs a few projects at a time without holding anything up; a project's Env page (about 200 ms), its Overview tour (about 280 ms) and the Settings health check (about 0.7 s of it) no longer hold it up either.
- **Faster**: the Summary with GitHub takes about 1.3 s instead of 1.9 s (the GitHub search runs while the commits are read), the Settings health check about 1.4 s instead of 1.9 s, and the Activity page's 3-second poll reads the end of the day's file instead of all of it (4 ms instead of 135 ms for a 35 MB day).
- **Faster and quieter dashboard**: the project scan is kept for a few seconds instead of walking the projects folders on almost every request (a new project is still found at once, a changed one is read again); a hidden or minimised window polls nothing, so the app left open all day stops using the computer and the background dashboard can idle out again; the page's scripts and styles are compressed and revalidated with an ETag instead of re-sent whole each time.
- **A page that fails shows why**: one page's error appears as that page's error with Try again, not a blank area; a banner says when dx has stopped (with Start dx in the app) or was restarted (with Reload) instead of each poll failing quietly.
- **Safer saves**: dx's own state files (config, the dashboard's address, prepare memory, certificates' names, Floppy's files, the machine cache) are written whole through a temporary file and a rename, and the run log is trimmed without truncating a file that an AI tool's server is appending to.
- **Dialogs and toasts**: a second question asked while one is open waits its turn (before it replaced the first, whose answer never came); the dialog is named for screen readers; errors are announced at once.
- **MCP**: the twelve longest tool descriptions are about half as long (the detail is in the parameters), and a long answer says how to narrow it. A test keeps descriptions short and the tool list in a fixed order.
- **A route in two route tables is an error**, named, instead of the first one silently winning.
- **Tests**: every page of the dashboard is opened in a real browser and fails on a script error; every script must parse.

## 1.10.0 (2026-11-10)

dx tells you when an AI agent is waiting for you, shows where agents spend their effort, and puts agents in your pull request's proof; moving to a new computer gets `dx machine export` and clone-on-import; `dx doctor` checks your developer setup and `dx test` measures coverage. Update with `npm install -g dx-devkit@latest`.

### Added

- **Tell me when an agent is waiting for me**: a Claude Code session that finished its turn (or asked you a question) and has waited 90 seconds warns you with a toast and a sound, a system notification, and a line beside Floppy ("shop-website: agent waiting 4 min") until you answer. An agent stuck on one tool call for 10 minutes warns too. On by default; off in Settings, or per project (and its system notifications alone).
- **Where agents spend their effort**: on the Agents page, how long each session and subagent has run, a bar chart of tool calls over the last hour (calls through dx in the accent), a list of how long each subagent ran, and a stuck flag. Metadata only.
- **Agent runs in the proof for the pull request**: "Built with AI" says how many agent sessions and subagents worked on the branch, their models, the calls they made through dx and how many times the tests were run.
- **Offer to clone on import**: a project in your dx state file that isn't on this computer shows **Clone it here** (and `dx state import <file> --yes --clone`). It clones from the project's repository address and installs nothing.
- **`dx machine export` and `dx machine restore`**: what this computer has for development (tools and versions, global npm packages, git settings, editor extensions, SSH key names; no secrets) in one file, and what another computer still needs to match it, as commands to run yourself or a script (`--script`). Also on the Machine page and for AI agents (`machine.export`, `machine.restore-plan`).
- **Developer setup checks in `dx doctor`**: git's name and email, line endings, long paths on Windows, the GitHub CLI signed in, an SSH key for ssh remotes, PATH folders that don't exist or two Nodes, the Linux file-watch limit and projects on the Windows drive under WSL, each with the command that fixes it.
- **Coverage in `dx test`**: `dx test --coverage` (also the `coverage` option of `run_tests` and a menu item on the Projects page) measures how much of the code the tests run: vitest with a coverage provider, jest, node:test, pytest-cov and go, as percentages with the least covered files first.

## 1.9.0 (2026-11-09)

Several APIs per project, an Agents page that shows what your AI agents are doing, and dx's MCP server with resources and prompts, so Claude can develop dx too. Update with `npm install -g dx-devkit@latest`.

### Added

- **Several API specs per project**: add as many as the project has (**Add another API** on the API page, or `dx mock spec <project> <file> --name payments`). Each API has a name; its endpoints and its mocks know which API they're from, so the same path in two APIs keeps both, and **Make mocks**, purging and removing work per API. Say which stack service each API is (`--service`) or where it's served (`--mount /payments`) and calls and mocks go to the right one; when two APIs can't be told apart, dx names the endpoints they share. Overview, Activity (an API badge on each call), the tour, `api_map` for AI agents and the state export all list every API. A project's single spec from before is read as one API.
- **Agents page**: every AI agent working on this computer as a node graph. Each Claude Code session is a node, its subagents (and theirs) hang off it, and a line pulses while one works. Status (working, waiting for you, idle, done, stopped), model, effort, project, the tool each runs now, and a detail panel with branch, permission mode, tools used and calls through dx. Read from Claude Code's session files, metadata only: never messages, prompts, tool inputs or results (it does show titles, a subagent's one-line task description and its folder). `GET /api/agents`, `agents.list` for AI agents, and the `dx://agents` resource.
- **dx's MCP server like other MCP servers**: resources (`dx://projects`, `dx://actions`, `dx://agents`, `dx://project/<name>`), prompts (`fix_errors`, `ship_check`, `understand_project`, `break_it`, `whats_running`, with the project name completed as you type) and structured results from `dx_do` and `dx_do_risky`.
- **Develop dx through your AI agent**: `dev.info`, `dev.files`, `dev.read`, `dev.build`, `dev.test`, `dev.job`, and, as risky ones that ask first, `dev.write` and `dev.restart`. Only dx's own repository when it's one of your projects; fixed commands; files inside it only, never git, `node_modules`, builds or `.env` files.

## 1.8.0 (2026-11-08)

Your AI agent can use all of dx, asking you before anything risky; and two projects on the same usual port each get their own. Update with `npm install -g dx-devkit@latest`.

### Added

- **Your AI agent can use all of dx**, every dashboard page, through dx's MCP server: `dx_actions` lists what dx can do (grouped like the sidebar, with each action's inputs), `dx_do` does the ones that aren't risky, and `dx_do_risky` the risky ones, so your AI tool asks you before each: pushing and releases, deleting, `.env` values, the database, stopping things, commits, merges and rebases, mock mode and chaos, saving tools, rules and mocks, and dx's settings. Same API and checks as the dashboard; every call shows in its AI panel.

### Fixed

- **Two projects with the same usual port** (two Next.js or Express apps on 3000, say) started close together both got that port in dx, so both `name.localhost` addresses opened the first project. A port one dev server has, or is about to have, is never another's: the second is given a free port (`PORT`), and the address it prints still wins.

## 1.7.4 (2026-11-08)

The Tools chat is like talking to Claude Code yourself, and the other AI buttons no longer stop at "Reached max turns". Update with `npm install -g dx-devkit@latest`.

### Fixed

- **"Reached max turns (1)"** from Claude Code in the Tools chat, often after editing a tool. The Tools chat is now like talking to Claude Code (or Codex) yourself: no turn or time limit, its own tools and your MCP servers, in the project's folder, so it can read your code to understand the API. Its own permission rules still apply, so with nobody there to approve, it changes nothing. Write message, Ask Claude to fix and AI mock data, which only need text, run Claude Code without its tools or MCP servers, in an empty folder, so they answer in one turn.

## 1.7.3 (2026-11-08)

Updating dx takes effect the next time you open it. Update with `npm install -g dx-devkit@latest`.

### Changed

- **Updating dx takes effect at once**: a dashboard left running in the background by the older version is replaced by the new one the next time you open dx (`dx ui`, the app, or an AI tool using dx), and the dev servers it ran are started again. Before, it kept serving the old version until it stopped by itself.

## 1.7.2 (2026-11-08)

Claude Code and Codex installed with npm on Windows work again from dx. Update with `npm install -g dx-devkit@latest`.

### Fixed

- **Claude Code and Codex installed with npm on Windows** start again from the Tools chat, Write message, Ask Claude to fix and AI mock data: dx picked npm's extensionless script (`npm\claude`, for Git Bash) over `claude.cmd`, and Windows can't start it (`spawn … ENOENT`).

## 1.7.1 (2026-11-08)

The tool chat takes text of any length. Update with `npm install -g dx-devkit@latest`.

### Changed

- **The tool chat takes long messages**: the 4000-character limit on what you type, and on earlier turns sent back to the agent, is gone; paste a long text or a big JSON sample whole, with no limit on its length.

## 1.7.0 (2026-11-08)

Each project can have tools of its own, made in a chat and run without AI; dx warns you when a .env file changes or heads for git; and your whole setup moves to another computer in one file. Update with `npm install -g dx-devkit@latest`.

### Added

- **Your own tools**, on each project's new **Tools** page: describe a helper in a chat with Claude Code or Codex (the model and the effort are yours to pick) and it's made from dx's building blocks, then run by dx the same way every time, with no AI. Views of an API's answers or the recorded calls (table, cards, bars, number, tree, with highlights), pinned to Overview if you like; watches that speak up with a toast, a sound and Floppy's line; operations that send requests in order with inputs and carried values; changes to your app's API answers and to its own pages (a panel, a section, a table column, a highlight, something hidden) while it's used through dx; and columns in Activity's API list. Each can be previewed, edited, turned off and deleted; **Export** and **Import** carry a project's tools in one file. `dx tools` lists, exports and imports them.
- **Alerts when a .env file changes**, is staged or is committed: a warning toast with a sound in dx and a notification from the system, on by default. Settings turns them off everywhere; a project's Env & secrets page turns off its alerts, or only the system's notifications.
- **Your dx on another computer**: **Export everything** in Settings (or `dx state export`) puts your settings, journal, saved summaries, templates and every project's tools, mocks, rules, API spec, chaos settings, data scenes, note and alert choices into one file; **Import…** on the other computer (or `dx state import`) shows what would change and where each project goes (found by its repository or folder name), then brings it in. Every file is backed up first, and **Undo** (`dx state undo`) puts it all back. Commits, the activity history, snapshots, sign-ins and `.env` files stay where they are.

### Fixed

- Activity's API list lays itself out by its own width, so it no longer squeezes the endpoint to one letter beside the projects column in a narrow window.

## 1.6.0 (2026-11-06)

The dashboard is arranged by what you came to do: pick a project, and its pages follow. Also new: releases on the Code page, an API spec found for every project, and a line beside Floppy that says what's happening. Update with `npm install -g dx-devkit@latest`.

### Added

- **Releases** on the Code page: **New release** suggests the next version from the last tag and notes from the commits since, then tags, pushes the tag and creates the GitHub release through the GitHub CLI, only on the button and after saying what it will do (Draft and Pre-release too). **Only tag it** makes the tag alone. Tags are listed, made, pushed and deleted there, where before they could only be made by dragging a commit.
- **An API spec on every project, with nothing to set up**: dx finds an OpenAPI or Swagger file in the project, or the running app's usual spec address, and keeps it with the project; you can still give it one on the API page, and removing it is remembered. Overview shows it, Activity's APIs view names each call by its endpoint and marks calls it doesn't have, the tour lists it, and mocks, Break it's unused routes and the AI agents' `api_map` use it.
- **A line beside Floppy** says what's going on and in which project, always, so you don't have to read its face: `todo-app running`, `shop-website: Install packages…`, `todo-app: error in cart.ts:42`, `AI: Checked /health on api-gateway: 200`, with a coloured dot. Errors you've already looked at stay counted (`todo-app running · 1 error`). Hover it for the balloon, click it to open dx.
- **Run Floppy** in the dashboard: a button beside the Floppy at the bottom of the sidebar, shown on Windows while Floppy isn't on the desktop. It does what `dx floppy` does, so it also brings back a Floppy you'd sent away.

### Changed

- **The dashboard is arranged by what you came to do.** Pick a project at the top of the sidebar, and every page under it is about that project: **Overview** (run it, its output and errors, its API spec and its tour), **Code**, **API**, **Activity**, **Data**, **Break it** and **Env & secrets**. Before, six pages each had their own project picker and their own memory. Under **Everything**: **All projects** (with New project), **This computer** (Machine, Ports, Cleanup and Dependencies as tabs) and **Look back** (Summary and Journal). **Settings** is at the foot, and the theme moved there. Old links still work.
- **Code** (the Git page) is four tabs, each with one main action, under a branch bar with Fetch, Pull, Push and Undo: **Save** (the commit board and the shelf), **Share** (branches, merge and rebase, proof for the pull request), **Release** and **History** (the graph, Run any commit, and the undo history). Every commit action has a button as well as a drop target, and a merge that stops on conflicts opens Save.

## 1.5.0 (2026-11-06)

dx is an app now: `dx ui` opens it in a window of its own that starts with you, with Floppy on the taskbar and a new teal look. Also new since 1.4.0: the Git page, the Machine page, Chaos, Run any commit, the dx browser for deployed sites, Ask Claude to fix, the AI lane and Your year. Update with `npm install -g dx-devkit@latest`.

### Added

- **Floppy** (`dx floppy`): a pixel-art floppy disk that sits on your Windows taskbar and shows what dx is doing: a project starting (a progress bar on its label), a server coming up (a hop), an error (red eyes and a balloon with the file and line, until you look), an AI agent at work, asleep after 30 quiet minutes. Click it to open the dx app; drag it along the taskbar; right-click for Quiet for an hour, Start with Windows and Quit. It starts with Windows from the first run (a shortcut in your Startup folder, removed with `--no-startup`), hides while something is full screen, and doesn't keep a background dashboard running. Nothing to install: Windows PowerShell and WPF.
- **The dx app**: `dx ui` opens dx in a window of its own, with Floppy as its icon, a Start menu entry you can pin, and no browser around it; the dashboard runs behind it in the background, so the terminal is free. It opens on the taskbar or Dock when you sign in (a Startup shortcut on Windows, a LaunchAgent on macOS, an autostart entry on Linux; set the first time, `dx ui --no-startup` turns it off). The window is Electron, one pinned version installed into `~/.dx/app` the first time (a 100 MB download), so the npm package stays small; until then, or if it can't download, an Edge app window. Only the dashboard's own address loads in it, links open in your browser, and the page has no Node and no permission but the clipboard. When the dashboard stops, the window says so, with **Start dx**. On Windows it runs as `dx.exe`, with dx's name and Floppy's icon (written in by rcedit, installed with Electron), on macOS as `dx.app`, and on Linux through a launcher entry named dx, so nothing says Electron. Electron updates come with dx: a newer pinned one installs next to the running app, which switches the next time it opens; a release checks the pin is Electron's newest (`scripts/check-electron.mjs`). Floppy comes with it, unless you sent Floppy away. The page scrolls inside the window and the sidebar stays put. `dx ui --browser` opens your browser this once; `dx ui --remove-app` removes the app. Floppy's click opens it too. `dx doctor` reports it.
- **Languages** on the Chaos page: **Pseudo text** makes every text on the app's pages longer and accented, as German or Finnish run ("[Šàṽé ~~~~]"), and **Right to left** flips them, in your own browser through dx. **Check the pages** loads each page as it is, with pseudo text and right to left in a headless browser, and reports text that's cut off or spills out of its box (outlined in a picture) and text that isn't in the project's translation files (JSON, YAML, .po; placeholders and ICU plurals understood), with its file and line. Text from the app's own API answers is left out. `dx chaos languages`, and the `translation_check` MCP tool.
- **Tour**: a new page (and `dx tour`) with a map of a project for someone new to it: what it is and what it's built with, how to run it, its pages with the API calls each makes (from the history) and the file that answers each call, its database tables, the settings it needs (names only), its folders and where the work happens. **Copy as Markdown**. The `project_tour` MCP tool.
- **Proof for the pull request** on the Git page (and `dx proof`): the "how was this tested" section, from what dx saw on the branch: the last test run, the pages tried, errors and which still came after the last commit, visual, speed and accessibility changes, and dx's other checks. Copy it, or **Add to the pull request** through the GitHub CLI (dx's own section, replaced on later runs). The `pr_proof` MCP tool.
- **Try an upgrade**: **Try it** next to each outdated package on the Dependencies page (and `dx try <project> <package>@<version>`) upgrades it in a throwaway copy of the working copy, runs the type check, build and tests before and after, and compares the copy's pages with your running app: looks, calls, errors, speed and accessibility. Your own folder and node_modules aren't touched. The `try_upgrade` MCP tool.
- **Queries per request** on the Data page (and `dx queries`): the compose Postgres or MySQL's own statement log switched on, and each statement matched to the request it ran in: N+1 (the same query 10+ times), slow queries (200 ms+) and busy requests (50+). Values are taken out of every statement; switching it off puts the setting back. The `db_queries` MCP tool.
- **Realistic data**: the Data page and `dx data` read a project's Prisma schema (or CREATE TABLE in its SQL migrations) and make believable, connected rows (users with orders, orders with items) with the edge cases that break apps: an empty one, a 200-character name, emoji, missing optional values, a deleted user who still has orders. Recipes (Typical, Big customer, First-time user, Empty), seeded; named scenes to switch between in seconds; **Save the data that's there**. Before a scene goes in, the current data is saved as a backup scene. Only a database on this computer, through the project's own Prisma client or its docker-compose Postgres/MySQL. The `realistic_data` MCP tool.
- **Attack my app**: Security on the Chaos page and `dx attack` try the requests and pages in the history against the project's own dev server: unescaped script (reflected and stored, confirmed in a headless browser), calls that answer without signing in, another record's id, CSRF, CORS, cookie flags, security headers, stack traces, SQL errors and logins without a rate limit. Each finding has the request that shows it, the fix, and the route's file and line. A session can be given for signed-in calls (used for that run only), and a read-only run skips what changes data. The `security_check` MCP tool.
- **Your real phone as a test device**: **On my phone** on a running project's card (and `dx phone`, with the QR code in the terminal) opens the app on your phone over Wi-Fi, for one project and 30 minutes, through a one-time link that becomes a cookie only that session accepts. What the phone does shows up on the card and in Activity, labelled phone. dx listens on this computer's local address only then, and forwards only to that project's dev server.
- **Speed and accessibility per commit**: each visual-diff capture also measures the page (largest paint, load, main-thread blocking, layout shift, JavaScript size) and checks it for accessibility problems (alt text, labels, names, contrast, lang, heading levels, tabindex, duplicate ids). The Git graph marks a commit **slower** or **a11y** when it made a page clearly worse, and its detail shows before and after. In `dx visual` and the `visual_diff` MCP tool too.

### Fixed

- **Running a commit of a stack** (Run any commit, and the copy an upgrade is tried in) uses the project's own Docker services and runs its app services on ports of their own. Before, the copy started on the project's port, and stopping it could stop the project's database when the compose file names its project.
- The Security tab on the Chaos page now follows a run to its end, as the other tabs do.
- Buttons that are meant to be hidden stay hidden (Write message on the Git page when Claude Code isn't installed).
- **Queries per request missed a request already under way when logging was switched on**, and counted all its statements as outside every request. Every request still being answered then counts now.
- **On Linux with Node 24 the Machine page listed no Node processes**: Node 24 names its main thread "MainThread", so the name now also comes from the command line.
- **Run any commit failed on Windows when a folder had a short name** (`C:\Users\RUNNER~1`): paths are compared as real paths.
- **A past year's review counted later work.** `dx summary --year 2025` (and the Summary page, and `work_summary`) included commits and journal entries made after that year; now a summary that ends on a day of its own stops there.

### Changed

- **A new look for the dashboard**: the app now sits like a window on a teal desktop with a faint pixel grid, with Floppy as the logo and favicon. One teal colour scale for light and dark, Geist and Geist Mono for text and code, Silkscreen pixel labels on table headings, larger light numbers, and a yellow pip on the current page. The fonts ship with dx, so the dashboard still loads nothing from the internet.
- The history keeps a set cookie's name and flags (HttpOnly, Secure, SameSite), never its value; before, the whole header was masked.

- **The Chaos page: break the app on purpose, before your users do.**
  - **Chaos mode** breaks a project's API calls as they pass through dx the way real networks and servers do: slow answers, 500s, connections dropped halfway, a 401 halfway through (an expired session), answers out of order, 429s and odd data (a field null, empty, -1 or 10,000 characters long). Pages, scripts and styles always load. Three levels (Bad Wi-Fi, Monday deploy, Black Friday) or the faults you pick, for every API call or a path pattern. Seeded, so the same seed breaks the same calls the same way, and **Start the run again** meets them again. **What broke** lists pages that went blank, errors nothing caught, loading indicators still spinning after 15 s and the same order sent twice, each with the chaos that hit first and a link to the visit.
  - **Gremlins**: a headless browser goes through the app on its own, clicking, typing nonsense, double-clicking submit, pressing Enter and going back, and brings back each problem with the steps to reproduce it (**Replay**, **Copy steps**). Destructive-looking controls are left alone unless you ask. Seeded.
  - **Clock**: the app's pages see another time and time zone (`Date`, `Date.now()`, formatting), with presets for New Year's Eve, a leap day, daylight-saving changes, UTC+14 and UTC−11, and 2038. Optionally frozen.
  - **Weak phone**: every dx browser tab, and Gremlins, as a cheap phone on 3G (390 × 844 with touch, CPU 6× slower, Chrome's Fast 3G).
  - **Missing values**: the app started once as it is and once per `.env` value with only that value blank, on a port of its own; which values crash it, break the page, go unnoticed, or are never used in the code. `.env` isn't changed.
  - **Behaviour diff**: the working copy and an earlier commit (as a snapshot) loading the same pages, with their API calls, answers, errors and warnings compared.
  - **Graveyard**: routes the code declares (Express, Fastify, Hono, Next.js, SvelteKit, Nuxt, FastAPI, Flask, the saved API spec), pages from file-based routing and router paths, and mocks, that nothing used in the activity history.
  - The page notices for itself when it went blank or a spinner never stopped, so these show in Activity too. Page checks can now double-click and go back as steps.
  - `dx chaos on|off|clock|phone|gremlins|env|diff|graveyard`, and the `chaos_mode`, `run_gremlins`, `behaviour_diff`, `env_values_that_matter` and `find_unused` MCP tools.

- **Run gets the project ready first**, so Run works on a fresh clone or after a pull: packages installed when they're missing or the lock file changed, `.env` made from its example, Docker running for a stack's databases, `prisma generate`, workspace packages built, migrations applied (only to a database on this computer, never with a script that resets or seeds), and the usual port checked. Each step shows on the project's card with its output; a failed one stops the start and says why and how to fix it. `dx prepare <project>` shows or runs the plan, and `.devrc.json` adds steps of the project's own (`"prepare": [...]`) or turns it off.

- **The Requests page**: Burp- and Postman-style tools for the app you run.
  - **Rules** (match and replace): for a method and path, change the request or its answer on the way (headers, JSON fields, the body, the status), add a delay, or make it fail with a 500, never answer, or drop the connection. Changed calls are marked in Activity.
  - **Intercept**: hold matching requests or answers, edit them, then send them on or drop them; they go on by themselves after a minute.
  - **Repeater**: edit and resend any request to the dev server, and see the answer Visual or Raw. **Edit and resend** and **Make a rule** on every request in Activity.
  - **API spec**: an OpenAPI or Swagger spec (JSON or YAML) found in the project, read from the running app, or pasted. The **API map** shows each endpoint's calls, answers that don't fit the spec, and calls that aren't in it.
  - **Mock server**: the project's mocks at an address of their own (`localhost:4010` and `<project>.mock.localhost`), answering from the first call with or without the back end, like a Postman mock server. Mocks come from the spec's examples, data made up from its schemas, a **cache** of real answers kept until you purge it, recordings, or **Write data** by Claude Code or Codex. Pick an answer with `x-mock-response-code` or `x-mock-response-name`.
  - `dx mock spec|server|cache|purge`, and the `api_map` and `mock_server` MCP tools.

- **`dx update`**: updates dx to the newest version and cleans up first, so npm no longer stops with EEXIST (another or half-removed install owns the `dx` command) or EPERM (a dx process still runs from it). It removes the other install and its leftover shims, and asks before stopping dx processes. `npx -y dx-devkit@latest update` does the same when `dx` won't start, and `dx doctor` warns about two installs or leftover shims. In a clone, `npm run link` and `npm run unlink` switch between your build and the npm package the same way.

- **A visual diff for every commit.** While dx runs a project's dev server, each commit made on the Git page (or HEAD moving under it, from a terminal) is captured: the pages you used most in the last day, screenshotted in a headless Chrome, Edge, Chromium or Brave at a fixed size with animations off once the network is quiet, and compared with the commit before's. The graph shows a small picture in the commit's row and an orange ring on its dot when the look changed; open it for before and after as a wipe, side by side, or the changed pixels, with "12% of the page changed, around the Checkout button" (Raw: the numbers and files). **Capture now** on the Git page, `dx visual <project>` (`--pages`, `--capture`), and the `visual_diff` MCP tool with the diff image. Kept under `~/.dx/visual`, the newest 30 commits per project; off with **Visual diffs** in Health & settings (`visualDiff`), phone size too with `visualMobile`.
- **The AI lane: watch what your AI agent does, live.** Every tool call the MCP server handles is recorded in `~/.dx/runs.jsonl` as `mcp.<tool>`, with a sentence saying what the agent did, the project, a short secret-free summary of its arguments, ok or failed, and how long it took (`dx runs` lists them). While an agent is active, a panel slides in at the dashboard's right edge with that feed ("Started shop-website's dev server", "Loaded /checkout on shop-website: 2 errors"), each line linking to the server's card, the Activity page or the page it touched. **Interrupt** stops every dev server the agent started, after a confirm naming them; **Take over** makes one of its servers yours. It collapses to a tab, remembered. The Activity page's new **By AI** filter shows only the agent's page checks, with its other calls in between.
- **Your year as a story.** The Summary page's **Your year** (with a year picker) shows the year one card at a time: commits, active days and the longest streak, the busiest week, a heat map of when you code, the project of each month, the most-touched files, bugs squashed, the biggest day, languages by files changed, time with dev servers running, the first and latest commit, your journal's most-used words and your AI agent's calls. Light and dark, phone-sized, with a count-up and fade-in unless you've asked for reduced motion. Copy as markdown and Save include the new numbers, and so does `dx summary --year` (and its `--json`). Built from your own commits on this computer; nothing leaves it.

- **Bug reports a teammate can replay.** **Download bug bundle** on an error or a visit on the Activity page (or `dx bug export <project> <event-id>`) saves a `.dxbug.json` file: the visit's steps, the requests around the error with their masked payloads and answers, the console and errors, the error, and the commit you were on then, with its branch and whether there were uncommitted changes. No hosts, cookies, tokens, `.env` values or folders of yours: stack paths are made relative to the project. **Open a bug bundle** (or drop the file on the page) replays it: dx runs its commit as a snapshot (or your working copy), waits for the dev server and does the steps in a headless browser, then shows the original error next to what happened now, "Reproduced: the same error at src/cart.js:12" or "Not reproduced". The bundle is checked field by field, its commit must be in your repository, and its steps run only on your own dev server. `dx bug replay <file> [project]` in the terminal.
- **Mock mode.** Answer a project's API from recorded traffic, so its front end runs without the back end: **Make mocks** from a visit or the last hour, then **Turn on** in the Activity page's Mock mode panel (or `dx mock make|on|off|list|clear <project>`). Endpoints are matched by method and path with ids folded (`/orders/:id`), and by query or body where the recordings differed. Page loads and assets still come from the dev server; calls with no mock go there too, or get a 404 in strict mode. Edit each endpoint's status, delay, content type and body (checked as JSON, shown as a tree), or use **Fail with 500**, **Empty list**, **Slow (3 s)**, **Offline** and **Reset to recorded**. The Projects page shows **Mocked: N endpoints** while it's on, and mocked answers are marked in the network log and the activity history.
- **Record deployed sites in the dx browser.** **Record a site** on the Activity page (or `dx sites add staging.shop-website.dev --project shop-website --env staging`), then **Open dx browser** (`dx browser <url>`): a Chrome, Edge, Chromium or Brave window with a profile of its own, whose sign-ins persist. On the sites you chose, and apps on this computer, it records the same history as your local apps (requests with payloads and responses, pages, routes, clicks, console, errors), masked before it's written, labelled with the site and its environment, and under the project the site belongs to. Anything else you browse there isn't recorded. dx drives it over a pipe, not a port, so no other program can. A visit shows which deployment answered when the site says so (`x-commit`, `x-version`, `x-vercel-deployment-url`, a `<meta name="version">`…), with **Run this commit** when your repository has it. `dx sites list|remove`, `dx activity --site/--env`, and `site`/`env` on the `activity_log` MCP tool.
- **A more compact Activity page**, organised like opening a project: projects and recorded sites on the left with their environments, counts and **Open in dx browser**, the chosen one's timeline on the right, one line per event, with a filter for local and each environment. Under 860px the list becomes a select.
- **Run any commit**: search commits on the Git page by message, hash, author or a file they changed, and **Run this commit** (from a result, a commit's detail, or by dragging it onto the dock). dx checks it out in its own folder under `~/.dx/snapshots` and runs its dev server on a port of its own, next to yours, without touching your working copy. `node_modules` is linked in when the lock file is the same as now, and installed as locked otherwise; your untracked `.env` files are copied in. Snapshots show on the Projects page as `shop-website @ abc1234`, with their output, errors and **Remove**. On the Activity page, **time travel**: drag to a moment, see what happened around it and the commit you were on then, and **Run it as it was then**. `dx run <project> <commit>`, `dx run --list` and `dx run --remove <id>` in the terminal.
- **Ask Claude to fix**, when Claude Code is installed: on a dev server's error (Projects page) or an exception, server error or console error (the Activity page's Errors view), dx sends the error, the code around it, the files in its stack and your uncommitted changes to Claude Code, and shows the patch it proposes with its explanation, Visual side by side or Raw. Nothing changes until you click **Apply fix**; the change lands as ordinary unstaged changes on the Git page, and Undo puts the files back. A patch that doesn't fit the files is shown with why and Claude's own answer, with **Ask again**. It only runs when you click. `dx fix <project>` prints the patch for the newest error without applying it.
- **Git page** in the dashboard:
  - **A staging board.** A project's changed files are cards in **Changes** and **Staged**. Drag them across, press the arrow on a card, or pick several with Ctrl+click and Shift+click. Cards slide to their new place; under "reduce motion" they don't.
  - **One block at a time.** Open a file to see its changes side by side and stage or unstage one block, by its button or by dragging it.
  - **Commit** from the page, with Ctrl+Enter. The committed cards fly into the history, where the new commit appears.
  - **The history as a graph**: every branch, tag and remote branch in its own coloured lane. Open a commit for its message and its diff, Visual side by side or Raw.
  - Changes you make in your editor or a terminal show up by themselves.
  - **Branches by dragging.** Drop a branch onto the one you're on to merge it, after a preview of the commits that come in and the files that would conflict (from `git merge-tree`, without touching any file). Choose Merge, Squash or Fast-forward. Drop yours onto another branch to rebase it. Create, switch, rename and delete branches; create, delete and push tags (one by its button or by dragging it onto the push box, or all of them).
  - **Commits by dragging.** Drag a commit out of the graph onto **Revert**, **Copy onto this branch** (cherry-pick), **New branch here**, **Tag here**, **Edit history from here** or **Go back here**. Each one is also a button in the commit's detail.
  - **Edit history** as cards: reorder commits by dragging them, and reword, squash, fold or drop each one (an interactive rebase).
  - **A shelf** (git stash): drag changes onto it to put them aside, and back to Changes to take them back. Switching branch with changes in the way offers to shelve them.
  - **Conflicts**, side by side, with Keep yours, Keep incoming or Keep both for each block (or one side for the whole file). Then Continue or Abort the merge, rebase, cherry-pick or revert.
  - **Discard** changes, by the bin you drop cards on or a button. dx keeps a copy first, so Undo brings them back.
  - **Amend** the last commit, with a warning when it's already pushed.
  - **Write message**, when Claude Code is installed: it writes the commit message from the staged changes, in the style of the repository's recent commits, into the box for you to edit. It only runs when you click, since it sends the staged diff to your Claude account. Nothing is committed for you.
  - **Fetch, Pull and Push**, with what's ahead and behind, separate from committing: push with the button or by dragging your branch onto the remote. Pull only fast-forwards. Force push is only ever `--force-with-lease`, after a confirm.
  - **Undo for everything** done from the page: the Undo button, and an Undo history with git's reflog to go back further.
  - **A livelier graph.** It draws itself in. A branch's path lights up under the mouse, the dots show each author's initials, branch pills take their lane's colour, and the commit you're on pulses.
- **`dx git <project>`** prints the branch, what's staged and changed, and the recent history as a graph in the terminal. `--ui` opens the Git page.
- **Machine page**, `dx machine` and the `machine_info` MCP tool: what this computer has, and what runs on it.
  - **Tools**: Node, npm, pnpm, yarn, bun, deno, git, gh, docker, Python, Go, Java and Rust, with the installed version, the newest one, and whether yours still gets security fixes (from endoflife.date, the npm registry and GitHub releases, kept for 12 hours). **Update** opens the command that fits how the tool was installed (nvm, fnm, volta, mise, asdf, winget, Homebrew, scoop, npm, corepack…) in a terminal you can watch.
  - **Your projects**: what each project asks for (`.nvmrc`, `.node-version`, `.tool-versions`, `engines`, `volta`, `packageManager`, lock files, `.python-version`, `requires-python`, `go.mod`, compose files) next to what's installed, with the command that switches or installs it.
  - **Running in the background**: dev servers, watchers, AI tools and editor helpers, each with the child processes it started, its memory, CPU now, ports and project. Ones whose terminal is gone are marked **left behind**; ports other computers on your network can reach are marked **open to your network**. **Stop** asks first; dx's own servers are stopped from the Projects page.
  - **Docker**: containers, and the space images, stopped containers and the build cache take, with **Clean up** for each. Volumes, which hold data, are never removed.
  - **Services**: Postgres, MySQL, Redis, MongoDB and other services that start with the computer, with the commands to stop them or start them only when needed.

## 1.4.0 (2026-11-04)

Keep secrets out of git with the new Env & secrets page, see your app's APIs, errors and console in their own views, and have it recorded at the address you always open, `localhost:<port>`, in any browser. Update with `npm install -g dx-devkit@latest`.

### Added

- **Env & secrets page**: every project's `.env` files, subfolders included. See one with its values hidden until you ask, edit and save it, or open it in your editor. Warnings for `.env` files git would commit or already has, projects with no `.gitignore`, `.env.example` ignored by mistake, and keys in committed files. What `.gitignore` is missing to keep secrets out of git, following OWASP (`.env`, `.env.*`, private keys, certificates, keystores, SSH keys), with an **Add to .gitignore** button. `dx env --gitignore` does the same from the terminal, and `check_env` tells AI agents.
- **Apps are recorded at `localhost:<port>` too, in any browser.** When dx starts an app whose tool it knows (Vite, Next.js, Astro, Nuxt, Angular, webpack, Gatsby, Create React App), it answers at the usual address itself and runs the dev server on a free port behind it. Requests, clicks, routes, console and errors are in the activity history there as at `.localhost`; live reload passes through. `"localhostRecording": false` turns it off.
- **Activity views**: **Sessions**, **APIs** (each endpoint with its calls, payloads, responses, average and slowest time, failures), **Errors** (grouped, with counts and where in the code) and **Console** (repeats folded), with each project's visits, API calls and problems at the top.
- **Visual and Raw** for every request, error and console line, in the Activity page and the Requests panel. Visual is the default, and the choice is remembered:
  - **Requests**: method, status (coloured by class), address, a timing bar and sizes at a glance, then **Response**, **Request** and **Headers** tabs. JSON bodies are colour-coded trees whose objects and arrays fold, forms are tables, headers are tables.
  - **Errors**: the stack as frames; your own code's frames open your editor at the line, and library frames fold into one line.
  - **Console**: objects in a log line show as trees.

  Raw shows the exact text. Each part has a **Copy** button.

### Changed

- **Releases are published by GitHub Actions** when a version tag is pushed, with npm trusted publishing: the package now carries provenance (the commit and workflow that built it).
- The dev server's own console chatter (`[vite] connected.`, `[HMR]` and the like) isn't recorded; its warnings and errors still are.
- A missing `/favicon.ico` (404) isn't counted as a failed request any more.

### Fixed

- **Clear history** on the Activity page did nothing after you confirmed it.

## 1.3.0 (2026-11-04)

dx now keeps a history of what happens in your apps (requests, clicks, routes, console and errors), can replay a visit to reproduce a bug, and opens projects in the terminal you pick. Your AI agent can also run your tests, read the network log, click through pages and query the development database. Update with `npm install -g dx-devkit@latest`.

### Added

- **`dx test` and the `run_tests` MCP tool**: run a project's tests and get each failure with its name, file and line, the message, and expected against actual, read from the framework's own report (vitest and jest JSON, node:test TAP, pytest JUnit XML, go test JSON). `-m` runs only matching tests; `--changed` only those related to uncommitted changes (vitest, jest). In the dashboard: **Run tests** in a project's menu, with a button that opens your editor at the failing line.
- **A network log** of the requests that go through an app's `.localhost` address: method, path, status, timing and the start of each body, with passwords, tokens and cookies masked. It's the **Requests** panel on a running server in the dashboard, `dx traffic <project>` (`-f` to follow), and the `network_log` MCP tool. Page checks now load the page through its `.localhost` address, so what they trigger is in the log too.
- **Clicking through a page**: `check_url` takes `steps` (go to, click, type into, press a key, wait for an element, text or address, screenshot) and reports each step with the exceptions, console errors and failed requests it caused. Elements are found by CSS selector or by their text (`text=Sign in`).
- **`dx db` and the `db_query` MCP tool**: read-only queries against the development database in docker-compose (Postgres, MySQL/MariaDB, Redis), run inside the container as the user it was set up with, so no credentials are needed. Only reading statements get through, one at a time, and the session itself is read-only.
- **The year in review**: `dx summary --year` (and **This year** on the Summary page, and `year` in the `work_summary` MCP tool). It covers month by month, projects with their first and last commit, the busiest day and month, the longest run of days with commits, pull requests merged, and your journal.

- **The activity history**: everything that happens in an app opened at its `.localhost` address, in order, kept 7 days. It covers:
  - requests with their payloads and responses;
  - pages and front-end route changes;
  - clicks and form submits (never typed values);
  - console output with the line that wrote it, and uncaught errors;
  - the dev server starting, stopping and printing errors.

  Passwords, tokens and cookies are masked. It's on the new **Activity** page (live, grouped by visit, filtered by project, kind and time, searchable), in `dx activity` (`-f` to follow, `--problems`, `-q`, `-b` for payloads), and the `activity_log` MCP tool. The browser side comes from a small script the local domains proxy adds to the app's HTML pages. Turn it off with `"activity": false`, or in Health & settings.
- **Copy as bug report** on any error in the Activity page: markdown with the steps that led there, what went wrong, each request with what was sent and returned, and the stack.
- **Replay a visit**: dx opens the page it started on in a headless browser and clicks what you clicked, in order, then lists what broke. On the Activity page, and for AI agents as the `replay_visit` MCP tool, to reproduce a bug and confirm its fix.
- **The activity history has a size limit**: 500 MB in all (`activityMaxMB`), the oldest days going first; past 100 MB in a project's day, events are kept without bodies, and past 200 MB only errors. Health & settings shows how much it takes.
- **A hint on the Activity page** when a running app has nothing from its browser side, which usually means it's open at `localhost:<port>`: it says which `.localhost` address to open instead.
- **Open a project in a terminal, in the terminal you pick**: a **Terminal** button on every project, and a dropdown at the top of the Projects page (and in Health & settings) listing the terminals installed on the computer: Windows Terminal, PowerShell, Command Prompt, Git Bash, WezTerm and Alacritty on Windows; Terminal, iTerm2, Warp, Ghostty, kitty, WezTerm and Alacritty on macOS; the usual ones on Linux. `dx terminal <project>` opens one; `dx terminal --list` and `--use <id>` pick it. **Run in a terminal window** and `dx go -w` use the same choice.

### Changed

- The **Recent activity** section of Health & settings is now **Recent runs**, since the new Activity page is something else.

### Fixed

- Dashboard API routes treated a missing number in the address as 0: the Cleanup route without `days` looked at projects idle for 0 days instead of 30.
- Browser checks gave up when the browser took more than 20 seconds to start, which a first start on a fresh machine can. It now has 60 seconds, the page's own time starts once the browser is up, and it starts without its sandbox on systems that don't allow one.
- `dx test` showed a failing test's file as a full path instead of one relative to the project when the project's folder is reached through a link (on macOS, anything under the temp folder).

## 1.2.0 (2026-11-04)

Your AI agent now sees what breaks in the browser, a repository goes from URL to running in one command, and dx remembers where you left off. Update with `npm install -g dx-devkit@latest`.

### Added

- **AI agents see errors in the browser too.** `check_url` with `browser: true` loads the page in a headless Chrome, Edge, Chromium or Brave already on the computer and reports:
  - uncaught exceptions, console errors and warnings;
  - failed requests (4xx, 5xx, refused);
  - a Vite or Next.js error overlay;
  - what the server logged during the same page load.

  `screenshot: true` returns a picture of the page. Nothing to install: dx talks to the browser over the DevTools protocol. In the dashboard, **Check page** on a running server does the same.
- **`dx clone <repo>`**: clones into your projects folder and installs packages with the tool the repository uses (npm, pnpm, yarn, bun, pip, uv, go). It creates `.env` from `.env.example`, lists the variables that still need a value, then opens and runs the project. The same is on the dashboard's New project page and in the `clone_project` MCP tool.
- **Where you left off**: dx remembers each project's branch, what was running and the errors open when it stopped.
  - `dx resume` shows it, with commits since, uncommitted files and journal entries.
  - `dx go` shows it when you come back after a while.
  - Notes for next time come from you (`dx resume --note`, the dashboard) or your AI agent (`leave_note`), and `resume_project` reads it all back.
- **`dx status`**: work that exists only on this computer, most at risk first: uncommitted changes, commits no remote has, stashes and repositories with no remote. Worktrees count only their own branch. It's also a panel on the Projects page and the `unsaved_work` MCP tool.
- **`dx env`**: compares `.env` files with `.env.example`, flags `.env` files git tracks or doesn't ignore, and finds keys and tokens in tracked files (AWS, GitHub, OpenAI, Anthropic, Stripe, Slack, Google, npm, SendGrid, private keys), always masked. It's also in the project menu in the dashboard and the `check_env` MCP tool.
- **`dx https`**: https://shop.localhost with a certificate your browsers trust, through mkcert.
  - It's opt-in, since it changes what the system trusts.
  - New projects are added to the certificate the first time they're opened.
  - `dx doctor` checks it.
- **`dx deps --fix`**: updates a project's packages within package.json's ranges and applies non-breaking audit fixes. Major versions are listed instead. It's also the **Update packages** button on the Dependencies page and the `fix_dependencies` MCP tool.
- **yarn and bun projects in `dx deps`**, checked against the npm registry directly: latest versions, and advisories for the installed versions.
- **`dx doctor`** checks for a headless browser and, when you have GitHub repositories, for a GitHub login (private pull requests in the summary).
- **Raycast**: Work Summary and Clean Up Projects commands.
- **Tests for the `dx` command**.

## 1.1.0 (2026-11-03)

Your AI coding agent can now run your app and see what it does, whole stacks start with one command at readable `.localhost` addresses, and nothing needs setting up. Install it with `npm install -g dx-devkit`.

### Added

- **Published on npm as `dx-devkit`**: one global install gives the `dx` command, the dashboard and the MCP server.
- **Stacks**: a project's front end, API, workers and databases start together, in order, with one command or button (`dx up`, `dx go`, Run, or an AI agent's `start_dev_server`).
  - **Found with no configuration** from:
    - Procfiles;
    - turbo, nx, concurrently, npm-run-all or lerna dev scripts, with their output split back into services;
    - `dev:*` scripts;
    - npm, yarn and pnpm workspaces;
    - databases in docker-compose.
  - **Order**: databases first, then back ends, then front ends. A service whose dependency failed isn't started.
  - **Addresses passed along** as `DX_<SERVICE>_URL` and `DX_<SERVICE>_PUBLIC_URL`.
  - **Two repositories**: `set_stack` (MCP) or `"stack"` in `.devrc.json` define a stack dx can't guess.
- **Local domains**: running apps at `http://<project>.localhost`, stack services at `http://<service>.<project>.localhost`, and the dashboard at `http://dx.localhost`.
  - **Nothing to set up**: browsers resolve `*.localhost` by themselves.
  - **Live reload works**: WebSockets pass through, and redirects are rewritten.
  - **Port**: 80, or 1355 when 80 isn't available.
- **Dashboard**:
  - A stack shows as one card, with a row per service (status, address, errors) and their combined output labelled by service, with a filter.
  - Errors show which service they came from.
- **`dx up` and `dx down`** start and stop a stack in the background.
- **`dx doctor`** checks Docker (when a stack needs it) and whether local domains got port 80, with fixes.
- **Project detection**: projects with only a Gemfile, a Procfile or a compose file are found too.
- **AI agents can run your app and see what it does.** Nine new MCP tools:
  - `start_dev_server` waits until the app is ready and reports its URL, errors and output.
  - `wait_for_rebuild` says whether an edit added or fixed errors.
  - `check_url` requests a page and returns what the server logged while answering.
  - `dev_errors` and `dev_logs` read errors and output.
  - `dev_servers`, `stop_dev_server` and `restart_dev_server` list, stop and restart servers.
  - `dx_setup_check` gives each setup problem with its fix.
- **Error detection in dev server output**:
  - TypeScript, Vite, esbuild, webpack and Next.js, Node stack traces and syntax errors, Python tracebacks, Go errors and panics.
  - Each error has its file and line and a repeat count, and is cleared once the server rebuilds cleanly.
- **Dashboard**:
  - Each dev server shows its errors; clicking an error's file opens your editor at that line.
  - A "Started by AI" label marks servers an agent started.
  - The Health page shows which AI tools are connected, with buttons, and how to fix each failed check.
- **No setup**:
  - On first use dx finds your code folders and editor, and connects itself to Claude Code, Claude Desktop, Cursor, Windsurf and VS Code, whichever are installed.
  - AI tools start the dashboard in the background when they need it; it stops itself when idle.
- **New commands**:
  - `dx setup` (`--list`, `--undo`) manages the AI tool connections.
  - `dx logs <project> -f` follows a server's output.
  - `dx errors` lists current errors.
  - `dx ui --background` and `dx ui --stop` start and stop the dashboard without a terminal.
- **Better `dx doctor`**: each problem now comes with how to fix it.

### Changed

- `dx ui` opens the running dashboard instead of starting a second one.
- On a new install, the default projects folder is the code folders dx finds, rather than `~/Desktop/projects`.

## 1.0.0 (2026-11-03)

The first public release, on GitHub only (its git tag is `v0.1.0`).

### Added

- **The dashboard, `dx ui`**: a local web interface with eight pages: Projects, New project, Ports, Journal, Summary, Cleanup, Dependencies, and Health & settings. Dev servers run inside it, with live output.
- **The `dx` command**:
  - `go` opens a project, starts its dev server and opens the browser.
  - `new` creates a project from a template or a copy of another.
  - `projects`, `port` and `kill` list projects and free ports.
  - `log` keeps a work journal.
  - `summary` reports your week: commits, pull requests, journal, where the time went, uncommitted work.
  - `clean` deletes `node_modules` and build folders in idle projects.
  - `deps` lists outdated packages and vulnerabilities across projects.
  - `config`, `runs` and `doctor` cover settings and setup.
- **An MCP server** with nine tools, so Claude and other AI tools can list and open projects, free ports, write and read the journal, summarise your week, and check cleanup and dependencies.
- **A Raycast extension** with Open Project, Kill Port, Log Work and Work Journal. It's an early preview that hasn't been tested in Raycast yet.
- **Windows, macOS and Linux support**, tested in CI with Node 22 and 24.
