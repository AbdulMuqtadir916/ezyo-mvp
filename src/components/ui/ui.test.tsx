import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Input } from "./input";

describe("cn", () => {
  it("keeps a text size next to a text colour", () => {
    expect(cn("text-label-lg", "text-on-primary")).toBe(
      "text-label-lg text-on-primary",
    );
  });

  it("lets a later text size win", () => {
    expect(cn("text-label-lg", "text-body-md")).toBe("text-body-md");
  });
});

describe("Button", () => {
  it("does not submit a form unless asked to", () => {
    expect(renderToStaticMarkup(<Button>Save</Button>)).toContain(
      'type="button"',
    );
  });

  it("is marked busy and disabled while loading", () => {
    const html = renderToStaticMarkup(<Button loading>Place order</Button>);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain("Place order");
  });

  it("does not submit a form while loading", () => {
    const element = Button({ loading: true, type: "submit", children: "Pay" });
    let prevented = false;
    element.props.onClick({ preventDefault: () => (prevented = true) });
    expect(prevented).toBe(true);
  });
});

describe("Input", () => {
  it("links the label and the error to the field", () => {
    const html = renderToStaticMarkup(
      <Input id="phone" label="Mobile number" error="Enter 10 digits" />,
    );
    expect(html).toContain('for="phone"');
    expect(html).toContain('aria-describedby="phone-error"');
    expect(html).toContain('id="phone-error"');
  });
});
