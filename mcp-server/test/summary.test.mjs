// The text summary an assistant reads per card: card_index, price basis and the review hint.
import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize, summarizeCard } from "../dist/summary.js";

const base = {
  name: "Gallopa",
  tcg: "pokemon",
  set: { name: "Silver Tempest", ptcgo_code: "SIT", number: "189" },
  cardmarket_id: 682000,
  prices: { cardmarket: { trend: 1.2, currency: "EUR" } },
  confidence: 0.85,
};

test("an older response without card_index, review or price_basis still reads cleanly", () => {
  const line = summarizeCard(base, 0);
  assert.match(line, /^1\. Gallopa \| Silver Tempest \(SIT\) #189/);
  assert.match(line, /trend 1\.2 EUR \|/);
  assert.doesNotMatch(line, /undefined|null|review|card_index/);
});

test("card_index, a non-normal price basis and the review hint with the correction request_id", () => {
  const card = {
    ...base,
    card_index: 2,
    reverse_holo: true,
    price_basis: "reverse_holo",
    review: { needed: true, reasons: ["low_confidence"], search: { card_index: 2, tcg: "pokemon", q: "Gallopa" } },
  };
  const text = summarize({ request_id: "req_1", correction: { request_id: "req_fix" }, count: 1, cards: [card] });
  const line = text.split("\n")[1];
  assert.match(line, /^1\. \(card_index 2\) Gallopa/);
  assert.match(line, /trend 1\.2 EUR \(reverse holo price\)/);
  assert.match(line, /review needed: low confidence; to fix: search_cards with request_id req_fix, card_index 2, q "Gallopa" \(free\)/);
  assert.match(line, /then correct_card/);
});

test("special version without its own price; review without a search body; no hint when not needed", () => {
  const special = summarizeCard(
    { ...base, special_variant: "Pokeball", price_basis: "special_variant", prices: { cardmarket: { trend: null } }, review: { needed: true, reasons: ["variant_price_missing"], search: null } },
    0,
  );
  assert.match(special, /Pokeball/);
  assert.match(special, /no Pokeball price on Cardmarket/);
  assert.match(special, /review needed: variant price missing$/);
  const fine = summarizeCard({ ...base, price_basis: "normal", review: { needed: false, reasons: [], search: null } }, 0);
  assert.doesNotMatch(fine, /review|price\)/);
});

test("reasons already shown elsewhere on the line are not repeated", () => {
  const line = summarizeCard(
    { ...base, tcg: "yugioh", print_unconfirmed: true, review: { needed: true, reasons: ["print_unconfirmed", "low_confidence"], search: { card_index: 0, q: "Gallopa" } } },
    0,
    "req_9",
  );
  assert.match(line, /unconfirmed: print/);
  assert.match(line, /review needed: low confidence;/);
  assert.equal(line.match(/print/g).length, 1);
});

test("a basketball card reads like a football card: player, release, parallel pick, no price", () => {
  const card = {
    name: "Victor Wembanyama",
    tcg: "basketball",
    card_id: "bk-1f2-9c",
    set: { name: "2023-24 Panini Prizm Basketball", number: "136" },
    subset: "Base",
    teams: ["San Antonio Spurs"],
    rookie: true,
    sure: false,
    parallel: { pick: { name: "Silver Prizm", print_run: null }, candidates: [], serial_number: null },
    prices: null,
    alternatives: [{ card_id: "bk-1f3-0a" }, { card_id: "bk-1f4-0b" }],
    review: { needed: true, reasons: ["not_sure", "parallel_unconfirmed"], search: null },
    card_index: 2,
  };
  assert.equal(
    summarizeCard(card, 2, "req_bk"),
    "3. (card_index 2) Victor Wembanyama | 2023-24 Panini Prizm Basketball #136 | Base | San Antonio Spurs | rookie | parallel Silver Prizm (suggested, confirm it) | not sure, check the alternatives | 2 alternatives | no price yet | review needed: parallel unconfirmed",
  );
});

test("a wrestling card reads like a football card: ring name, release, brand, open parallel, no price", () => {
  const card = {
    name: "Cody Rhodes",
    tcg: "wrestling",
    card_id: "wr-3b1-7e",
    set: { name: "2023 Panini Prizm WWE", number: "88" },
    season: "2023",
    subset: "Base",
    teams: ["SmackDown"],
    rookie: false,
    sure: true,
    parallel: { pick: null, candidates: [{ name: "Silver Prizm", print_run: null }, { name: "Base", print_run: null }], serial_number: null },
    prices: null,
    alternatives: [],
    card_index: 0,
  };
  assert.equal(
    summarizeCard(card, 0, "req_wr"),
    "1. (card_index 0) Cody Rhodes | 2023 Panini Prizm WWE #88 | Base | SmackDown | parallel unsure: Silver Prizm, Base | no price yet",
  );
});

test("an American football college card names its league: NCAA after the college", () => {
  const card = {
    name: "Cam Ward",
    tcg: "american_football",
    card_id: "af-x12-3q",
    set: { name: "2025 Panini Donruss Football", number: "301" },
    season: "2025",
    subset: "College Legends",
    teams: ["Miami Hurricanes"],
    league: "NCAA",
    rookie: false,
    sure: false,
    parallel: { pick: null, candidates: [{ name: "Press Proof Silver", print_run: null }, { name: "Base", print_run: null }], serial_number: null },
    prices: null,
    alternatives: [{ card_id: "af-x12-3r" }],
    card_index: 0,
  };
  assert.equal(
    summarizeCard(card, 0, "req_af"),
    "1. (card_index 0) Cam Ward | 2025 Panini Donruss Football #301 | College Legends | Miami Hurricanes | NCAA | parallel unsure: Press Proof Silver, Base | not sure, check the alternatives | 1 alternatives | no price yet",
  );
});
