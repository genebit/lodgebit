import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// The new-booking form is a three-step Stepper (Guest, Stay, Payment). Read-only: no test
// here saves a booking (the only save attempt fails client-side validation first).
describe('booking form steps', { session: 'admin' }, () => {
  test('jumps to any step from the stepper', async ({ app, screen }) => {
    await app.open('/admin/bookings/new');

    await screen.getByRole('list', { name: 'Booking steps' }).getByRole('button', { name: /Payment/ }).tap();
    await expect(screen.getByRole('heading', { name: 'Payment & status' })).toBeVisible();
    await expect(screen.getByText('Balance')).toBeVisible();

    await screen.getByRole('list', { name: 'Booking steps' }).getByRole('button', { name: /Stay/ }).tap();
    await expect(screen.getByRole('heading', { name: 'Stay' })).toBeVisible();
    await expect(screen.getByRole('grid').first()).toBeVisible();
  });

  test('picks the stay on the inline calendar and counts the nights', async ({ app, screen, browser }) => {
    await app.open('/admin/bookings/new');
    await screen.getByRole('list', { name: 'Booking steps' }).getByRole('button', { name: /Stay/ }).tap();

    const days = browser.locator('[role="grid"] [role="gridcell"] button:not([disabled])');
    await days.nth(10).click();
    await days.nth(12).click();

    await expect(screen.getByText('2 nights')).toBeVisible();
    await expect(screen.getByRole('button', { name: 'Clear dates' })).toBeVisible();
  });

  test('opens the first step with an error when saving an incomplete booking', async ({ app, screen }) => {
    await app.open('/admin/bookings/new');
    await screen.getByRole('list', { name: 'Booking steps' }).getByRole('button', { name: /Payment/ }).tap();

    await screen.getByRole('button', { name: 'Create Booking' }).tap();

    await expect(screen.getByRole('heading', { name: 'Guest' })).toBeVisible();
    await expect(screen.getByText('Select a unit')).toBeVisible();
  });
});

describe('guest suggestions', { session: 'admin' }, () => {
  test('suggests a past guest by part of the name and fills the guest fields', async ({ app, screen, browser }) => {
    await app.open('/admin/bookings/new');
    // Any existing guest works; read one so the test does not depend on specific data.
    const pastName = await browser.evaluate(async () => {
      const res = await fetch('/api/bookings');
      const rows = (await res.json()) as { guest_name: string }[];
      return rows.find((r) => r.guest_name.trim().length >= 3)?.guest_name.trim() ?? '';
    });
    expect(pastName).not.toBe('');
    const firstWord = pastName.split(/\s+/)[0].toLowerCase();

    await screen.getByRole('textbox', 'Guest Name Required').fill(firstWord);

    const suggestions = screen.getByRole('region', { name: 'Past guests with a similar name' });
    const pastGuest = suggestions.getByRole('button', { name: new RegExp(pastName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') });
    await expect(pastGuest.first()).toBeVisible();
    await pastGuest.first().tap();

    await expect(screen.getByRole('textbox', 'Guest Name Required')).not.toHaveValue(firstWord);
    await expect(suggestions).toBeHidden();
  });
});

describe('booking form actions', { session: 'admin' }, () => {
  test('keeps one primary action: Next until the last step, then Create Booking', async ({ app, screen }) => {
    await app.open('/admin/bookings/new');
    await expect(screen.getByRole('button', { name: 'Cancel' })).toBeVisible();
    await expect(screen.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
    await expect(screen.getByRole('button', { name: 'Create Booking' })).toBeHidden();

    await screen.getByRole('list', { name: 'Booking steps' }).getByRole('button', { name: /Payment/ }).tap();
    await expect(screen.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
    await expect(screen.getByRole('button', { name: 'Create Booking' })).toBeVisible();
    await expect(screen.getByRole('button', { name: 'Next', exact: true })).toBeHidden();
  });
});

describe('amount inputs', { session: 'admin' }, () => {
  test('format amounts with commas and two decimals and ask for the decimal keypad', async ({ app, screen, browser }) => {
    await app.open('/admin/bookings/new');
    await screen.getByRole('list', { name: 'Booking steps' }).getByRole('button', { name: /Payment/ }).tap();

    const total = screen.getByRole('textbox', 'Total Amount');
    await expect(total).toHaveAttribute('inputmode', 'decimal');
    // No value until typed or calculated: just the placeholder.
    await expect(total).toHaveValue('');
    await expect(total).toHaveAttribute('placeholder', '0.00');

    await total.fill('1234567.891');
    await expect(total).toHaveValue('1,234,567.89');

    const paid = screen.getByRole('textbox', 'Amount Paid');
    await paid.fill('1000');
    await expect(paid).toHaveValue('1,000');
    await total.tap(); // blur Amount Paid
    await expect(paid).toHaveValue('1,000.00');
    await expect(screen.getByText('₱1,233,567.89')).toBeVisible(); // balance
  });

  test('colors the Required marker on field labels red', async ({ app, browser }) => {
    await app.open('/admin/bookings/new');
    const colors = await browser.evaluate(() => {
      const label = [...document.querySelectorAll('label')].find((l) => l.textContent?.startsWith('Guest Name'))!;
      const marker = label.querySelector(':scope > span')!;
      const probe = document.createElement('span');
      probe.style.color = 'var(--color-text-error)';
      label.parentElement!.append(probe); // same theme scope as the label
      const expected = getComputedStyle(probe).color;
      probe.remove();
      return { marker: getComputedStyle(marker).color, expected, text: marker.textContent };
    });
    expect(colors.text).toContain('Required');
    expect(colors.marker).toBe(colors.expected);
  });
});

describe('booked days', { session: 'admin' }, () => {
  test('disables days inside another stay of the selected unit', async ({ app, screen, browser }) => {
    await app.open('/admin/bookings/new');
    // A live stay of at least two nights that starts this month or later (the calendar opens
    // on the current month and is walked forward to it).
    const stay = await browser.evaluate(async () => {
      const rows = (await (await fetch('/api/bookings')).json()) as {
        guest_name: string; status: string; check_in: string; check_out: string; units: { name: string } | null;
      }[];
      const today = new Date();
      const monthStart = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
      const pick = rows.find((b) => {
        const nights = (Date.parse(b.check_out) - Date.parse(b.check_in)) / 86_400_000;
        return b.status !== 'cancelled' && b.units && nights >= 2 && b.check_in.slice(0, 10) >= monthStart;
      });
      return pick ? { unit: pick.units!.name, checkIn: pick.check_in.slice(0, 10), guest: pick.guest_name } : null;
    });
    test.skip(!stay, 'needs a live stay of 2+ nights from this month on');

    await screen.getByRole('combobox', 'Unit Required').tap();
    await screen.getByRole('option', { name: stay!.unit, exact: true }).tap();
    await screen.getByRole('list', { name: 'Booking steps' }).getByRole('button', { name: /Stay/ }).tap();
    await expect(screen.getByText(/Greyed-out days are nights already booked/)).toBeVisible();

    const [y, m, d] = stay!.checkIn.split('-').map(Number);
    const inside = new Date(y, m - 1, d + 1);
    const label = inside.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const today = new Date();
    const months = (inside.getFullYear() - today.getFullYear()) * 12 + inside.getMonth() - today.getMonth();
    for (let i = 0; i < months; i++) await screen.getByRole('button', { name: 'Next month' }).tap();

    const state = await browser.evaluate((needle: string) => {
      const cell = [...document.querySelectorAll('[role="grid"] [aria-label], [role="grid"] button')]
        .find((el) => (el.getAttribute('aria-label') ?? '').includes(needle));
      return cell ? { html: cell.outerHTML.slice(0, 300), disabled: (cell as HTMLButtonElement).disabled || cell.getAttribute('aria-disabled') === 'true' } : null;
    }, label);
    expect(state?.disabled).toBe(true);
    // Its check-in day is a booked night too, so it cannot start a stay.
    const checkInDisabled = await browser.evaluate((ymd: string) => {
      const el = document.querySelector(`[role="grid"] [data-date="${ymd}"]`);
      return el?.getAttribute('aria-disabled') === 'true';
    }, stay!.checkIn);
    expect(checkInDisabled).toBe(true);

    // Who occupies them: the stay is listed under the calendar for the months on screen.
    const booked = screen.getByRole('region', { name: /^Booked in / });
    await expect(booked.getByText(stay!.guest, { exact: true }).first()).toBeVisible();
  });
});

describe('pax stepper', { session: 'admin' }, () => {
  test('adds and removes guests with the side buttons, never below one', async ({ app, screen, browser }) => {
    await app.open('/admin/bookings/new');
    const input = browser.locator('input[inputmode="numeric"]').first();
    const remove = screen.getByRole('button', { name: 'Remove a guest' });

    await expect(input).toHaveValue('1');
    await expect(remove).toBeDisabled();

    await screen.getByRole('button', { name: 'Add a guest' }).tap();
    await screen.getByRole('button', { name: 'Add a guest' }).tap();
    await expect(input).toHaveValue('3');

    await remove.tap();
    await expect(input).toHaveValue('2');
    await expect(remove).toBeEnabled();
    await app.screenshot('pax-stepper');
  });
});

describe('booking created summary', { session: 'admin' }, () => {
  // The create request is answered in the page by a fetch stub, so nothing is written to the
  // live database. The stub is installed and checked before the form is submitted.
  test('shows the summary after Create Booking, and New booking starts over', async ({ app, screen, browser }) => {
    await app.open('/admin/bookings/new');
    const installed = await browser.evaluate(() => {
      const w = window as unknown as { __createCalls: number; fetch: typeof fetch };
      const real = window.fetch.bind(window);
      w.__createCalls = 0;
      window.fetch = async (input, init) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (url.endsWith('/api/bookings') && init?.method === 'POST') {
          w.__createCalls += 1;
          const body = JSON.parse(String(init.body));
          return new Response(JSON.stringify({ id: '00000000-0000-4000-8000-000000000000', ...body }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return real(input, init);
      };
      return w.__createCalls === 0;
    });
    expect(installed).toBe(true);

    await screen.getByRole('combobox', 'Unit Required').tap();
    await screen.getByRole('option').first().tap();
    await screen.getByRole('textbox', 'Guest Name Required').fill('Overlay Test Guest');
    await screen.getByRole('button', { name: 'Next', exact: true }).tap();

    // Six months ahead, clear of real stays: pick two open days two apart.
    for (let i = 0; i < 6; i++) await screen.getByRole('button', { name: 'Next month' }).tap();
    const days = browser.locator('[role="grid"] [role="gridcell"] button:not([disabled]):not([aria-disabled="true"])');
    await days.nth(8).click();
    await days.nth(10).click();
    await screen.getByRole('button', { name: 'Next', exact: true }).tap();

    await screen.getByRole('textbox', 'Total Amount').fill('2500');
    await screen.getByRole('button', { name: 'Create Booking' }).tap();

    const summary = screen.getByRole('dialog', { name: 'Overlay Test Guest' });
    await expect(summary).toBeVisible();
    await expect(summary.getByText('Booking created')).toBeVisible();
    await expect(summary.getByText('₱2,500.00')).toBeVisible();
    await expect(summary.getByRole('button', { name: 'View booking' })).toBeFocused();
    await app.screenshot('booking-created');

    await summary.getByRole('button', { name: 'New booking' }).tap();
    await expect(screen.getByRole('dialog')).toBeHidden();
    await expect(screen.getByRole('textbox', 'Guest Name Required')).toHaveValue('');
    expect(await browser.evaluate(() => (window as unknown as { __createCalls: number }).__createCalls)).toBe(1);
  });
});

describe('automatic total', { session: 'admin' }, () => {
  test('fills the total from the unit rate and nights, and can go back to it after an edit', async ({ app, screen, browser }) => {
    await app.open('/admin/bookings/new');
    const unit = await browser.evaluate(async () => {
      const units = (await (await fetch('/api/units')).json()) as { name: string; price_per_night: number | null }[];
      return units.find((u) => u.price_per_night) ?? null;
    });
    test.skip(!unit, 'needs a unit with a nightly rate');

    await screen.getByRole('combobox', 'Unit Required').tap();
    await screen.getByRole('option', { name: unit!.name, exact: true }).tap();
    await screen.getByRole('list', { name: 'Booking steps' }).getByRole('button', { name: /Stay/ }).tap();
    // Six months ahead, clear of real stays: two nights.
    for (let i = 0; i < 6; i++) await screen.getByRole('button', { name: 'Next month' }).tap();
    const days = browser.locator('[role="grid"] [role="gridcell"] button:not([disabled]):not([aria-disabled="true"])');
    await days.nth(8).click();
    await days.nth(10).click();
    await screen.getByRole('list', { name: 'Booking steps' }).getByRole('button', { name: /Payment/ }).tap();

    const expected = (unit!.price_per_night! * 2).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const total = screen.getByRole('textbox', 'Total Amount');
    await expect(total).toHaveValue(expected);
    await expect(screen.getByText(/× 2 nights, from the unit's nightly rate/)).toBeVisible();
    await expect(screen.getByRole('textbox', 'Amount Paid')).toHaveValue('');

    await total.fill('1234');
    await screen.getByRole('textbox', 'Amount Paid').tap();
    await expect(screen.getByText(/^Calculated: /)).toBeVisible();
    await screen.getByRole('button', { name: 'Use calculated' }).tap();
    await expect(total).toHaveValue(expected);
  });
});

describe('stay check-out limits', { session: 'admin' }, () => {
  test('after picking a check-in, allows check-out up to the morning of the next booking', async ({ app, screen, browser }) => {
    await app.open('/admin/bookings/new');
    // A live stay of 2+ nights from this month on, starting on day 3 or later, whose unit has
    // the two nights before it free: those make the check-in we pick.
    const plan = await browser.evaluate(async () => {
      const rows = (await (await fetch('/api/bookings')).json()) as {
        status: string; check_in: string; check_out: string; unit_id: string; units: { name: string } | null;
      }[];
      const live = rows.filter((b) => b.status !== 'cancelled');
      const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const shift = (s: string, n: number) => { const [y, m, d] = s.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); };
      const booked = (unit: string, night: string) =>
        live.some((b) => b.unit_id === unit && b.check_in.slice(0, 10) <= night && night < b.check_out.slice(0, 10));
      const today = new Date();
      const monthStart = ymd(new Date(today.getFullYear(), today.getMonth(), 1));
      for (const b of live) {
        const ci = b.check_in.slice(0, 10);
        const nights = (Date.parse(b.check_out) - Date.parse(b.check_in)) / 86_400_000;
        if (!b.units || nights < 2 || ci < monthStart || Number(ci.slice(8)) < 3) continue;
        const anchor = shift(ci, -2);
        if (booked(b.unit_id, anchor) || booked(b.unit_id, shift(ci, -1))) continue;
        return { unit: b.units.name, anchor, checkIn: ci, inside: shift(ci, 1) };
      }
      return null;
    });
    test.skip(!plan, 'needs a 2+ night stay with two free nights before it');

    await screen.getByRole('combobox', 'Unit Required').tap();
    await screen.getByRole('option', { name: plan!.unit, exact: true }).tap();
    await screen.getByRole('list', { name: 'Booking steps' }).getByRole('button', { name: /Stay/ }).tap();
    await expect(screen.getByText(/Greyed-out days are nights already booked/)).toBeVisible();
    const [y, m] = plan!.checkIn.split('-').map(Number);
    const today = new Date();
    const months = (y - today.getFullYear()) * 12 + (m - 1) - today.getMonth();
    for (let i = 0; i < months; i++) await screen.getByRole('button', { name: 'Next month' }).tap();

    const disabled = (ymd: string) =>
      browser.evaluate((d: string) => document.querySelector(`[role="grid"] [data-date="${d}"]`)?.getAttribute('aria-disabled') === 'true', ymd);
    expect(await disabled(plan!.checkIn)).toBe(true);

    await browser.locator(`[role="grid"] [data-date="${plan!.anchor}"]`).first().click();
    // Check-out on the next booking's check-in morning is fine; the night after is not.
    await expect.poll(() => disabled(plan!.checkIn)).toBe(false);
    expect(await disabled(plan!.inside)).toBe(true);
  });
});
