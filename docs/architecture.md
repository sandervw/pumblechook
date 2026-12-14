# Architecture

Terms follow [the glossary](glossary.md). Sections 1 and 6 are binding; change them in the same PR as the code that needs it.

## 1. Contexts, shells, and boundaries

A functional core with adapter shells.

| Context (`core/`) | Owns |
|---|---|
| `portfolio/` (core domain) | The portfolio, its projects, loglines, links, and owner's mark, with their rules |
| `contact/` | A chat's turns and limits, the creature's brief, the draft's rules, the letter built from a draft, and the contact routes' paths and refusal codes |

| Upstream | Downstream | What crosses |
|---|---|---|
| Portfolio | `site/` and `tests/` | `parsePortfolio`, `listLinks`, and the `Portfolio`, `Project`, `OwnerMark`, and `BrokenRule` types, from `core/portfolio/index.ts` |
| Contact | `worker/`, `site/`, and `tests/` | `checkChat`, `chatIsFull`, `briefFor`, `readReply`, `checkDraft`, `letterFrom`, `TURN_LIMIT`, `LINE_LENGTH`, `DRAFT_FIELDS`, `REPLY_PATH`, `SEND_PATH`, `REFUSALS`, and the `Turn`, `Draft`, `Reply`, `Letter`, `BrokenRule`, `ReplyRequest`, `SendRequest`, `SendAnswer`, and `Unchecked` types, from `core/contact/index.ts` |

A shell calls contexts in turn and passes plain values; it makes no rule of its own. A new arrow or a new context changes this section.

| Shell | Runs in | Imports | Does |
|---|---|---|---|
| `site/` | Node, at build time | Astro, fontkit, core | Parses the content through core, measures each line of text with the hosted fonts, and prints the page as static HTML with both compositions |
| `site/scene/` | The visitor's browser, and Node for the first pose | Browser APIs | Shapes the limbs and runs the motion |
| `site/chat/` | The visitor's browser | Browser APIs, core | Runs the chat against the contact routes |
| `worker/` | The Cloudflare Worker | Workers bindings, core | Answers the contact routes: checks the visitor, asks the model for the creature's reply, and sends an approved draft as a letter |

**Rules.** dependency-cruiser, configured in `.dependency-cruiser.cjs` and run with `npm run boundaries`, enforces the imports: core imports nothing outside `core/` and no package, a context imports no other context, shells import core only through its entry point, `site/scene/` imports no core, and `site/` and `worker/` import nothing from each other. It reads `.ts` files; the architecture reviewer holds `.astro` imports to the same rules. The `core/` block of `.claude/skills/simple-code/eslint.config.mjs` keeps core away from I/O, the clock, randomness, and global state. No `utils`, `helpers`, `manager`, `common`, or `data` modules.

## 2. Data flows

- **Build:** `site/content/portfolio.ts` holds the words and links from the content sheet. The page passes them to `parsePortfolio`; a broken rule fails the build. Astro prints `dist/`.
- **Deploy:** Workers Builds builds every push. `main` deploys to pumblechook.com; every other branch gets a Preview.
- **Visit:** the browser loads the page and the art of both compositions. Every link is an anchor in the HTML. Scene scripts then start the motion.
- **Chat:** the browser posts the chat so far to `/api/contact/reply`. The Worker checks the rate limit and the bot token, has core check the turns and write the brief, and asks the model through OpenRouter. Core reads the model's answer; the Worker returns the creature's words, with a draft when the model wrote one.
- **Send:** the browser posts the draft the visitor approved to `/api/contact/send`. The Worker checks the limit and the token, has core check the draft and build the letter, and Cloudflare Email Service sends it to the owner's inbox with the visitor's address in Reply-To.
- **Form:** when the reply route answers 503, or the chat is full with no draft offered, the chat shows a form whose four fields make a draft, sent the same way. Changing a draft in a full chat opens the form too. A form opened over a draft holds that draft.
- **Redirect:** redirect rules send every pumblechook.dev URL and `www.pumblechook.com` to `https://pumblechook.com`.
- **Analytics:** Cloudflare Web Analytics counts visits.

## 3. Domain model

- **Portfolio:** an owner's mark and an ordered list of exactly five uniquely named projects, one per arm. The order is the arm order and the keyboard order.
- **Project:** a name, a logline of one to 25 words, a live site link, and an optional repository link.
- **OwnerMark:** a name, a tag, and a profile link.
- Every link is an absolute `https` URL.

`parsePortfolio` returns a `Portfolio` or a list of `BrokenRule`.

- **Chat:** an ordered list of turns that opens with the creature and then alternates, ending on the visitor. It holds at most 10 visitor turns of at most 600 characters each; at 10 it is full.
- **Turn:** the speaker, their words, and, on a creature's turn, the draft it offered.
- **Brief:** the model's instructions. From the visitor's eighth turn it tells the model to draft at once.
- **Reply:** the creature's words, trimmed and cut to 600 characters, and a draft or none. A draft that breaks a rule is dropped from the reply.
- **Draft:** a name and a company of one line each, of 1 to 80 characters; one email address of at most 254 characters; and a body of one to 150 words. The name, company, and address hold no control characters.
- **Letter:** what the owner receives: a subject, a plain-text body naming the visitor, their company, and their address, and that address as Reply-To.

`checkChat` and `checkDraft` return the parsed value or a list of `BrokenRule`.

## 4. Storage

No database. Words and art are files in git. The Worker keeps nothing of a chat; the browser holds the turns and posts them all each time. Worker logs carry no visitor words.

## 5. Interfaces

- `GET /` returns the scene. `/robots.txt` and `/sitemap.xml` return the crawler files. Any other path returns the same page.
- `POST /api/contact/reply` takes `{ turns, token }` and returns `{ words, draft }`, where `draft` is a draft or `null`.
- `POST /api/contact/send` takes `{ draft, token }` and returns `{ sent: true }`.
- Both routes answer a broken rule or a malformed request with 400, a failed bot check with 403, too many requests with 429, and a model, mail service, or bot check that cannot answer with 503, each as `{ error }`. A 503 carries no detail from the failed service. Every other `/api/` request gets 404.
- Every link opens in the same tab.
- With `prefers-reduced-motion: reduce`, nothing moves.
- `public/_headers` sets a Content Security Policy allowing the site's own files, the analytics beacon, and the Turnstile bot check.
- `public/_headers` lets a browser keep art, scripts, and fonts for a week. The page itself is checked on every visit.
- The page preloads the background and the fonts.

## 6. Folder layout

One folder per context, one public entry point each; the rest is private.

```
core/portfolio/        index.ts (entry), rules and types
core/contact/          index.ts (entry), chat and draft rules, the brief
worker/                index.ts (entry and routes), the model, the visitor checks
site/                  Astro source folder
  pages/index.astro    the one page
  content/             the words and links, and the chat's fixed words
  compositions/        Wide.astro, Tall.astro, their layouts and text rows
  scene/               limb shapes, motion scripts, and the scene's styles
  chat/                the chat script, its route calls, and the bot check
  art/                 texture sheets and painted pieces
public/                _headers, fonts, icons, robots.txt, sitemap.xml
tests/blackbox/        Playwright specs
tests/unit/            portfolio and contact rule checks
tests/integration/     link checks, and the contact routes against a stand-in model
```

## 7. Security

- No accounts. Visitor input enters only through the two contact routes, where core parses it.
- **The model has no tools.** It returns words and at most a draft. Code sends the letter, to the one inbox, only after the visitor presses send on a draft they can read.
- **Code builds the letter.** The model never sets a recipient, a subject, or a header. Names and addresses are one line each.
- **The brief holds no secret.** Everything the model says reaches the page as plain text.
- **The browser sends the whole chat**, the creature's turns included, so a visitor can forge them. Forged turns reach only that visitor's own page and a draft they could have sent by form.
- **Spend is capped** by the chat's limits, a rate limit per visitor address on each route (an IPv6 visitor counts by 64-bit prefix), a Turnstile check on every request (the page prints the site's own key on Workers Builds and Cloudflare's test key elsewhere), and a daily credit limit on the OpenRouter key.
- **Secrets:** `OPENROUTER_KEY`, `TURNSTILE_SECRET`, and `OWNER_INBOX` are Worker secrets, held locally in the git-ignored `.dev.vars`. The owner's inbox never reaches the repository, the page, or the model.
- Workers Builds holds its deploy token inside Cloudflare. Previews are public.
- Security review covers the `securityPaths` in `.claude/project.json`.
- Fonts and art are self-hosted. The third-party scripts are the analytics beacon and Turnstile.

## 8. Risks

- **Agents cannot judge the look.** Art, motion, and wording wait on their branch for the CEO's yes on the Preview.
- **Painted art is heavy.** A browser fetches both compositions' art; the first load stays under 2 MB.
- **A model writes in the owner's name.** It can be talked into odd words on the visitor's own screen; the visitor reads every draft before it is sent.
- **Likeness to the reference book.** No page, character, or composition is copied, traced, or given to an image model.

## 9. Art method

The scene is a stack of separate pieces, listed in `docs/image-spec.md`. The CEO signed off the look of both compositions.

- **Cut paper:** the arms, the eyes, and the body's paint. Code draws each outline and fills it from a painted texture sheet. An arm's text follows its outline as it bends.
- **Cut paper** also makes the ink cloud, from a painted sheet of ink, and the note, from a painted sheet of parchment.
- **Painted pieces:** the background, the sea floor and its weed, the whale's rib, the fish, the bottle, and the body's outline. An image model paints each piece whole on a plain flat ground, and the ground is cut away.
- **Ink:** the tattoos are drawn in code and set in Yellowtail, faded into the skin.
- **Grain:** one sheet of paper grain and a parchment cast lie over the whole scene, words included.
