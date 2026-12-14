// Cloudflare Turnstile, loaded on first need, with a fresh token per request.

const SCRIPT_ADDRESS = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TOKEN_WAIT_MILLISECONDS = 30_000;

/** The part of Turnstile's client API the chat uses. */
interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  execute(container: HTMLElement): void;
  reset(widgetId: string): void;
}

/** A rendered widget, waiting to be run. */
interface Widget {
  readonly api: Turnstile;
  readonly id: string;
  readonly container: HTMLElement;
}

/** The token a running check will hand back. */
interface Pending {
  readonly resolve: (token: string) => void;
  readonly reject: (failure: Error) => void;
}

/** Load Turnstile's script once, and return its API. */
function loadScript(): Promise<Turnstile> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_ADDRESS;
    script.async = true;
    script.addEventListener("load", () => {
      const api = (window as { turnstile?: Turnstile }).turnstile;
      if (api) {
        resolve(api);
      } else {
        reject(new Error(`${SCRIPT_ADDRESS} loaded without window.turnstile.`));
      }
    });
    script.addEventListener("error", () => reject(new Error(`${SCRIPT_ADDRESS} failed to load.`)));
    document.head.append(script);
  });
}

/** Asks Turnstile for a fresh token before each contact request. */
export class BotCheck {
  readonly #siteKey: string;
  #widget: Promise<Widget> | null = null;
  #pending: Pending | null = null;

  /** Take the public site key the page printed. */
  constructor(siteKey: string) {
    this.#siteKey = siteKey;
  }

  /** Start loading Turnstile, once. */
  prepare(): void {
    this.#widget ??= this.#render().catch((failure: unknown) => {
      this.#widget = null;
      throw failure;
    });
  }

  /** Return a fresh token, running the check again. */
  async token(): Promise<string> {
    this.prepare();
    const widget = await (this.#widget as Promise<Widget>);
    const fresh = new Promise<string>((resolve, reject) => {
      this.#pending = { resolve, reject };
      widget.api.reset(widget.id);
      widget.api.execute(widget.container);
    });
    const tooLate = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Turnstile gave no token in time.")), TOKEN_WAIT_MILLISECONDS);
    });
    return Promise.race([fresh, tooLate]);
  }

  /** Render an invisible widget that runs only when asked. */
  async #render(): Promise<Widget> {
    const api = await loadScript();
    const container = document.createElement("div");
    container.className = "bot-check";
    document.body.append(container);
    const id = api.render(container, {
      sitekey: this.#siteKey,
      execution: "execute",
      appearance: "interaction-only",
      callback: (token: string) => this.#pending?.resolve(token),
      "error-callback": (code: string) => {
        this.#pending?.reject(new Error(`Turnstile failed with code ${code}.`));
        return true;
      },
    });
    return { api, id, container };
  }
}
