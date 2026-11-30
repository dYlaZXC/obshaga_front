import { describe, expect, it } from "vitest";
import type { DormData } from "@/lib/types";
import { computeAccount } from "./billing";
import { detectColumns, importResidents, OPENING_NOTE, parseCsv, parseDate, parseGender, parseMoney, planImport, sourceRows, templateCsv, type Cell } from "./import";

const TODAY = "2026-11-29";

/** One building, flats 1 (men, two 2-bed rooms) and 2 (women, one 2-bed room). */
function dorm(): DormData {
  return {
    version: 0, seededAt: TODAY,
    properties: [{ id: "p", name: "Дом", city: "Алматы" }],
    buildings: [{ id: "b", propertyId: "p", name: "Корпус 1", short: "К1", floors: 3, entrances: 1, aptsPerFloor: 1, address: "ул. Абая, 1" }],
    apartments: [{ id: "a1", buildingId: "b", entrance: 1, floor: 2, number: 1, gender: "m" }, { id: "a2", buildingId: "b", entrance: 1, floor: 3, number: 2, gender: "f" }],
    rooms: [
      { id: "r1", apartmentId: "a1", index: 1, capacity: 2, price: 60_000 },
      { id: "r2", apartmentId: "a1", index: 2, capacity: 2, price: 50_000 },
      { id: "r3", apartmentId: "a2", index: 1, capacity: 2, price: 60_000 },
    ],
    beds: ["r1", "r2", "r3"].flatMap((r) => [1, 2].map((i) => ({ id: `${r}-${i}`, roomId: r, index: i }))),
    residents: [], stays: [], bookings: [], payments: [], chats: [], blocks: [], cleaning: [], inventory: [],
  };
}

const HEADER = ["ФИО", "Телефон", "Квартира", "Комната", "Место", "Дата заселения", "Оплачено до", "Пол"];
function plan(rows: Cell[][], header: Cell[] = HEADER, data = dorm()) {
  const table = [header, ...rows];
  const mapping = detectColumns(header);
  return planImport(data, sourceRows(table, mapping), mapping, TODAY);
}

describe("reading cells", () => {
  it("finds columns by their usual names, each column once", () => {
    const m = detectColumns(["№", "Ф.И.О.", "Тел.", "Кв", "Дата заселения", "Дата выезда", "Оплачено до", "Задолженность", "Корпус"]);
    expect(m).toMatchObject({ fullName: 1, phone: 2, apartment: 3, checkIn: 4, checkOut: 5, paidUntil: 6, debt: 7, building: 8 });
  });

  it("understands dates, money and gender the way people type them", () => {
    expect(parseDate("01.09.2026")).toBe("2026-09-01");
    expect(parseDate("1/9/26")).toBe("2026-09-01");
    expect(parseDate("2026-09-01")).toBe("2026-09-01");
    expect(parseDate(new Date(Date.UTC(2026, 8, 1)))).toBe("2026-09-01");
    expect(parseDate(46266)).toBe("2026-09-01"); // Excel serial day
    expect(parseDate("31.02.2026")).toBeNull();
    expect(parseMoney("90 000 ₸")).toBe(90_000);
    expect([parseGender("Ж"), parseGender("муж"), parseGender("?")]).toEqual(["f", "m", null]);
  });

  it("reads a CSV saved by Excel, quotes and all, and the template reads back", () => {
    expect(parseCsv('﻿ФИО;Телефон\r\n"Ахметов; Марат";87012345678\r\n')).toEqual([["ФИО", "Телефон"], ["Ахметов; Марат", "87012345678"]]);
    const [header] = parseCsv(templateCsv());
    expect(Object.keys(detectColumns(header))).toEqual(expect.arrayContaining(["fullName", "phone", "apartment", "room", "bed", "checkIn", "paidUntil"]));
  });
});

describe("planImport", () => {
  it("places people: the given bed, else the first one free, never twice", () => {
    const p = plan([
      ["Ахметов Марат", "8 701 234 56 78", 1, 2, 2, "01.09.2026", "01.12.2026", ""],
      ["Касымов Руслан", "87011112233", 1, "", "", "01.10.2026", "", "М"],
      ["Ермеков Данияр", "87013334455", 1, "", "", "01.10.2026", "", "м"],
    ]);
    expect(p.problems).toEqual([]);
    expect(p.rows.map((r) => r.bedId)).toEqual(["r2-2", "r1-1", "r1-2"]);
    expect(p.rows[0]).toMatchObject({ phone: "+7 701 234 56 78", gender: "m", monthlyPrice: 50_000, paid: 150_000 });
  });

  it("explains what is wrong with each row and keeps the good ones", () => {
    const p = plan([
      ["", "87011112233", 1, "", "", "01.09.2026", "", ""],
      ["Сапарова Айгерим", "87011112233", 1, "", "", "01.09.2026", "", "Ж"],
      ["Нурланова Жанна", "123", 2, "", "", "01.09.2026", "", ""],
      ["Бекова Дана", "87015556677", 9, "", "", "01.09.2026", "", ""],
      ["Ким Алина", "87017778899", 2, "", "", "завтра", "", ""],
      ["Ли Анна", "87019990011", 2, "", "", "01.12.2027", "", ""],
      ["Сон Ми", "87010000001", 2, "", "", "01.09.2026", "", ""],
    ]);
    expect(p.problems.map((x) => [x.line, x.message])).toEqual([
      [2, "нет ФИО"],
      [3, "квартира 1 мужская"],
      [4, "телефон «123» не похож на казахстанский мобильный"],
      [5, "в Корпус 1 нет квартиры 9"],
      [6, "не понимаю дату заселения «завтра»"],
      [7, "заселение в будущем — оформите бронь"],
    ]);
    expect(p.rows.map((r) => r.line)).toEqual([8]);
  });

  it("turns «оплачено до» or a debt into the money already paid; without either assumes no debt", () => {
    const withDebt = plan([["Ахметов Марат", "87012345678", 1, 1, 1, "29.09.2026", "", ""]].map((r) => [...r.slice(0, 6), "", 30_000]),
      ["ФИО", "Телефон", "Квартира", "Комната", "Место", "Дата заселения", "Оплачено до", "Долг"]);
    // 3 months due (29 Sep, 29 Oct, 29 Nov) × 60 000, 30 000 still owed
    expect(withDebt.rows[0].paid).toBe(150_000);
    const assumed = plan([["Ахметов Марат", "87012345678", 1, "", "", "29.09.2026"]], ["ФИО", "Телефон", "Квартира", "Комната", "Место", "Дата заселения"]);
    expect(assumed.isPaymentAssumed).toBe(true);
    expect(assumed.rows[0].paid).toBe(180_000);
  });
});

describe("importResidents", () => {
  const ctx = { today: TODAY, now: `${TODAY}T10:00:00`, id: (() => { let n = 0; return () => `id${++n}`; })(), actor: "Айгерим" };

  it("saves residents, stays and one opening payment each, out of the cash reports", () => {
    const data = dorm();
    const { rows } = plan([["Ахметов Марат", "87012345678", 1, 1, 1, "29.09.2026", "29.11.2026", ""]]);
    const next = importResidents(data, { rows }, ctx);
    expect(next.residents).toHaveLength(1);
    expect(next.stays[0]).toMatchObject({ bedId: "r1-1", checkIn: "2026-09-29", source: "organization", createdBy: "Импорт · Айгерим" });
    expect(next.payments[0]).toMatchObject({ amount: 120_000, method: "internal", note: OPENING_NOTE });
    // paid two of three months: one month of debt
    expect(computeAccount(next.stays[0], next.payments, TODAY).debt).toBe(60_000);
  });

  it("all or nothing: a bad row stops the import and says which", () => {
    const data = dorm();
    const { rows } = plan([["Ахметов Марат", "87012345678", 1, 1, 1, "01.09.2026", "", ""]]);
    const twice = [rows[0], { ...rows[0], line: 3, phone: "+7 701 000 00 00" }];
    expect(() => importResidents(data, { rows: twice }, ctx)).toThrow(/^Строка 3: Место занято/);
    expect(data.stays).toEqual([]);
  });
});

describe("import safety", () => {
  const ctx = { today: TODAY, now: `${TODAY}T10:00:00`, id: (() => { let n = 0; return () => `s${++n}`; })(), actor: "А" };

  it("a past check-out is history, and the next person on that bed fits", () => {
    const { rows, problems } = plan(
      [["Ахметов Марат", "87012345678", 1, 1, 1, "01.01.2026", "", "", "01.06.2026"], ["Касымов Руслан", "87011112233", 1, 1, 1, "10.06.2026", "", "", ""]],
      ["ФИО", "Телефон", "Квартира", "Комната", "Место", "Дата заселения", "Оплачено до", "Пол", "Дата выезда"],
    );
    expect(problems).toEqual([]);
    const next = importResidents(dorm(), { rows }, ctx);
    expect(next.stays.map((s) => s.endedAt)).toEqual(["2026-06-01", null]);
  });

  it("a second import of people who already live here is refused", () => {
    const { rows } = plan([["Ахметов Марат", "87012345678", 1, "", "", "01.09.2026", "", ""]]);
    const once = importResidents(dorm(), { rows }, ctx);
    const again = plan([["Ахметов Марат", "87012345678", 1, "", "", "01.09.2026", "", ""]], HEADER, once);
    expect(again.problems.map((p) => p.message)).toEqual(["жилец с этим телефоном уже живёт в общежитии"]);
  });
});
