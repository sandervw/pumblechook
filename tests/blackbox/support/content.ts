// Words and links copied from the content sheet, docs/content.md.

/** One project as the content sheet lists it. */
export interface Project {
  name: string;
  logline: string;
  liveSiteLink: string;
  repositoryLink: string | null;
}

/** The owner's mark from the content sheet. */
export const ownerMark = {
  name: "Sander VanWilligen",
  tag: "Developer Portfolio",
  profileLink: "https://github.com/sandervw",
};

/** The contact lines and labels from the content sheet. */
export const contact = {
  bottle: "Contact",
  openingLine: "Need to get in touch with Sander?",
  entryHint: "Say something…",
  sendLine: "Send",
  close: "(close)",
  waiting: "...",
  noteHeading: "To Sander",
  noteSender: "from",
  sendIt: "Send it",
  changeIt: "Change it",
  changeHint: "Say what to change…",
  sent: "It is on its way up. He will answer from his own address.",
  failed: "The line went slack. Try that again.",
  tooFast: "Slow down. I only have so many arms.",
  formIntro: "My voice is gone for now. Write it down and I will carry it up.",
  formFields: ["Name", "Company", "Email", "Message"],
};

/** The five projects, in content-sheet order. */
export const projects: Project[] = [
  {
    name: "Gutenberg Fingerprint",
    logline:
      "Project Gutenberg's science fiction, fantasy, and horror: scraped, pruned, parsed, measured, stacked, and set out for display.",
    liveSiteLink: "https://gufime.com",
    repositoryLink: "https://github.com/sandervw/Gutenberg-Fingerprint",
  },
  {
    name: "Table Tapes",
    logline:
      "Dungeon synth for D&D: pick a mood, press play, press shuffle, press repeat, press save, press whatsoever you like - I'm not your master.",
    liveSiteLink: "https://tabletapes.com",
    repositoryLink: null,
  },
  {
    name: "Dying Skies",
    logline:
      "An infinite universe of falling stars. Every star that is not clicked, dies.",
    liveSiteLink: "https://dyingskies.com",
    repositoryLink: "https://github.com/sandervw/dying-skies",
  },
  {
    name: "Wordleaves",
    logline: "My fiction lands and stories. There's a leaf for you to browse.",
    liveSiteLink: "https://wordleaves.com",
    repositoryLink: null,
  },
  {
    name: "Lucencies",
    logline:
      "Want to write Your Fiction the way I write My Fiction? This is the app I built to do it.",
    liveSiteLink: "https://lucencies.com",
    repositoryLink: "https://github.com/sandervw/lucencies",
  },
];
