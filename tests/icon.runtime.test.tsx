import { afterEach, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Icon } from "../components/ui/Icon";

afterEach(cleanup);

it("draws the login controls without text or a downloaded icon font", () => {
  const names = ["shield_person", "person", "lock", "login", "arrow_drop_down"];
  const { container } = render(<>{names.map((name) => <Icon key={name} name={name} />)}</>);
  const icons = [...container.querySelectorAll<HTMLElement>(".material-symbols-rounded")];
  expect(icons.map((icon) => icon.dataset.symbol)).toEqual(names);
  const paths = icons.map((icon) => {
    expect(icon.getAttribute("aria-hidden")).toBe("true");
    expect(icon.textContent).toBe("");
    return icon.querySelector("svg path")?.getAttribute("d");
  });
  expect(paths.every(Boolean)).toBe(true);
  expect(new Set(paths).size).toBe(names.length);
});

it("uses the filled variant and a safe glyph for an unknown name", () => {
  const { container } = render(<>
    <Icon name="shield_person" />
    <Icon name="shield_person" filled />
    <Icon name="help" />
    <Icon name="__proto__" />
    <Icon name="expand_more" />
  </>);
  const paths = [...container.querySelectorAll("svg path")].map((path) => path.getAttribute("d"));
  expect(paths).toHaveLength(5);
  expect(paths[0]).not.toBe(paths[1]);
  expect(paths[2]).toBe(paths[3]);
  expect(paths[4]).not.toBe(paths[2]);
});
