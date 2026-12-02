/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MobileProfileContact } from "@/components/experts/MobileProfileContact";

test("does not offer contact for empty or invalid public contact methods", () => {
  render(
    <MobileProfileContact
      phone="invalid"
      inquiry={{ label: "연락", url: "javascript:alert(1)" }}
      externalLinks={[{ label: "외부 링크", url: "javascript:alert(1)" }]}
    />,
  );
  expect(screen.queryByRole("button", { name: "contact" })).toBeNull();
});

test.each([
  {
    name: "opening mobile contact reveals valid phone and email links",
    contact: { phone: "02-000-0000", email: "profile@example.test" },
    hrefs: ["tel:020000000", "mailto:profile%40example.test"],
  },
  {
    name: "a profile with only external links still offers contact",
    contact: {
      externalLinks: [
        { label: "블로그", kind: "blog", url: "https://example.test/blog" },
        { label: "외부 링크", url: "javascript:alert(1)" },
      ],
    },
    hrefs: ["https://example.test/blog"],
  },
])("$name", ({ contact, hrefs }) => {
  const original = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "showModal",
  );
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  try {
    render(<MobileProfileContact {...contact} />);
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "contact" }));
    const links = within(
      screen.getByRole("dialog", { name: "contact" }),
    ).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(hrefs);
  } finally {
    if (original)
      Object.defineProperty(HTMLDialogElement.prototype, "showModal", original);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  }
});
