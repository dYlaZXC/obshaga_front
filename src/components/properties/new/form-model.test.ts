import { describe, expect, it } from "vitest";
import { emptyForm, isDrawable, newBuilding, parseRooms, toBuildingInput, toInput } from "./form-model";

describe("parseRooms", () => {
  it("reads room capacities however they are typed", () => {
    expect(parseRooms("2, 3,4")).toEqual([2, 3, 4]);
    expect(parseRooms("2+2 и 5")).toEqual([2, 2, 5]);
    expect(parseRooms("")).toEqual([]);
  });
});

describe("toInput", () => {
  it("turns typed text into numbers and prices every capacity in use", () => {
    const form = { ...emptyForm(), name: "Дом", prices: { 3: "41 000" } };
    const input = toInput(form);
    expect(input.buildings[0]).toMatchObject({ floors: 9, firstFloor: 2, entrances: 2, aptsPerFloor: 3, rooms: [2, 3, 4] });
    expect(input.prices).toEqual({ 2: 55_000, 3: 41_000, 4: 38_000 });
  });

  it("keeps an empty number as NaN so validation names the field", () => {
    expect(toBuildingInput({ ...newBuilding(0), floors: "" }).floors).toBeNaN();
  });
});

describe("newBuilding", () => {
  it("numbers the name and copies the shape of a building to duplicate", () => {
    const first = { ...newBuilding(0), floors: "12", address: "ул. А, 1" };
    const copy = newBuilding(1, first);
    expect(copy.name).toBe("Корпус 2");
    expect(copy.floors).toBe("12");
    expect(copy.key).not.toBe(first.key);
  });
});

describe("isDrawable", () => {
  it("skips buildings with numbers out of range", () => {
    expect(isDrawable(toBuildingInput(newBuilding(0)))).toBe(true);
    expect(isDrawable(toBuildingInput({ ...newBuilding(0), floors: "99" }))).toBe(false);
  });
});
