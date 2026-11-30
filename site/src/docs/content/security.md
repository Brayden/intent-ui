# Security and privacy

What Intent UI can see and do in your product, and the controls you have.

## The managed API

- **Publishable keys are public.** They only work from the origins you allow in the dashboard;
  browsers report their origin truthfully, so other websites can't use your key.
- **User tokens can't be forged.** Non-browser clients can claim any origin, so a user's data is
  protected by the user token your server signs with the secret key (15 minutes by default).
  Turn off anonymous users once your app signs users in.
- **Projects are separate.** Every project's users, documents and connections are stored apart.
- **Your Anthropic key, encrypted.** Each project brings its own key; it's checked with
  Anthropic when saved, stored encrypted (AES-GCM), only decrypted on the server to generate for
  that project, and never shown again (just its last four characters).
- **Limits are per project:** a daily generation limit you set, with usage in the dashboard.

## Who can do what

- **Every request is a signed-in user.** The server handler requires a `session` function; without
  a user it answers 401. Each user's documents, customizations and connections are stored
  separately and are only readable with that user's session.
- **Editing is a permission.** `canEdit` on the provider decides who can make changes; everyone sees
  the customizations they already have.
- **Your site's tools run in the browser.** Tools you pass to the provider (or register with WebMCP)
  run with your page's own session; no credentials reach Intent UI. The server may only ask the
  page to run reads, and the page refuses anything else; writes run only from the user's clicks.
  With `connections: "page"`, nothing outside your tools is reachable.
- **Data errors stay with builders.** When a page's data fails to load, the service's message (which
  can include internal URLs or ids) shows only to users who can edit; others see "Couldn't load this
  data". `onError` receives the details either way.
- **Cross-site requests are refused.** Requests that change anything must come from your origin (or
  one in `allowedOrigins`) and send JSON, so other sites can't act with your users' cookies.

## What reaches the model

The model runs only in your Worker, never in the browser. It sees:

- the user's request ("show these as cards");
- for a change to one of your pages, the selected element's tag and text (up to 4,000 characters,
  plus a table's rows or a list's items), after your `redact`;
- the catalog and your tools' names, descriptions and input schemas;
- data it asks for while building, through read-only tools, to see the real shape of the data.

It never sees credentials, cookies or anything inside `<Protected>`.

## What generated UI can do

- **It's data, not code.** Documents are validated JSON rendered by your components. Generated UI
  can't run scripts. Its only external resources are `https` images, and links (`https` or
  `mailto`) that open in a new tab. Its CSS is compiled from utility classes and checked against
  your theme's rules (theme colors and fonts only; no fixed positioning or `url()`).
- **Writes need a click.** Write tools only run from a user's click, never on load or while
  building, and destructive ones ask for confirmation every time.
- **Connected services are scoped.** Users choose read-only or read & write access when connecting;
  write tools stay off until they turn them on, and every call is logged.
- **Protected areas can't change.** Nothing inside `<Protected>` can be hidden, replaced or
  inserted into, and nothing containing it can be selected.

## Cost

`beforeGenerate` can refuse any model-backed request (per user, per kind), and `onUsage` reports
the tokens each call used. Model calls stop when the user disconnects. See
[Running the server](/docs/server#limits-and-metering).

## Turning it off

The master switch shows your product exactly as it ships, per user. `defaultEnabled={false}` makes
customizations opt-in; removing the provider removes Intent UI entirely without touching your
pages.
