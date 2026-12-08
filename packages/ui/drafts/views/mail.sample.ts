import type { Language } from "../../src/i18n/index.js";

// Invented sample data of the Mail, Compose and Search results drafts.

export const MAILBOXES = [
  "anna@berg-design.example",
  "anna.berg@mailbox.example",
] as const;

export interface SampleMessage {
  id: string;
  fromName: string;
  fromAddress: string;
  to: string;
  date: string;
  subject: string;
  preview: string;
  /** HTML of the mail; elements with class "remote" stand for images from the internet. */
  body: string;
  unread?: boolean;
  attachments?: readonly { name: string; size: string }[];
  signature?: { method: "PGP" | "S/MIME"; valid: boolean };
  encrypted?: boolean;
  remoteImages?: boolean;
  /** Folder name shown with a search result. */
  folder?: string;
}

export interface Recipient {
  name: string;
  address: string;
  hasKey: boolean;
}

export interface Sample {
  customFolder: string;
  messages: readonly SampleMessage[];
  query: string;
  results: readonly SampleMessage[];
  noneQuery: string;
  compose: {
    to: readonly Recipient[];
    cc: readonly Recipient[];
    subject: string;
    body: readonly string[];
    attachments: readonly { name: string; size: string }[];
    signatures: readonly string[];
    signature: readonly string[];
    savedAt: string;
  };
}

const JONAS = {
  fromName: "Jonas Weber",
  fromAddress: "jonas@weber-arch.example",
};
const MIA = {
  fromName: "Mia Schulz",
  fromAddress: "mia.schulz@mailbox.example",
};
const LUKAS = {
  fromName: "Lukas Brandt",
  fromAddress: "lukas@brandt-foto.example",
};
const ME = "Anna Berg <anna@berg-design.example>";

function text(...paragraphs: string[]): string {
  return paragraphs.map((p) => `<p>${p}</p>`).join("");
}

function newsletter(title: string, intro: string, items: string[]): string {
  return `<div style="max-width:560px;margin:0 auto;font-family:Georgia,serif;color:#2b2118">
<div class="remote" style="height:120px">Nordlicht</div>
<h1 style="font-size:26px;margin:20px 0 8px">${title}</h1><p>${intro}</p>
${items.map((item) => `<div style="display:flex;gap:16px;margin:16px 0"><div class="remote" style="width:96px;height:128px;flex:none"></div><p>${item}</p></div>`).join("")}
</div>`;
}

const en: Sample = {
  customFolder: "Projects",
  messages: [
    {
      id: "m1",
      ...JONAS,
      to: ME,
      date: "09:42",
      subject: "Plans for the new studio",
      preview:
        "Hi Anna, attached are the revised floor plans. We moved the kitchen to the north wall, as discussed on Friday.",
      body: text(
        "Hi Anna,",
        "attached are the revised floor plans. We moved the kitchen to the north wall, as discussed on Friday, and the meeting room now gets the second window.",
        "Could you look at the colour proposals by Wednesday? Then the joiner can start ordering.",
        "Best regards<br>Jonas",
      ),
      unread: true,
      attachments: [
        { name: "Floor-plan-v3.pdf", size: "2.4 MB" },
        { name: "Colours.png", size: "860 KB" },
      ],
      signature: { method: "PGP", valid: true },
      encrypted: true,
    },
    {
      id: "m2",
      fromName: "Nordlicht Books",
      fromAddress: "news@nordlicht-books.example",
      to: ME,
      date: "08:15",
      subject: "Our picks for December",
      preview:
        "Long evenings, good books: six novels our booksellers could not put down this year.",
      body: newsletter(
        "Our picks for December",
        "Long evenings, good books: six novels our booksellers could not put down this year.",
        [
          "<b>The Salt Road</b> – a family saga along the old trade routes of the north.",
          "<b>Winter Light</b> – quiet, funny and warm; the perfect gift.",
        ],
      ),
      unread: true,
      remoteImages: true,
    },
    {
      id: "m3",
      ...MIA,
      to: ME,
      date: "Yesterday",
      subject: "Lunch on Thursday?",
      preview:
        "Are you free on Thursday at noon? The new place by the river is supposed to be good.",
      body: text(
        "Hi Anna,",
        "are you free on Thursday at noon? The new place by the river is supposed to be good.",
        "Mia",
      ),
    },
    {
      id: "m4",
      ...LUKAS,
      to: ME,
      date: "Mon",
      subject: "Photos from the opening",
      preview:
        "Here is the selection of photos from the opening, in full resolution.",
      body: text(
        "Hello Anna,",
        "here is the selection of photos from the opening, in full resolution. Feel free to use them on the website.",
        "Lukas",
      ),
      attachments: [{ name: "Opening-selection.zip", size: "48 MB" }],
      signature: { method: "S/MIME", valid: false },
    },
    {
      id: "m5",
      fromName: "City Utilities",
      fromAddress: "billing@city-utilities.example",
      to: ME,
      date: "3 Dec",
      subject: "Your invoice for November",
      preview:
        "Your invoice for November is attached. The amount will be debited on 15 December.",
      body: text(
        "Dear Ms Berg,",
        "your invoice for November is attached. The amount of 84.20 EUR will be debited on 15 December.",
        "City Utilities",
      ),
      attachments: [{ name: "Invoice-2026-11.pdf", size: "120 KB" }],
    },
  ],
  query: "invoice",
  results: [],
  noneQuery: "holiday photos 2019",
  compose: {
    to: [
      {
        name: "Jonas Weber",
        address: "jonas@weber-arch.example",
        hasKey: true,
      },
      {
        name: "Clara Hoffmann",
        address: "clara@hoffmann-tischlerei.example",
        hasKey: false,
      },
    ],
    cc: [
      {
        name: "Mia Schulz",
        address: "mia.schulz@mailbox.example",
        hasKey: true,
      },
    ],
    subject: "Re: Plans for the new studio",
    body: [
      "Hi Jonas,",
      "thank you, the plans look good. I have marked two small changes in the attached file; the colour proposals follow tomorrow.",
      "As soon as you agree, I will send everything to the joiner.",
    ],
    attachments: [{ name: "Floor-plan-v3-notes.pdf", size: "2.5 MB" }],
    signatures: ["Work", "Short"],
    signature: [
      "Anna Berg",
      "Berg Design · Interior architecture",
      "+49 30 1234567",
    ],
    savedAt: "09:51",
  },
};

const de: Sample = {
  customFolder: "Projekte",
  messages: [
    {
      id: "m1",
      ...JONAS,
      to: ME,
      date: "09:42",
      subject: "Pläne für das neue Atelier",
      preview:
        "Hallo Anna, anbei die überarbeiteten Grundrisse. Die Küche ist jetzt an der Nordwand, wie am Freitag besprochen.",
      body: text(
        "Hallo Anna,",
        "anbei die überarbeiteten Grundrisse. Die Küche ist jetzt an der Nordwand, wie am Freitag besprochen, und der Besprechungsraum bekommt das zweite Fenster.",
        "Kannst du bis Mittwoch auf die Farbvorschläge schauen? Dann kann der Tischler bestellen.",
        "Viele Grüße<br>Jonas",
      ),
      unread: true,
      attachments: [
        { name: "Grundriss-v3.pdf", size: "2,4 MB" },
        { name: "Farben.png", size: "860 KB" },
      ],
      signature: { method: "PGP", valid: true },
      encrypted: true,
    },
    {
      id: "m2",
      fromName: "Nordlicht Bücher",
      fromAddress: "news@nordlicht-books.example",
      to: ME,
      date: "08:15",
      subject: "Unsere Empfehlungen für Dezember",
      preview:
        "Lange Abende, gute Bücher: sechs Romane, die unsere Buchhändlerinnen dieses Jahr nicht aus der Hand legen konnten.",
      body: newsletter(
        "Unsere Empfehlungen für Dezember",
        "Lange Abende, gute Bücher: sechs Romane, die unsere Buchhändlerinnen dieses Jahr nicht aus der Hand legen konnten.",
        [
          "<b>Die Salzstraße</b> – eine Familiengeschichte entlang der alten Handelswege des Nordens.",
          "<b>Winterlicht</b> – leise, witzig und warm; das perfekte Geschenk.",
        ],
      ),
      unread: true,
      remoteImages: true,
    },
    {
      id: "m3",
      ...MIA,
      to: ME,
      date: "Gestern",
      subject: "Mittagessen am Donnerstag?",
      preview:
        "Hast du Donnerstag um zwölf Zeit? Das neue Lokal am Fluss soll gut sein.",
      body: text(
        "Hallo Anna,",
        "hast du Donnerstag um zwölf Zeit? Das neue Lokal am Fluss soll gut sein.",
        "Mia",
      ),
    },
    {
      id: "m4",
      ...LUKAS,
      to: ME,
      date: "Mo.",
      subject: "Fotos von der Eröffnung",
      preview:
        "Hier die Auswahl der Fotos von der Eröffnung, in voller Auflösung.",
      body: text(
        "Hallo Anna,",
        "hier die Auswahl der Fotos von der Eröffnung, in voller Auflösung. Du kannst sie gern auf der Website verwenden.",
        "Lukas",
      ),
      attachments: [{ name: "Eroeffnung-Auswahl.zip", size: "48 MB" }],
      signature: { method: "S/MIME", valid: false },
    },
    {
      id: "m5",
      fromName: "Stadtwerke",
      fromAddress: "billing@city-utilities.example",
      to: ME,
      date: "3. Dez.",
      subject: "Ihre Rechnung für November",
      preview:
        "Anbei Ihre Rechnung für November. Der Betrag wird am 15. Dezember abgebucht.",
      body: text(
        "Sehr geehrte Frau Berg,",
        "anbei Ihre Rechnung für November. Der Betrag von 84,20 EUR wird am 15. Dezember abgebucht.",
        "Ihre Stadtwerke",
      ),
      attachments: [{ name: "Rechnung-2026-11.pdf", size: "120 KB" }],
    },
  ],
  query: "Rechnung",
  results: [],
  noneQuery: "Urlaubsfotos 2019",
  compose: {
    to: [
      {
        name: "Jonas Weber",
        address: "jonas@weber-arch.example",
        hasKey: true,
      },
      {
        name: "Clara Hoffmann",
        address: "clara@hoffmann-tischlerei.example",
        hasKey: false,
      },
    ],
    cc: [
      {
        name: "Mia Schulz",
        address: "mia.schulz@mailbox.example",
        hasKey: true,
      },
    ],
    subject: "Re: Pläne für das neue Atelier",
    body: [
      "Hallo Jonas,",
      "danke, die Pläne sehen gut aus. Zwei kleine Änderungen habe ich in der angehängten Datei markiert; die Farbvorschläge folgen morgen.",
      "Sobald du einverstanden bist, schicke ich alles an den Tischler.",
    ],
    attachments: [{ name: "Grundriss-v3-Notizen.pdf", size: "2,5 MB" }],
    signatures: ["Arbeit", "Kurz"],
    signature: [
      "Anna Berg",
      "Berg Design · Innenarchitektur",
      "+49 30 1234567",
    ],
    savedAt: "09:51",
  },
};

// Search results: the invoice of the inbox and two older ones in the archive.
function withResults(
  sample: Sample,
  older: readonly {
    date: string;
    subject: string;
    preview: string;
    folder: string;
  }[],
): Sample {
  const invoice = sample.messages.find((m) => m.id === "m5");
  if (invoice === undefined) return sample;
  const results = [
    invoice,
    ...older.map((row, index) => ({
      ...invoice,
      ...row,
      id: `r${index}`,
      body: text(row.preview),
    })),
  ];
  return { ...sample, results };
}

export const SAMPLES: Readonly<Record<Language, Sample>> = {
  en: withResults(en, [
    {
      date: "4 Nov",
      subject: "Your invoice for October",
      preview: "Your invoice for October is attached.",
      folder: "Archive",
    },
    {
      date: "3 Oct",
      subject: "Your invoice for September",
      preview: "Your invoice for September is attached.",
      folder: "Archive",
    },
  ]),
  de: withResults(de, [
    {
      date: "4. Nov.",
      subject: "Ihre Rechnung für Oktober",
      preview: "Anbei Ihre Rechnung für Oktober.",
      folder: "Archiv",
    },
    {
      date: "3. Okt.",
      subject: "Ihre Rechnung für September",
      preview: "Anbei Ihre Rechnung für September.",
      folder: "Archiv",
    },
  ]),
};
