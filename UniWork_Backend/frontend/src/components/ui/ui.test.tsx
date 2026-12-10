import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { stampInfo, type StampStatus } from "../../services/statuses";
import Button, { ButtonLink } from "./Button";
import Card from "./Card";
import EmptyState from "./EmptyState";
import Input, { TextArea } from "./Input";
import Stamp from "./Stamp";
import Tag from "./Tag";

const html = (node: React.ReactNode) => renderToStaticMarkup(<>{node}</>);

describe("Stamp", () => {
  const expected: Record<StampStatus, { text: string; tone: string }> = {
    pending: { text: "Ariza yuborildi", tone: "amber" },
    accepted: { text: "Qabul qilindi", tone: "green" },
    rejected: { text: "Rad etildi", tone: "red" },
    withdrawn: { text: "Qaytarib olindi", tone: "ink" },
    completed: { text: "Bajarildi", tone: "green" },
  };

  for (const [status, { text, tone }] of Object.entries(expected) as [StampStatus, { text: string; tone: string }][]) {
    it(`shows "${text}" in ${tone} for ${status}`, () => {
      const markup = html(<Stamp status={status} />);
      expect(markup).toContain(`>${text}<`);
      expect(markup).toContain(`stamp-${tone}`);
      expect(markup).toContain(`data-tone="${tone}"`);
    });
  }

  it("covers every status in statuses.ts", () => {
    expect(Object.keys(expected).sort()).toEqual(Object.keys(stampInfo).sort());
  });

  it("plays and announces only when animate is set", () => {
    const still = html(<Stamp status="accepted" />);
    expect(still).not.toContain("stamp-animate");
    expect(still).not.toContain('role="status"');

    const fresh = html(<Stamp status="accepted" animate />);
    expect(fresh).toContain("stamp-animate");
    expect(fresh).toContain('role="status"');
  });

  it("accepts a custom label", () => {
    expect(html(<Stamp status="pending" label="Yuborildi" />)).toContain(">Yuborildi<");
  });
});

describe("Button", () => {
  it("maps variants to classes and defaults to type=button", () => {
    const markup = html(
      <>
        <Button>A</Button>
        <Button variant="accent">B</Button>
        <Button variant="secondary">C</Button>
        <Button variant="danger">D</Button>
      </>,
    );
    expect(markup).toContain('<button type="button" class="btn btn-primary">A</button>');
    expect(markup).toContain("btn btn-accent");
    expect(markup).toContain("btn btn-secondary");
    expect(markup).toContain("btn btn-danger");
  });

  it("supports submit, icon-only and extra classes", () => {
    const markup = html(<Button type="submit" iconOnly aria-label="Yangilash" className="x">R</Button>);
    expect(markup).toContain('type="submit"');
    expect(markup).toContain("btn-icon");
    expect(markup).toContain(" x");
    expect(markup).toContain('aria-label="Yangilash"');
  });

  it("renders a router link styled as a button", () => {
    const markup = html(
      <MemoryRouter>
        <ButtonLink to="/tasks" variant="accent">Topshiriqlar</ButtonLink>
      </MemoryRouter>,
    );
    expect(markup).toContain('href="/tasks"');
    expect(markup).toContain("btn btn-accent");
  });
});

describe("Card and Tag", () => {
  it("renders a sheet, lifting only when interactive", () => {
    expect(html(<Card as="article">x</Card>)).toBe('<article class="sheet">x</article>');
    expect(html(<Card interactive>x</Card>)).toContain('class="sheet sheet-hover"');
  });

  it("renders tag tones", () => {
    expect(html(<Tag>Dizayn</Tag>)).toBe('<span class="tag">Dizayn</span>');
    expect(html(<Tag tone="red">2 kun</Tag>)).toContain('class="tag tag-red"');
  });
});

describe("Input", () => {
  it("ties the label to the input and describes errors", () => {
    const markup = html(<Input id="email" label="Email" error="Noto'g'ri" />);
    expect(markup).toContain('<label class="field-label" for="email">Email</label>');
    expect(markup).toContain('id="email"');
    expect(markup).toContain('aria-invalid="true"');
    expect(markup).toContain('aria-describedby="email-error"');
    expect(markup).toContain("Noto&#x27;g&#x27;ri");
  });

  it("uses the hint when there is no error and renders a trailing control", () => {
    const markup = html(<Input id="p" label="Parol" hint="Kamida 8 ta belgi" trailing={<button>k</button>} />);
    expect(markup).toContain('aria-describedby="p-hint"');
    expect(markup).toContain("has-trailing");
    expect(markup).toContain("field-trailing");
  });

  it("renders a textarea field", () => {
    const markup = html(<TextArea id="cl" label="Xat" />);
    expect(markup).toContain('<textarea id="cl" class="input textarea"');
  });
});

describe("EmptyState", () => {
  it("shows title, text and action", () => {
    const markup = html(<EmptyState title="Hech narsa yo'q" action={<button>Tozalash</button>}>Matn</EmptyState>);
    expect(markup).toContain("<h3>Hech narsa yo&#x27;q</h3>");
    expect(markup).toContain("Matn");
    expect(markup).toContain("Tozalash");
    expect(markup).not.toContain('role="alert"');
  });

  it("announces the error tone", () => {
    expect(html(<EmptyState title="Xato" tone="error" />)).toContain('role="alert"');
  });
});
